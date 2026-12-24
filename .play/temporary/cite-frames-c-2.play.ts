import type { Browser, Page } from 'playwright';

/**
 * .what = open candidate urls directly; print passages around phrases
 */
const PAGES: { url: string; phrases: string[] }[] = [
  { url: 'https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction', phrases: ['far cheaper than the wrong abstraction', 'sunk cost', 'prefer duplication', 're-introduce duplication', 'inline'] },
  { url: 'https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)', phrases: ['Don Roberts', 'three strikes', 'Three strikes', 'third time'] },
  { url: 'https://kentcdodds.com/blog/aha-programming', phrases: ['prefer duplication', 'wrong abstraction', 'optimize for change', 'rule of three', 'Rule of Three'] },
  { url: 'http://www.laputan.org/drc/drc.html', phrases: ['Three Examples', 'three examples', 'at least three'] },
  { url: 'https://github.com/matthiasn/talk-transcripts/blob/master/Hickey_Rich/SimpleMadeEasy.md', phrases: ['complect', 'braid', 'intertwine'] },
  { url: 'https://www.joelonsoftware.com/2001/04/21/dont-let-architecture-astronauts-scare-you/', phrases: ['architecture astronaut', 'Architecture Astronaut', 'thin air', 'When you go too far up'] },
];

const asPassages = (input: { text: string; phrases: string[] }): string[] =>
  input.phrases.flatMap((phrase) => {
    const at = input.text.indexOf(phrase);
    if (at < 0) return [];
    return [input.text.slice(Math.max(0, at - 300), at + 600).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const target of PAGES) {
    try {
      const response = await input.page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await input.page.waitForTimeout(4000);
      const text = await input.page.evaluate(() => document.body?.innerText ?? '');
      results.push({ url: input.page.url(), status: response?.status() ?? null, title: await input.page.title(), length: text.length, passages: asPassages({ text, phrases: target.phrases }) });
    } catch (error) {
      results.push({ url: target.url, error: (error as Error).message });
    }
  }
  return results;
};
