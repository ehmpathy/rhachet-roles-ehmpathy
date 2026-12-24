import type { Browser, Page } from 'playwright';

/**
 * .what = second batch of direct primary-source fetches (wadler, pree, product lines, coplien)
 */
const TARGETS: { slug: string; url: string; phrases: string[] }[] = [
  { slug: 'wadler-acm', url: 'https://dl.acm.org/doi/10.1145/75277.75283', phrases: ['ad hoc', 'type class', 'overload'] },
  { slug: 'wadler-tufts', url: 'https://www.cs.tufts.edu/~nr/cs257/archive/philip-wadler/class.pdf', phrases: ['ad hoc', 'type class', 'instance'] },
  { slug: 'type-class-wiki', url: 'https://en.wikipedia.org/wiki/Type_class', phrases: ['type class is', 'Wadler', 'instance'] },
  { slug: 'software-framework-wiki', url: 'https://en.wikipedia.org/wiki/Software_framework', phrases: ['frozen', 'hot spot', 'Inversion of control', 'Non-modifiable', 'Extensibility'] },
  { slug: 'sei-spl-2', url: 'https://www.sei.cmu.edu/our-work/software-product-lines', phrases: ['commonal', 'variation', 'core asset'] },
  { slug: 'sei-spl-3', url: 'https://insights.sei.cmu.edu/library/software-product-lines/', phrases: ['commonal', 'variation', 'core asset'] },
  { slug: 'sei-spl-4', url: 'https://www.sei.cmu.edu/documents/1055/2002_005_001_13976.pdf', phrases: ['commonal', 'variation point', 'core asset'] },
  { slug: 'coplien-wiki', url: 'https://en.wikipedia.org/wiki/Jim_Coplien', phrases: ['ultiparadigm', 'ommonality'] },
  { slug: 'coplien-c2', url: 'https://wiki.c2.com/?CommonalityAndVariabilityAnalysis', phrases: ['ommonality', 'ariability'] },
  { slug: 'domain-eng-wiki', url: 'https://en.wikipedia.org/wiki/Domain_engineering', phrases: ['ommonalit', 'ariab'] },
];

const asPassages = (input: { text: string; phrases: string[] }): string[] =>
  input.phrases.flatMap((phrase) => {
    const at = input.text.indexOf(phrase);
    if (at < 0) return [];
    return [input.text.slice(Math.max(0, at - 200), at + 450).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const t of TARGETS) {
    try {
      const response = await input.page.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 40000 });
      await input.page.waitForTimeout(2500);
      const text = await input.page.evaluate(() => document.body?.innerText ?? '');
      results.push({
        slug: t.slug,
        url: input.page.url(),
        status: response?.status() ?? null,
        title: await input.page.title(),
        len: text.length,
        passages: asPassages({ text, phrases: t.phrases }).slice(0, 3),
      });
    } catch (error) {
      results.push({ slug: t.slug, url: t.url, error: (error as Error).message.slice(0, 150) });
    }
  }
  return results;
};
