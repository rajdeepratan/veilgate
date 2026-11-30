import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * The docs collection. A plain glob collection — the frontmatter every page
 * carries (`title`, `description`) is all the layout needs.
 *
 * `index.*` is excluded: the home page is a route (`src/pages/index.astro`),
 * not a content entry, because it is bespoke markup rather than prose.
 */
export const collections = {
  docs: defineCollection({
    loader: glob({ pattern: ['**/*.md', '!index.*'], base: './src/content/docs' }),
    schema: z.object({
      title: z.string(),
      description: z.string().optional(),
      /** Opt a page out of the search index. */
      noindex: z.boolean().optional(),
    }),
  }),
};
