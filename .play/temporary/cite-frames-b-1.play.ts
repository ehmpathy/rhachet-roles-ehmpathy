import type { Browser, Page } from 'playwright';

/**
 * .what = search duckduckgo per claim, follow the top hits, read the passages
 * .why = cite from the page a search surfaced
 */
const CLAIMS: { slug: string; query: string; phrases: string[] }[] = [
  {
    slug: 'johnson-foote',
    query: 'Johnson Foote 1988 Reusable Classes white-box black-box framework inversion of control',
    phrases: ['Don\'t call us', 'white-box', 'black-box', 'inversion of control', 'framework'],
  },
  {
    slug: 'pree-hot-spots',
    query: 'Pree hot spots frozen spots framework design metapattern',
    phrases: ['hot spot', 'frozen spot', 'hot-spot', 'variable', 'frozen'],
  },
  {
    slug: 'fowler-ioc',
    query: 'martinfowler.com bliki InversionOfControl framework library',
    phrases: ['Hollywood', 'call us', 'Inversion of Control', 'framework'],
  },
  {
    slug: 'fowler-libraryvsframework',
    query: 'martinfowler.com bliki LibraryVsFramework',
    phrases: ['library', 'framework', 'calls', 'control'],
  },
  {
    slug: 'convention-over-config',
    query: 'Rails doctrine convention over configuration DHH',
    phrases: ['Convention over Configuration', 'convention', 'decisions', 'configuration'],
  },
  {
    slug: 'wadler-blott',
    query: 'Wadler Blott 1989 How to make ad-hoc polymorphism less ad hoc type classes',
    phrases: ['ad hoc', 'type class', 'overload', 'instance'],
  },
  {
    slug: 'rust-traits',
    query: 'Rust book traits shared behavior impl Trait for Type',
    phrases: ['shared behavior', 'trait', 'method signatures', 'implement'],
  },
  {
    slug: 'product-line-variation',
    query: 'software product line commonality variability variation points SEI Clements Northrop',
    phrases: ['variation point', 'commonality', 'variability', 'core asset'],
  },
  {
    slug: 'coplien-cva',
    query: 'Coplien Multi-Paradigm Design commonality variability analysis',
    phrases: ['commonality', 'variability', 'Commonality'],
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
      })).slice(0, 5),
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
    results.push({ slug: claim.slug, hits, reads });
  }
  return results;
};
