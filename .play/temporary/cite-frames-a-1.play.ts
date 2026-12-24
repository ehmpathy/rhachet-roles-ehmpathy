import type { Browser, Page } from 'playwright';

/**
 * .what = search duckduckgo per claim, follow the top hits, read the passages
 * .why = cite from pages a search surfaced
 */
const CLAIMS: { slug: string; query: string; phrases: string[] }[] = [
  {
    slug: 'minsky-frames',
    query: 'Minsky 1974 framework knowledge frames terminals default assignments memo 306',
    phrases: ['stereotyped situation', 'terminals', 'default assignments', 'slots'],
  },
  {
    slug: 'gof-adapter',
    query: 'Adapter design pattern intent convert the interface of a class into another interface clients expect',
    phrases: ['Convert the interface', 'interface clients expect', 'incompatible interfaces'],
  },
  {
    slug: 'gof-template-method',
    query: 'Template Method pattern intent define the skeleton of an algorithm in an operation subclasses redefine certain steps',
    phrases: ['skeleton of an algorithm', 'redefine certain steps', 'algorithm'],
  },
  {
    slug: 'gof-strategy',
    query: 'Strategy pattern intent define a family of algorithms encapsulate each one make them interchangeable',
    phrases: ['family of algorithms', 'interchangeable', 'vary independently'],
  },
  {
    slug: 'gof-bridge',
    query: 'Bridge pattern intent decouple an abstraction from its implementation so that the two can vary independently',
    phrases: ['Decouple an abstraction', 'vary independently'],
  },
  {
    slug: 'alexander-pattern',
    query: 'Alexander A Pattern Language each pattern describes a problem which occurs over and over again core of the solution',
    phrases: ['over and over again', 'core of the solution', 'context'],
  },
  {
    slug: 'cockburn-hex',
    query: 'Cockburn hexagonal architecture ports and adapters allow an application to equally be driven by users programs',
    phrases: ['equally be driven', 'port', 'adapter', 'ports and adapters'],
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
      })).slice(0, 5),
    );
    const reads = [];
    for (const hit of hits.slice(0, 3)) {
      const url = asHitUrl({ href: hit.href });
      try {
        const response = await input.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await input.page.waitForTimeout(3000);
        const text = await input.page.evaluate(() => document.body?.innerText ?? '');
        reads.push({
          url: input.page.url(),
          status: response?.status() ?? null,
          passages: asPassages({ text, phrases: claim.phrases }).slice(0, 3),
        });
      } catch (error) {
        reads.push({ url, error: (error as Error).message });
      }
    }
    results.push({ slug: claim.slug, hits: hits.flatMap((h) => [h.title]), reads });
  }
  return results;
};
