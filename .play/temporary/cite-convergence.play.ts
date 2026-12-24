import type { Browser, Page } from 'playwright';

/**
 * .what = visit each source the convergence briefs cite; return its title and the passages around each key phrase
 * .why = cite from the page, not from memory
 */
const SOURCES: { slug: string; url: string; phrases: string[] }[] = [
  {
    slug: 'k8s-api-conventions',
    url: 'https://raw.githubusercontent.com/kubernetes/community/master/contributors/devel/sig-architecture/api-conventions.md',
    phrases: ['level-based', 'edge-based', 'level-triggered'],
  },
  {
    slug: 'rfc9110',
    url: 'https://www.rfc-editor.org/rfc/rfc9110.html',
    phrases: ['9.2.2.  Idempotent Methods', 'considered "idempotent"', '13.1.1.  If-Match'],
  },
  {
    slug: 'helland-2012',
    url: 'https://queue.acm.org/detail.cfm?id=2187821',
    phrases: ['Idempotence', 'at-least-once', 'idempotent'],
  },
  {
    slug: 'calm-arxiv',
    url: 'https://arxiv.org/abs/1901.01930',
    phrases: ['CALM', 'monotonic', 'coordination'],
  },
  {
    slug: 'crdt-hal',
    url: 'https://inria.hal.science/inria-00609399',
    phrases: ['Conflict-free Replicated Data Types', 'idempotent', 'Stabilization'],
  },
  {
    slug: 'terraform-plan',
    url: 'https://developer.hashicorp.com/terraform/cli/commands/plan',
    phrases: ['execution plan', 'desired', 'matches'],
  },
  {
    slug: 'search-burgess-immunology',
    url: 'https://html.duckduckgo.com/html/?q=Burgess+%22Computer+immunology%22+LISA+1998+cfengine',
    phrases: ['Computer Immunology', 'Computer immunology'],
  },
  {
    slug: 'search-couch-sun-convergence',
    url: 'https://html.duckduckgo.com/html/?q=Couch+Sun+%22On+the+algebraic+structure+of+convergence%22',
    phrases: ['algebraic structure of convergence', 'Algebraic Structure of Convergence'],
  },
  {
    slug: 'search-crdt-sss-2011',
    url: 'https://html.duckduckgo.com/html/?q=Shapiro+Preguica+Baquero+Zawirski+%22Conflict-free+replicated+data+types%22+SSS+2011',
    phrases: ['Conflict-free replicated data types', 'Conflict-Free Replicated Data Types', 'SSS'],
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
