// .what = mask iso date-times as [time] in every file under the given paths
// .why = the pre-commit timestamp hook forbids them in tracked files
const fs = require('fs');
const path = require('path');

const pattern = /\d{4}-\d{2}-\d{2}[Tt]\d{2}[-:]\d{2}(?:[-:]\d{2}(?:[.-]\d+)?)?Z?/g;

const [mode, ...targets] = process.argv.slice(2);

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) return [];
    if (entry.isDirectory()) return walk(full);
    return [full];
  });

const files = targets.flatMap((target) =>
  fs.lstatSync(target).isDirectory() ? walk(target) : [target],
);

const hits = files.flatMap((file) => {
  const before = fs.readFileSync(file, 'utf8');
  const count = (before.match(pattern) ?? []).length;
  if (count === 0) return [];
  if (mode === 'apply') fs.writeFileSync(file, before.replace(pattern, '[time]'));
  return [{ file, count }];
});

hits.forEach(({ file, count }) => console.log(`   ├─ ${file}: ${count}`));
console.log(`   └─ ${mode === 'apply' ? 'masked' : 'would mask'} in ${hits.length} files`);
