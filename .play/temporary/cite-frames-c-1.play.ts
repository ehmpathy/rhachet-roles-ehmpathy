import type { Browser, Page } from 'playwright';

/**
 * .what = search per claim, follow top hits, read passages
 */
const CLAIMS: { slug: string; query: string; phrases: string[] }[] = [
  { slug: 'metz-wrong-abstraction', query: 'Sandi Metz The Wrong Abstraction duplication is far cheaper', phrases: ['far cheaper than the wrong abstraction', 'sunk cost', 'inline'] },
  { slug: 'rule-of-three', query: 'Fowler rule of three Don Roberts third time you do a similar thing', phrases: ['Three strikes', 'third time', 'Don Roberts', 'rule of three'] },
  { slug: 'aha', query: 'Kent Dodds AHA avoid hasty abstractions', phrases: ['prefer duplication', 'wrong abstraction', 'AHA', 'optimize for change'] },
  { slug: 'roberts-johnson', query: 'Roberts Johnson Frameworks pattern language Three Examples', phrases: ['Three Examples', 'three applications', 'at least three', 'white-box'] },
  { slug: 'parnas', query: 'Parnas 1972 criteria decomposition into modules design decisions likely to change', phrases: ['difficult design decisions', 'likely to change', 'hide'] },
  { slug: 'hickey', query: 'Rich Hickey Simple Made Easy complect transcript', phrases: ['complect', 'braid', 'intertwine'] },
  { slug: 'spolsky', query: 'Joel Spolsky Dont Let Architecture Astronauts Scare You', phrases: ['architecture astronaut', 'Architecture Astronaut', 'thin air'] },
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
    await input.page.goto(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(claim.query)}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await input.page.waitForTimeout(3000);
    const hits = await input.page.evaluate(() =>
      Array.from(document.querySelectorAll('.result'), (el) => ({
        title: el.querySelector('.result__a')?.textContent?.trim() ?? '',
        href: el.querySelector('.result__a')?.getAttribute('href') ?? '',
      })).slice(0, 4),
    );
    const reads = [];
    for (const hit of hits.slice(0, 3)) {
      const url = asHitUrl({ href: hit.href });
      try {
        const response = await input.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await input.page.waitForTimeout(3000);
        const text = await input.page.evaluate(() => document.body?.innerText ?? '');
        reads.push({ url: input.page.url(), status: response?.status() ?? null, passages: asPassages({ text, phrases: claim.phrases }).slice(0, 3) });
      } catch (error) {
        reads.push({ url, error: (error as Error).message });
      }
    }
    results.push({ slug: claim.slug, hits, reads });
  }
  return results;
};
