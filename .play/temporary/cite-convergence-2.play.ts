import type { Browser, Page } from 'playwright';

/**
 * .what = second pass: alternate hosts for the sources the first pass could not read
 * .why = cite from the page, not from memory
 */
const SOURCES: { slug: string; url: string; phrases: string[] }[] = [
  {
    slug: 'rfc9110-if-match',
    url: 'https://www.rfc-editor.org/rfc/rfc9110.html',
    phrases: ['13.1.1. If-Match', 'lost update'],
  },
  {
    slug: 'helland-cacm',
    url: 'https://cacm.acm.org/practice/idempotence-is-not-a-medical-condition/',
    phrases: ['Idempotence', 'at least once', 'idempotent'],
  },
  {
    slug: 'helland-acmdl',
    url: 'https://dl.acm.org/doi/10.1145/2160718.2160734',
    phrases: ['Idempotence is not a medical condition', 'Helland'],
  },
  {
    slug: 'crdt-springer',
    url: 'https://link.springer.com/chapter/10.1007/978-3-642-24550-3_29',
    phrases: ['Conflict-Free Replicated Data Types', 'idempotent', 'Stabilization'],
  },
  {
    slug: 'crdt-hal-pdf',
    url: 'https://inria.hal.science/inria-00609399v1/document',
    phrases: ['Conflict-free Replicated Data Types', 'idempotent', 'exactly once'],
  },
  {
    slug: 'search-burgess',
    url: 'https://www.bing.com/search?q=Burgess+%22Computer+immunology%22+LISA+1998',
    phrases: ['Computer Immunology', 'Computer immunology', 'LISA'],
  },
  {
    slug: 'search-couch-sun',
    url: 'https://www.bing.com/search?q=Couch+Sun+%22algebraic+structure+of+convergence%22',
    phrases: ['algebraic structure of convergence', 'Algebraic Structure of Convergence', 'DSOM'],
  },
];

const asPassages = (input: { text: string; phrases: string[] }): string[] =>
  input.phrases.flatMap((phrase) => {
    const at = input.text.indexOf(phrase);
    if (at < 0) return [`(absent) ${phrase}`];
    return [input.text.slice(Math.max(0, at - 200), at + 400).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const source of SOURCES) {
    try {
      const response = await input.page.goto(source.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await input.page.waitForTimeout(2500);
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
