import type { Browser, Page } from 'playwright';

/**
 * .what = headful read of the pages that back the edge-translation claim
 * .why = cite from the page, not from memory
 */
const SOURCES: { slug: string; url: string; phrases: string[] }[] = [
  {
    slug: 'terraform-plan',
    url: 'https://developer.hashicorp.com/terraform/cli/commands/plan',
    phrases: ['speculative', 'saved plan', 'Saved plan', 'stale', 'out of date'],
  },
  {
    slug: 'terraform-apply',
    url: 'https://developer.hashicorp.com/terraform/cli/commands/apply',
    phrases: ['saved plan', 'Saved plan', 'stale', 'changed since'],
  },
  {
    slug: 'k8s-controller',
    url: 'https://kubernetes.io/docs/concepts/architecture/controller/',
    phrases: ['desired state', 'current state', 'control loop'],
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
      await input.page.waitForTimeout(5000);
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
