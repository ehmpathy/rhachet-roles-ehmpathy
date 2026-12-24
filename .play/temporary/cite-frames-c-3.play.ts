import type { Browser, Page } from 'playwright';

const PAGES: { url: string; phrases: string[] }[] = [
  { url: 'https://www.laputan.org/drc/', phrases: ['Frameworks'] },
  { url: 'https://www.laputan.org/', phrases: ['Frameworks'] },
  { url: 'https://kentcdodds.com/blog/aha-programming', phrases: ['rule of three', 'Rule of Three', 'duplication', 'cost'] },
  { url: 'https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction', phrases: ['Programmer A', 'new requirement'] },
  { url: 'https://www.win.tue.nl/~wstomv/edu/2ip30/references/criteria_for_modularization.pdf', phrases: ['difficult design decisions', 'likely to change', 'hide'] },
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
      const links = await input.page.evaluate(() => Array.from(document.querySelectorAll('a'), (a) => `${a.textContent?.trim()} ${a.getAttribute('href')}`).filter((s) => /evolv|framework/i.test(s)).slice(0, 8));
      results.push({ url: input.page.url(), status: response?.status() ?? null, title: await input.page.title(), length: text.length, links, passages: asPassages({ text, phrases: target.phrases }).slice(0, 3), head: text.slice(0, 200) });
    } catch (error) {
      results.push({ url: target.url, error: (error as Error).message });
    }
  }
  return results;
};
