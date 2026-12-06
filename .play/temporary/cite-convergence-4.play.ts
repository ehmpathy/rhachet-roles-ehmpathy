import type { Browser, Page } from 'playwright';

/**
 * .what = headful search for the sources the headless passes could not read
 * .why = cite from the page, not from memory
 */
const SOURCES: { slug: string; url: string; phrases: string[] }[] = [
  {
    slug: 'helland-queue',
    url: 'https://queue.acm.org/detail.cfm?id=2187821',
    phrases: ['idempoten', 'at least once', 'at-least-once', 'retr'],
  },
  {
    slug: 'scholar-helland',
    url: 'https://scholar.google.com/scholar?q=%22Idempotence+is+not+a+medical+condition%22',
    phrases: ['Idempotence is not a medical condition', 'Helland'],
  },
  {
    slug: 'scholar-couch-sun',
    url: 'https://scholar.google.com/scholar?q=%22On+the+algebraic+structure+of+convergence%22',
    phrases: ['algebraic structure of convergence', 'Couch', 'DSOM'],
  },
  {
    slug: 'scholar-burgess',
    url: 'https://scholar.google.com/scholar?q=Burgess+%22Computer+immunology%22+LISA',
    phrases: ['Computer immunology', 'Computer Immunology', 'Burgess'],
  },
  {
    slug: 'usenix-burgess',
    url: 'https://www.usenix.org/conference/lisa-98/computer-immunology',
    phrases: ['Computer Immunology', 'Burgess', 'convergen'],
  },
];

const asPassages = (input: { text: string; phrases: string[] }): string[] =>
  input.phrases.flatMap((phrase) => {
    const at = input.text.indexOf(phrase);
    if (at < 0) return [`(absent) ${phrase}`];
    return [input.text.slice(Math.max(0, at - 250), at + 450).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const source of SOURCES) {
    try {
      const response = await input.page.goto(source.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await input.page.waitForTimeout(6000);
      const title = await input.page.title();
      const text = await input.page.evaluate(() => document.body?.innerText ?? '');
      results.push({
        slug: source.slug,
        url: input.page.url(),
        status: response?.status() ?? null,
        title,
        passages: asPassages({ text, phrases: source.phrases }),
      });
    } catch (error) {
      results.push({ slug: source.slug, url: source.url, error: (error as Error).message });
    }
  }
  return results;
};
