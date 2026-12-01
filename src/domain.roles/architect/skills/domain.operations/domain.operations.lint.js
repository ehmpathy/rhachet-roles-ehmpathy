/**
 * .what = lint how a domain's operations decompose, across a set of files
 * .why  = a word lint grades one name at a time; these defects live between ops, so only a look
 *         across them finds them. brainless, offline, the same each run.
 * .note = it reads names only: an op is a token with a verb lead of get|gen|set|del|is|as|cron and a
 *         capital after it. other leads are not ops to it. it sees the facts table and chain lines
 *         (`A → B`) of `.md` files; it never reads code, so a computation re-run inline in a body is
 *         not seen. a blueprint = a file whose basename contains `blueprint`.
 *
 * flags (each a blocker, each with its rule):
 *   - facts-table     a blueprint with no `## facts` table       rule.require.facts-table-in-blueprints
 *   - orphan-twin     `…Expected` with no `…Detected` (or back)   rule.require.symmetric-qualifier-sets
 *   - twin-shape      twins whose facts-table inputs differ       rule.require.symmetric-qualifier-sets
 *   - qualifier-lead  a qualifier right after the verb            rule.require.symmetric-qualifier-sets
 *   - pipe-through    an op whose every chain edge goes to one op rule.forbid.public-steps-of-a-fact
 *   - double-home     one op in two facts entries, or two entries with one input + basis
 *                                                                 rule.require.one-home-per-computation
 *   - stale-row       a facts-table op named nowhere else         rule.require.facts-table-in-blueprints
 *
 * rule.require.facts-table-in-blueprints is declared inline in catalog.of=decomposition-rules (layer 5).
 *
 * qualifier sets: `house.qualifierSets` of the --glossary file when it exists; else expected/detected.
 *
 * escape: a line `domain.operations.lint: keep <name> — <reason>` keeps that name off every flag but
 * facts-table, and a kept name also counts as the twin of its peer. the reason is then on record
 * for a reviewer to read.
 */
const fs = require('fs');

// read args
const args = process.argv.slice(2);
const getArg = (key) => {
  const at = args.indexOf(key);
  return at >= 0 ? args[at + 1] : null;
};
const glossaryPath = getArg('--glossary');
const limit = Number(getArg('--limit') ?? 40);

// the target set: `.md` files take the blueprint reader; the rest are skipped (the `.ts` reader is a follow-up)
const targets = [...new Set((getArg('--targets') ?? '').split('\n').map((path) => path.trim()).filter(Boolean))];
const targetsRead = targets.filter((path) => path.endsWith('.md') && fs.existsSync(path));
const targetsSkipped = targets.filter((path) => !targetsRead.includes(path));
if (!targetsRead.length) {
  console.error(`✋ ConstraintError: no readable .md file in the target set (${targets.length} matched, ${targetsSkipped.length} skipped)`);
  process.exit(2);
}

// load the subject and the qualifier sets
const textByPath = new Map(targetsRead.map((path) => [path, fs.readFileSync(path, 'utf8')]));
const text = [...textByPath.values()].join('\n');
const glossary = glossaryPath && fs.existsSync(glossaryPath) ? JSON.parse(fs.readFileSync(glossaryPath, 'utf8')) : {};
const qualifierSets = ((glossary.house ?? {}).qualifierSets ?? [['expected', 'detected']]).map((set) =>
  set.map((word) => word[0].toUpperCase() + word.slice(1)),
);

// op names: a sanctioned verb lead, then a capital
const OP_PATTERN = /\b(?:get|gen|set|del|is|as|cron)[A-Z][A-Za-z0-9]*\b/g;
const opsAll = new Set(text.match(OP_PATTERN) ?? []);

// keeps: names the author kept, with a reason on record
const keeps = new Map(
  [...text.matchAll(/domain\.operations\.lint: keep `?([A-Za-z0-9]+)`?\s*[—-]\s*(.+)/g)].map((match) => [match[1], match[2].trim()]),
);

