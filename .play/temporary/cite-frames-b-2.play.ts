import type { Browser, Page } from 'playwright';

/**
 * .what = fetch candidate primary-source urls directly, extract passages near phrases
 * .why = search engine returned no hits; read the primary pages themselves
 */
const TARGETS: { slug: string; url: string; phrases: string[] }[] = [
  { slug: 'johnson-foote', url: 'http://www.laputan.org/drc/drc.html', phrases: ["Don't call us", 'white-box', 'black-box', 'inversion of control', 'framework is'] },
  { slug: 'fowler-ioc', url: 'https://martinfowler.com/bliki/InversionOfControl.html', phrases: ['Hollywood', 'framework', 'library'] },
  { slug: 'fowler-lvf', url: 'https://martinfowler.com/bliki/LibraryVsFramework.html', phrases: ['library', 'framework'] },
  { slug: 'rails-doctrine', url: 'https://rubyonrails.org/doctrine', phrases: ['Convention over Configuration', 'convention'] },
  { slug: 'rust-traits', url: 'https://doc.rust-lang.org/book/ch10-02-traits.html', phrases: ['shared behavior', 'A trait defines', 'method signatures'] },
  { slug: 'wadler-blott', url: 'https://homepages.inf.ed.ac.uk/wadler/papers/class/class.ps', phrases: ['ad hoc', 'type class', 'instance'] },
  { slug: 'pree-wiki', url: 'https://en.wikipedia.org/wiki/Hot_spot_(computer_programming)', phrases: ['hot spot', 'Pree'] },
  { slug: 'sei-spl', url: 'https://www.sei.cmu.edu/our-work/software-product-lines/', phrases: ['commonal', 'variation', 'core asset'] },
  { slug: 'spl-wiki', url: 'https://en.wikipedia.org/wiki/Software_product_line', phrases: ['commonal', 'variab', 'variation'] },
  { slug: 'coplien-cva', url: 'https://en.wikipedia.org/wiki/Multiparadigm_design', phrases: ['ommonality', 'ariability'] },
];

const asPassages = (input: { text: string; phrases: string[] }): string[] =>
  input.phrases.flatMap((phrase) => {
    const at = input.text.indexOf(phrase);
    if (at < 0) return [];
    return [input.text.slice(Math.max(0, at - 250), at + 500).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const t of TARGETS) {
    try {
      const response = await input.page.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await input.page.waitForTimeout(2500);
      const text = await input.page.evaluate(() => document.body?.innerText ?? '');
      results.push({
        slug: t.slug,
        url: input.page.url(),
        status: response?.status() ?? null,
        title: await input.page.title(),
        len: text.length,
        passages: asPassages({ text, phrases: t.phrases }).slice(0, 4),
      });
    } catch (error) {
      results.push({ slug: t.slug, url: t.url, error: (error as Error).message });
    }
  }
  return results;
};
