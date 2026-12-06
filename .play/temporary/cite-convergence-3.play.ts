import type { Browser, Page } from 'playwright';

/**
 * .what = third pass: bibliographic records and readable hosts for the sources still unverified
 * .why = cite from the page, not from memory
 */
const SOURCES: { slug: string; url: string; phrases: string[] }[] = [
  {
    slug: 'dblp-helland',
    url: 'https://dblp.org/search?q=Idempotence+is+not+a+medical+condition',
    phrases: ['Idempotence is not a medical condition', 'Helland'],
  },
  {
    slug: 'dblp-couch-sun',
    url: 'https://dblp.org/search?q=algebraic+structure+of+convergence',
    phrases: ['Algebraic Structure of Convergence', 'Couch'],
  },
  {
    slug: 'dblp-burgess',
    url: 'https://dblp.org/search?q=Burgess+Computer+Immunology',
    phrases: ['Computer Immunology', 'Burgess'],
  },
  {
    slug: 'wiki-crdt',
    url: 'https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type',
    phrases: ['idempotent', 'without duplication', 'exactly once'],
  },
  {
    slug: 'wiki-cfengine',
    url: 'https://en.wikipedia.org/wiki/CFEngine',
    phrases: ['convergen', 'Computer Immunology', 'promise'],
  },
  {
    slug: 'stripe-idempotent-requests',
    url: 'https://docs.stripe.com/api/idempotent_requests',
    phrases: ['idempotency', 'retry', 'same key'],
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
