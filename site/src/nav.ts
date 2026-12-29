/**
 * The sidebar, and the single source of reading order.
 *
 * It drives the spine (left nav), the prev/next pager, the per-page title
 * stamp, and the search index's group labels — so a page added here appears
 * everywhere without a second edit.
 *
 * `slug` matches the content collection id, which is the file path under
 * `src/content/docs/` minus the extension. Order within a group is reading
 * order, and the flattened order across groups is what the pager and the
 * flow numbering (`01`–`12`) walk.
 */
import { version } from './pkg';

export type NavItem = {
  label: string;
  slug: string;
  /** How the item reads on the spine; packages show their npm name. */
  spineLabel?: string;
  /** The third cell of the page's title stamp. */
  note: string;
  /** Packages carry their test count as a fourth stamp cell. */
  tests?: number;
};
export type NavGroup = { label: string; code: string; tap?: boolean; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    label: 'Start here',
    code: 'A',
    items: [
      { label: 'Introduction', slug: 'guides/introduction', note: 'Overview' },
      { label: 'Install & quickstart', slug: 'guides/installation', note: 'Node 22+ · TypeScript strict, ESM' },
      { label: 'The pipeline', slug: 'guides/pipeline', note: 'Stages 01–04' },
      { label: 'Mock vs. live mode', slug: 'guides/modes', note: 'Affects stage 02' },
    ],
  },
  {
    label: 'Packages',
    code: 'B',
    tap: true,
    items: [
      { label: 'Core — veilgate', slug: 'packages/core', spineLabel: 'veilgate (core)', note: 'Stages 01–04', tests: 54 },
      { label: 'Policy', slug: 'packages/policy', spineLabel: 'veilgate-policy', note: 'Taps stage 03', tests: 19 },
      { label: 'HTTP proxy', slug: 'packages/proxy', spineLabel: 'veilgate-proxy', note: 'Wraps stages 01–04', tests: 10 },
      { label: 'Vercel AI SDK', slug: 'packages/vercel', spineLabel: 'veilgate-ai-sdk', note: 'Vercel AI SDK', tests: 101 },
      { label: 'LangChain', slug: 'packages/langchain', spineLabel: 'veilgate-langchain', note: 'LangChain / LangGraph', tests: 11 },
      { label: 'CLI', slug: 'packages/cli', spineLabel: 'veilgate-cli', note: 'Command line', tests: 15 },
    ],
  },
  {
    label: 'Reference',
    code: 'C',
    items: [
      { label: 'Architecture', slug: 'reference/architecture', note: 'Monorepo map' },
      { label: 'The policy model', slug: 'reference/policy-model', note: 'Stage 03' },
      { label: 'Roadmap', slug: 'reference/roadmap', note: `rev ${version}` },
      { label: 'Changelog', slug: 'reference/changelog', note: 'Releases' },
    ],
  },
];

/** Reading order across every group, for the pager and the flow numbering. */
export const FLAT: (NavItem & { group: string })[] = NAV.flatMap((g) =>
  g.items.map((i) => ({ ...i, group: g.label }))
);

/** The group a slug belongs to — used for the page kicker and the stamp. */
export function groupOf(slug: string): string {
  return FLAT.find((i) => i.slug === slug)?.group ?? '';
}

/** Zero-padded position in the flow, e.g. "03". Drives `--docno` and the stamp. */
export function docNo(slug: string): string {
  const i = FLAT.findIndex((x) => x.slug === slug);
  return i < 0 ? '00' : String(i + 1).padStart(2, '0');
}

/** The data the title stamp needs for a page. */
export function stampOf(slug: string): { no: string; group: string; note: string; tests?: number } {
  const item = FLAT.find((x) => x.slug === slug);
  return { no: docNo(slug), group: item?.group ?? '', note: item?.note ?? '', tests: item?.tests };
}

export type Neighbour = { label: string; href: string };

/**
 * Previous and next in reading order. The order is a line, not a loop, and it
 * does not run off either end.
 */
export function neighbours(
  slug: string,
  base: string
): { prev?: Neighbour; next?: Neighbour; prevNo?: string; nextNo?: string } {
  const link = (item: NavItem): Neighbour => ({
    label: item.label,
    href: `${base}/${item.slug}`,
  });
  const i = FLAT.findIndex((x) => x.slug === slug);

  return {
    prev: i > 0 ? link(FLAT[i - 1]) : undefined,
    prevNo: i > 0 ? String(i).padStart(2, '0') : undefined,
    next: i >= 0 && i < FLAT.length - 1 ? link(FLAT[i + 1]) : undefined,
    nextNo: i >= 0 && i < FLAT.length - 1 ? String(i + 2).padStart(2, '0') : undefined,
  };
}

export type SpineItem = {
  id: string;
  label: string;
  href: string;
  state: 'passed' | 'active' | 'upcoming';
  tap: boolean;
  pkg: boolean;
  current: boolean;
  i: number;
};
export type SpineGroup = { code: string; label: string; on: boolean; i: number; items: SpineItem[] };

/**
 * The spine model: the flow as a charged wire. Everything up to and including
 * the active page is `passed`/`active`; the rest is `upcoming`. Package items
 * also get `tap` (they solder onto the wire on a stub). `i` is a monotonic
 * index used only for the staggered charge-animation delay.
 */
export function buildSpine(activeSlug: string, base: string): { groups: SpineGroup[]; curId: string; curLabel: string } {
  const ai = FLAT.findIndex((x) => x.slug === activeSlug);
  let n = 0;
  let row = 0;
  let curLabel = '';

  const groups: SpineGroup[] = NAV.map((g) => {
    const first = n;
    const gi = row++;
    const items: SpineItem[] = g.items.map((it) => {
      const idx = n++;
      const state = idx < ai ? 'passed' : idx === ai ? 'active' : 'upcoming';
      if (idx === ai) curLabel = it.label;
      return {
        id: String(idx + 1).padStart(2, '0'),
        label: it.spineLabel ?? it.label,
        href: `${base}/${it.slug}`,
        state,
        tap: !!g.tap,
        pkg: !!g.tap,
        current: idx === ai,
        i: row++,
      };
    });
    return { code: g.code, label: g.label, on: first <= ai, i: gi, items };
  });

  return { groups, curId: String(ai + 1).padStart(2, '0'), curLabel };
}
