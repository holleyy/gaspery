import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { isHttpUrl } from './lib/links';

// Blog posts — one markdown file per entry. An entry carrying `sourceUrl` is a
// linked post: its headline points out, and `dek` holds the remark.
const writing = defineCollection({
  loader: glob({ pattern: '**/*.mdoc', base: './src/content/writing' }),
  schema: z
    .object({
      title: z.string(),
      date: z.coerce.date(),
      sourceUrl: z
        .string()
        .url()
        .refine(isHttpUrl, { message: 'Source URL must be an http(s) address.' })
        .optional(),
      /* Optional even on an essay: left empty, it's counted from the body
         (`readingTimeOf` in src/lib/links.ts). Keystatic can't require it
         only when `sourceUrl` is empty, so requiring it here froze deploys
         again in October. */
      readingTime: z.string().optional(),
      dek: z.string(),
      draft: z.boolean().default(false),
      /* Which body renders. "standard" is the reading column every post has
         had; "feature" is the full-bleed, art-directed treatment — same idea
         as appPages' quiet/editorial. */
      template: z.enum(['standard', 'feature']).default('standard'),
      /* Feature-only, and both optional on purpose. Requiring either in Zod
         without also requiring it in Keystatic is how this site's deploys
         froze in August. There is no separate hero-image field: the hero is
         the first `plate` block's own `src`, set in the body content, same
         as any other plate. */
      eyebrow: z.string().optional(),
      app: z.string().optional(),
      /* The notebook's two editorial fields, both optional here and in
         keystatic.config.ts for the reason above. `shortDek` is the one
         line a list shows, and an essay's standfirst; without it the dek
         stands in. `featured` marks the essay the home page leads with. */
      shortDek: z.string().optional(),
      featured: z.boolean().optional(),
    }),
});

// Small apps / tools — one YAML file per app; the entry's id is its filename.
const apps = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/apps' }),
  schema: z.object({
    name: z.string(),
    dek: z.string(),
    meta: z.string(),
    status: z.enum(['live', 'dev', 'planning']),
    url: z.string().optional(),
    /* Where the app's own site lives, when it has one built in its own world
       rather than on this site's pages (Afterframe at /afterframe, Skål at
       /skal). The app page offers it as a plain link, and /studio sends the
       name straight there instead of to the app page. */
    site: z.string().optional(),
    /* A proof of the work for /studio: a real screenshot, served from
       /public by absolute path (e.g. "/shots/grod/proof.webp"). Optional
       in both schemas on purpose; without one the studio page shows an
       honest "Proof pending" card, or "Redacted" while in planning. */
    proof: z.string().optional(),
    order: z.number(),
  }),
});

// App detail pages (/apps/[id]) — one markdown file per app that has one.
// `template` picks which body renders: "quiet" (a paragraph, a screenshot,
// a link) or "editorial" (standfirst + alternating feature spreads).
const appPages = defineCollection({
  loader: glob({ pattern: '**/*.mdoc', base: './src/content/appPages' }),
  schema: z.object({
    title: z.string(),
    template: z.enum(['quiet', 'editorial']),
    /* The quiet template's one screenshot ("a screenshot if it helps"),
       uploaded in Keystatic and stored at /shots/<slug>/shot.<ext>. Optional
       in both schemas; omit and the page keeps the honest placeholder.
       `alt` goes with it. */
    shot: z.string().optional(),
    alt: z.string().optional(),
    spreads: z
      .array(
        z.object({
          heading: z.string(),
          body: z.string(),
          /* A real screenshot for this spread, served from /public (e.g.
             "/shots/grod/agenda.webp"). Omit and the spread falls back to
             the honest "screenshot coming soon" placeholder — never a fake
             one. `alt` is required alongside it. */
          image: z.string().optional(),
          alt: z.string().optional(),
        })
      )
      .optional(),
  }),
});

// About page singleton — one markdown file holding the page's prose body.
const about = defineCollection({
  loader: glob({ pattern: '**/*.mdoc', base: './src/content/about' }),
  schema: z.object({
    title: z.string(),
    dek: z.string(),
  }),
});

// Company page singleton — the organisation's own page, kept separate from
// `about` so the personal writing and the legal entity never blur together.
const company = defineCollection({
  loader: glob({ pattern: '**/*.mdoc', base: './src/content/company' }),
  schema: z.object({
    title: z.string(),
    dek: z.string(),
  }),
});

export const collections = { writing, apps, appPages, about, company };
