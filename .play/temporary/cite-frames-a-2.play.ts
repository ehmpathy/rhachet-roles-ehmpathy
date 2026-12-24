import type { Browser, Page } from 'playwright';

/**
 * .what = read pages by url and pull passages around phrases
 */
const TARGETS: { url: string; phrases: string[] }[] = [
  { url: 'https://en.wikipedia.org/wiki/Template_method_pattern', phrases: ['skeleton', 'subclasses', 'GoF', 'Gamma'] },
  { url: 'https://refactoring.guru/design-patterns/template-method', phrases: ['Intent', 'skeleton'] },
  { url: 'https://en.wikipedia.org/wiki/Adapter_pattern', phrases: ['Gang of Four', 'adaptee'] },
  { url: 'https://refactoring.guru/design-patterns/adapter', phrases: ['Intent'] },
  { url: 'https://refactoring.guru/design-patterns/bridge', phrases: ['Intent', 'split a large class'] },
  { url: 'https://en.wikipedia.org/wiki/Bridge_pattern', phrases: ['Abstraction', 'Implementor'] },
  { url: 'https://dspace.mit.edu/entities/publication/0eca0164-cb5f-42de-8c86-43f54b23306d', phrases: ['slots'] },
  { url: 'https://alistair.cockburn.us/hexagonal-architecture', phrases: ['purposeful conversation', 'a port', 'ports', 'Hexagonal Architecture is', 'adapter for'] },
  { url: 'https://en.wikipedia.org/wiki/Pattern_language', phrases: ['context', 'forces', 'larger patterns', 'smaller'] },
];

const asPassages = (input: { text: string; phrases: string[] }): string[] =>
  input.phrases.flatMap((phrase) => {
    const at = input.text.indexOf(phrase);
    if (at < 0) return [];
    return [input.text.slice(Math.max(0, at - 200), at + 500).replace(/\s+/g, ' ')];
  });

export const action = async (input: { page: Page; browser: Browser }) => {
  const results = [];
  for (const target of TARGETS) {
    try {
      await input.page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await input.page.waitForTimeout(2500);
      const text = await input.page.evaluate(() => document.body?.innerText ?? '');
      results.push({ url: target.url, passages: asPassages({ text, phrases: target.phrases }) });
    } catch (error) {
      results.push({ url: target.url, error: (error as Error).message });
    }
  }
  return results;
};
