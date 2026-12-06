import type { Browser, Page } from 'playwright';

/**
 * .what = search duckduckgo per claim, follow the top hits, read the passages
 * .why = cite from the page a search surfaced, never from a url typed from memory
 */
const CLAIMS: { slug: string; query: string; phrases: string[] }[] = [
  {
    slug: 'clojure-atoms',
    query: 'clojure.org reference atoms swap! compare-and-set! reset!',
    phrases: ['compare-and-set', 'may be called multiple times', 'free of side effects', 'reset!'],
  },
  {
    slug: 'datomic-unique-identity',
    query: 'datomic docs schema db.unique/identity upsert',
    phrases: ['upsert', 'db.unique/identity', 'unique identity'],
  },
  {
    slug: 'react-reconciliation',
    query: 'react legacy docs reconciliation diff algorithm',
    phrases: ['reconciliation', 'figure out how to efficiently update', 'minimum number of operations'],
  },
  {
    slug: 'akka-at-least-once',
    query: 'akka documentation message delivery reliability at-least-once idempotent',
    phrases: ['at-least-once', 'at-most-once', 'idempoten'],
  },
  {
    slug: 'cats-effect-io',
    query: 'cats effect IO referential transparency description of a side effect',
    phrases: ['referential', 'description', 'not evaluated'],
  },
  {
    slug: 'stripe-idempotency-same-parameters',
    query: 'stripe api idempotent requests same parameters error key reuse',
    phrases: ['parameters', 'compares', 'errors', '24 hours'],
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
