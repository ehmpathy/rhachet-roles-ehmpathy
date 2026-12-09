import type { Browser, Page } from 'playwright';

/**
 * .what = search duckduckgo per claim, follow the top hits, read the passages
 * .why = cite from the page a search surfaced, never from a url typed from memory
 */
const CLAIMS: { slug: string; query: string; phrases: string[] }[] = [
  {
    slug: 'electrical-insulator',
    query: 'wikipedia insulator electricity support and separate conductors breakdown voltage',
    phrases: ['support and separate', 'breakdown voltage', 'perfect insulator', 'flashover'],
  },
  {
    slug: 'dielectric-strength',
    query: 'wikipedia dielectric strength maximum electric field breakdown',
    phrases: ['maximum electric field', 'breakdown', 'becomes electrically conductive', 'intrinsic'],
  },
  {
    slug: 'galvanic-isolation',
    query: 'wikipedia galvanic isolation no direct conduction path energy or information exchanged',
    phrases: ['no direct conduction path', 'can still be exchanged', 'ground loop', 'optocoupler'],
  },
  {
    slug: 'creepage-clearance',
    query: 'creepage and clearance distance definition shortest path along surface through air',
    phrases: ['shortest distance', 'along the surface', 'through air', 'pollution'],
  },
  {
    slug: 'leakage-current',
    query: 'wikipedia leakage electronics current through insulator unwanted path',
    phrases: ['leakage', 'unwanted', 'gradual', 'normally'],
  },
  {
    slug: 'thermal-bridge',
    query: 'wikipedia thermal bridge path of least resistance higher thermal conductivity',
    phrases: ['path of least resistance', 'higher thermal conductivity', 'heat transfer', 'reduction'],
  },
  {
    slug: 'r-value',
    query: 'energy.gov insulation R-value resistance to conductive heat flow add layers',
    phrases: ['resistance to conductive heat flow', 'R-value', 'add the R-values', 'compress'],
  },
  {
    slug: 'insulation-life-ten-degree-rule',
    query: 'insulation life halves every 10 degrees Montsinger rule Arrhenius transformer',
    phrases: ['Montsinger', 'Arrhenius', 'halve', '10'],
  },
];

const asHitUrl = (input: { href: string }): string => {
  const uddg = new URL(input.href, 'https://duckduckgo.com').searchParams.get('uddg');
  return uddg ? decodeURIComponent(uddg) : input.href;
};

const asPassages = (input: { text: string; phrases: string[] }): string[] =>
  input.phrases.flatMap((phrase) => {
    const at = input.text.indexOf(phrase);
    if (at < 0) return [];
    return [input.text.slice(Math.max(0, at - 250), at + 450).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const claim of CLAIMS) {
    // search
    await input.page.goto(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(claim.query)}`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await input.page.waitForTimeout(3000);
    const hits = await input.page.evaluate(() =>
      Array.from(document.querySelectorAll('.result'), (el) => ({
        title: el.querySelector('.result__a')?.textContent?.trim() ?? '',
        href: el.querySelector('.result__a')?.getAttribute('href') ?? '',
        snippet: el.querySelector('.result__snippet')?.textContent?.trim().replace(/\s+/g, ' ') ?? '',
      })).slice(0, 4),
    );

    // follow the top hits
    const reads = [];
    for (const hit of hits.slice(0, 2)) {
      const url = asHitUrl({ href: hit.href });
      try {
        const response = await input.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await input.page.waitForTimeout(4000);
        const text = await input.page.evaluate(() => document.body?.innerText ?? '');
        reads.push({
          url: input.page.url(),
          status: response?.status() ?? null,
          title: await input.page.title(),
          passages: asPassages({ text, phrases: claim.phrases }).slice(0, 3),
        });
      } catch (error) {
        reads.push({ url, error: (error as Error).message });
      }
    }
    results.push({ slug: claim.slug, query: claim.query, hits, reads });
  }
  return results;
};
