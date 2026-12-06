import type { Browser, Page } from 'playwright';

/**
 * .what = search duckduckgo for the declarative paradigm, follow the top hits, read the passages
 * .why = back the claim that declarative is the genus of the pure-procedure style, from the page
 */
const CLAIMS: { slug: string; query: string; phrases: string[] }[] = [
  {
    slug: 'declarative-paradigm',
    query: 'declarative programming paradigm wikipedia',
    phrases: ['what the program must accomplish', 'side effects', 'ubparadigm', 'logic programming'],
  },
  {
    slug: 'pure-vs-declarative',
    query: 'pure procedure no side effects referential transparency wikipedia',
    phrases: ['side effect', 'referential transparency', 'same output'],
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
    return [input.text.slice(Math.max(0, at - 300), at + 400).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const claim of CLAIMS) {
    await input.page.goto(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(claim.query)}`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await input.page.waitForTimeout(3000);
    const hits = await input.page.evaluate(() =>
      Array.from(document.querySelectorAll('.result'), (el) => ({
        title: el.querySelector('.result__a')?.textContent?.trim() ?? '',
        href: el.querySelector('.result__a')?.getAttribute('href') ?? '',
      })).slice(0, 3),
    );
    const reads = [];
    for (const hit of hits.slice(0, 2)) {
      const url = asHitUrl({ href: hit.href });
      try {
        const response = await input.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await input.page.waitForTimeout(3000);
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