// the facts table of one file: the first markdown table after a `## facts` header, or null
const asFactsTableLines = (fileLines) => {
  const factsHeaderAt = fileLines.findIndex((line) => /^#{2,4}\s+facts\b/i.test(line));
  if (factsHeaderAt < 0) return null;
  const tableLines = [];
  for (const line of fileLines.slice(factsHeaderAt + 1)) {
    if (/^\s*\|/.test(line)) tableLines.push(line);
    else if (tableLines.length > 0) break;
  }
  return tableLines;
};
const asFactsRows = (tableLines) =>
  tableLines
    .slice(2) // header + divider
    .map((line) => line.replace(/\\\|/g, '\u0000').split('|').slice(1, -1).map((cell) => cell.replace(/\u0000/g, '|').trim()))
    .map((cells) => ({
      fact: cells[0] ?? '',
      op: ((cells[1] ?? '').match(OP_PATTERN) ?? [null])[0],
      inputs: (cells[2] ?? '').replace(/\s+/g, ' '),
      restsOn: (cells[3] ?? '').replace(/\s+/g, ' '),
      readers: cells[4] ?? '',
    }));

// one graph across the set: every file's lines, every file's facts rows
const isBlueprint = (path) => /blueprint/.test(path.split('/').pop());
const factsTableByPath = new Map([...textByPath].map(([path, fileText]) => [path, asFactsTableLines(fileText.split('\n'))]));
const blueprintsWithoutFacts = [...factsTableByPath].filter(([path, table]) => isBlueprint(path) && !table).map(([path]) => path);
const factsTableLinesAll = [...factsTableByPath.values()].filter(Boolean).flat();
const factsRows = factsTableLinesAll.length ? [...factsTableByPath.values()].filter(Boolean).flatMap(asFactsRows) : null;
const lines = text.split('\n');
const textOutsideFactsTable = lines.filter((line) => !factsTableLinesAll.includes(line)).join('\n');

const defects = [];
const flag = (kind, name, why, rule) => {
  if (name && keeps.has(name)) return;
  defects.push({ kind, name, why, rule });
};

// facts-table: required in each blueprint of the set
for (const path of blueprintsWithoutFacts)
  defects.push({ kind: 'facts-table', name: path, why: 'no `## facts` table: one row per derived fact (its one op, inputs, rests on, readers)', rule: 'rule.require.facts-table-in-blueprints' });

// orphan-twin and qualifier-lead, per op name
const asTokens = (name) => name.match(/[A-Z]?[a-z0-9]+|[A-Z]+(?![a-z])/g) ?? [];
const VERB_LEADS = ['get', 'getone', 'getall', 'gen', 'set', 'del', 'is', 'as'];
for (const name of opsAll) {
  const tokens = asTokens(name);
  for (const set of qualifierSets) {
    tokens.forEach((token, index) => {
      if (!set.includes(token)) return;
      const lead = tokens.slice(0, index).join('').toLowerCase();
      if (VERB_LEADS.includes(lead))
        flag('qualifier-lead', name, `\`${token}\` sits before the noun: a qualifier trails its noun, and one up front hides which side the op serves`, 'rule.require.symmetric-qualifier-sets');
      for (const twinWord of set.filter((word) => word !== token)) {
        const twin = [...tokens.slice(0, index), twinWord, ...tokens.slice(index + 1)].join('');
        if (!opsAll.has(twin) && !keeps.has(twin))
          flag('orphan-twin', name, `no twin \`${twin}\`: draw it, or declare why the set is open here (\`domain.operations.lint: keep ${name} — <reason>\`)`, 'rule.require.symmetric-qualifier-sets');
      }
    });
  }
}

// twin-shape: twins that both have facts rows must share their inputs
if (factsRows) {
  const rowByOp = new Map(factsRows.filter((row) => row.op).map((row) => [row.op, row]));
  for (const [op, row] of rowByOp) {
    const tokens = asTokens(op);
    for (const set of qualifierSets) {
      const index = tokens.findIndex((token) => token === set[0]);
      if (index < 0) continue;
      for (const twinWord of set.slice(1)) {
        const twin = [...tokens.slice(0, index), twinWord, ...tokens.slice(index + 1)].join('');
        const twinRow = rowByOp.get(twin);
        if (twinRow && twinRow.inputs !== row.inputs)
          flag('twin-shape', op, `inputs differ from its twin \`${twin}\`: \`${row.inputs}\` vs \`${twinRow.inputs}\``, 'rule.require.symmetric-qualifier-sets');
      }
    }
  }
}

// pipe-through: chain edges `A → B`, per line. the source is the last op seen so far in the line,
// so a prose arrow between them (`→ null`) never breaks the chain
const edges = new Map();
for (const line of lines) {
  const parts = line.split(/→|->/);
  const sources = (parts[0].match(OP_PATTERN) ?? []);
  let source = sources.length ? sources[sources.length - 1] : null;
  for (const part of parts.slice(1)) {
    const opsInPart = part.match(OP_PATTERN) ?? [];
    const target = opsInPart[0] ?? null;
    if (source && target && source !== target) edges.set(source, [...(edges.get(source) ?? []), target]);
    if (opsInPart.length) source = opsInPart[opsInPart.length - 1];
  }
}
for (const [source, targets] of edges) {
  // a cron is an entry point: no caller reads it, so it is never a step
  if (source.startsWith('cron')) continue;
  if (targets.length >= 2 && new Set(targets).size === 1)
    flag('pipe-through', source, `every chain edge (${targets.length}) passes it straight to \`${targets[0]}\`: a step of a fact. fold it, or keep it and name the reader that reads it for itself`, 'rule.forbid.public-steps-of-a-fact');
}

// double-home and stale-row, from the facts table
if (factsRows) {
  const seenOps = new Map();
  const seenBasis = new Map();
  for (const row of factsRows) {
    if (!row.op) continue;
    if (seenOps.has(row.op))
      flag('double-home', row.op, `two facts rows name this op: "${seenOps.get(row.op)}" and "${row.fact}"`, 'rule.require.one-home-per-computation');
    seenOps.set(row.op, row.fact);
    const basisKey = `${row.inputs} @ ${row.restsOn}`;
    if (seenBasis.has(basisKey) && seenBasis.get(basisKey) !== row.op)
      flag('double-home', row.op, `same inputs and basis as \`${seenBasis.get(basisKey)}\`: one computation, two homes`, 'rule.require.one-home-per-computation');
    seenBasis.set(basisKey, row.op);
    if (!textOutsideFactsTable.includes(row.op))
      flag('stale-row', row.op, 'named in the facts table and nowhere else in the set', 'rule.require.facts-table-in-blueprints');
  }
}

// emit
const byKind = defects.reduce((acc, defect) => ({ ...acc, [defect.kind]: [...(acc[defect.kind] ?? []), defect] }), {});
const kinds = ['facts-table', 'orphan-twin', 'twin-shape', 'qualifier-lead', 'pipe-through', 'double-home', 'stale-row'];
const out = [];
out.push(defects.length ? '🐢 bummer dude...' : '🐢 righteous!');
out.push('');
out.push('🐚 domain.operations.lint');
out.push(`   ├─ files read: ${targetsRead.length}${targetsSkipped.length ? `; skipped (no reader yet): ${targetsSkipped.length}` : ''}`);
targetsRead.slice(0, limit).forEach((path) => out.push(`   │  ├─ ${path}`));
if (targetsRead.length > limit) out.push(`   │  └─ … ${targetsRead.length - limit} more`);
out.push(`   ├─ ops seen: ${opsAll.size}; facts rows: ${factsRows ? factsRows.length : 0}; chain edges: ${[...edges.values()].flat().length}; keeps: ${keeps.size}`);
out.push('   ├─ summary');
kinds.forEach((kind) => out.push(`   │  ├─ ⛔ ${kind.padEnd(15)} ${(byKind[kind] ?? []).length}`));
out.push('   │');
kinds
  .filter((kind) => byKind[kind])
  .forEach((kind) => {
    out.push(`   ├─ ⛔ ${kind} (${byKind[kind].length})  [${byKind[kind][0].rule}]`);
    byKind[kind].slice(0, limit).forEach((defect) => {
      out.push(`   │  ├─ ${defect.name ?? '(the blueprint)'}`);
      out.push(`   │  │  └─ ${defect.why}`);
    });
    if (byKind[kind].length > limit) out.push(`   │  └─ … ${byKind[kind].length - limit} more; raise --limit`);
  });
out.push(
  defects.length
    ? `   └─ result: ${defects.length} blocker(s); fix each, or keep it with a reason (\`domain.operations.lint: keep <name> — <reason>\`)`
    : '   └─ result: no op-graph defects',
);

// the reviewer contract: both counts, numeric, so a route guard reads this as a brainless reviewer
out.push('');
out.push(`${defects.length} blockers`);
out.push('0 nitpicks');
console.log(out.join('\n'));
process.exit(defects.length ? 2 : 0);
