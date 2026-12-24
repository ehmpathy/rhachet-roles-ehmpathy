import type { Browser, Page } from 'playwright';

const PAGES: { url: string; phrases: string[] }[] = [
  { url: 'https://web.archive.org/web/2012/http://st-www.cs.illinois.edu/users/droberts/evolve.html', phrases: ['Three Examples', 'three examples', 'three applications'] },
  { url: 'https://www.laputan.org/dfc/discussion.html', phrases: ['Three', 'three'] },
];

const asPassages = (input: { text: string; phrases: string[] }): string[] =>
  input.phrases.flatMap((phrase) => {
    const at = input.text.indexOf(phrase);
    if (at < 0) return [];
    return [input.text.slice(Math.max(0, at - 300), at + 900).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const target of PAGES) {
    try {
      const response = await input.page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await input.page.waitForTimeout(4000);
      const text = await input.page.evaluate(() => document.body?.innerText ?? '');
      const hits = await input.page.evaluate(() => Array.from(document.querySelectorAll('li.b_algo'), (el) => `${el.querySelector('h2')?.textContent} | ${el.querySelector('a')?.getAttribute('href')} | ${el.textContent?.slice(0, 300)}`).slice(0, 6));
      results.push({ url: input.page.url(), status: response?.status() ?? null, length: text.length, hits, passages: asPassages({ text, phrases: target.phrases }).slice(0, 3) });
    } catch (error) {
      results.push({ url: target.url, error: (error as Error).message });
    }
  }
  return results;
};
