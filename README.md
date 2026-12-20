# Riso Notebook — a personal homepage theme for Astro

A two-column personal site in the **Risograph / Overprint D2** style: a warm bone
ground, two spot inks (magenta + teal), deliberate misregistration, and a
halftone dot field. Lots of whitespace, editorial typography — Daring Fireball
restraint with a bit more print character.

Palette and type are pulled verbatim from the GRØD design system (`Themes.swift`
`riso`, `Toppings.swift` `overprintD2`), expressed as CSS custom properties.

## Run it

```sh
npm install
npm run dev      # http://localhost:4321
npm test         # unit tests (node:test, native TS type stripping)
npm run build    # static output in ./dist
npm run preview
```

Requires Node 22.18+ — `npm test` runs on Node's native TypeScript type
stripping, which is unflagged only from that version on. `.nvmrc` pins `22`;
developed and tested on v24.14.1.

The typefaces are served from the site itself (`public/fonts`), so a visit
sends nothing to a font service. `node scripts/fetch-fonts.mjs` downloads
them and writes their `@font-face` rules to `src/lib/fonts.json`; run it
after giving a page a new family string. The only request a page makes to
another host is the pageview counter.

## What's where

```
src/
  styles/
    global.css        # the Riso theme: the product pages
    notebook.css      # the notebook theme: dark paper, bone as its light twin
    feature.css       # the identity studies' stage, on top of notebook.css
    studio.css        # Studio's poster of app names, on top of notebook.css
  layouts/
    Base.astro        # <html> shell for the Riso pages
    Notebook.astro    # <html> shell, header and footer for the notebook pages
  lib/
    links.ts          # the only module that knows what makes a `writing` entry a link post
    notebook.ts       # list rows, the lead essay, newer and older, dates
    paper.ts          # which paper a notebook page is on (dark or bone)
    essayCard.ts      # draws a post's share card at build time, from the typeface files
    nomi/             # the logo's dog: the rig and her arrival on the home page
    bskyPulse.ts      # latest-post fetch for the Bluesky pulse (not placed in the notebook yet)
    appStatus.ts      # app status-pill helpers
    inlineMarkdoc.ts  # inline Markdoc render helper (Now-panel entries)
  components/
    notebook/
      SiteHeader.astro    # wordmark, navigation, feed, paper switch
      SiteFooter.astro    # two inks, imprint, elsewhere links
      Wordmark.astro      # the Gaspery wordmark from the logo pack
      Nomi.astro          # the dog on the home masthead
      PaperSwitch.astro   # the one-square dark / bone switch
      PostRows.astro      # a writing list: essays and link posts
      WritingIndex.astro  # /writing, /essays and /links
      TextPage.astro      # /about and /company
      Elsewhere.astro     # the elsewhere links, from the Sidebar entry
    Pulse.astro             # latest-Bluesky-post block (not placed in the notebook yet)
    RisoPhoto.astro         # a photograph in a prose body
    FeatureArticle.astro    # an identity study: its frame, stage and closing rows
    feature/                # the six blocks a study is built from
  content.config.ts  # 4 Zod-validated collections: writing, apps, appPages, about
  content/
    writing/*.mdoc  # title, date, dek, draft; readingTime required only for essays;
                    # a present sourceUrl (http/https) makes it a link post
    apps/*.yaml       # the small-tools list, one file per app
    appPages/*.mdoc   # long-form /apps/[id] pages (quiet or editorial)
    about/index.mdoc  # the /about singleton's prose body
  data/
    home/index.json     # homepage tagline, introduction, byline + now-summary copy
    now/index.json      # the /now page's entries
    sidebar/index.json  # rail "elsewhere" links + Bluesky pulse settings
  pages/
    index.astro            # the homepage
    writing/index.astro    # /writing — every entry, newest first
    writing/[...id].astro  # a single post — essay or link post
    essays.astro           # /essays — essays only
    links.astro            # /links — link posts only
    apps/[id].astro        # a single app's detail page
    about.astro            # /about
    now.astro              # /now
    rss.xml.js             # the feed — both post types, Gruber's <link> rule
    api/pulse.json.ts      # edge-cached Bluesky pulse endpoint
```

## The two inks

- **Magenta** (`--color-brand`) is the primary accent: links, the hero mark, the
  "New" tag.
- **Teal** (`--color-teal`) is the second ink — the halftone, the misregistered
  monogram ghost, and every registration mark. Used sparingly; it's a signature.

The hero headline's magenta offset is the one loud print moment: two stacked
copies of the text, the lower one shifted 3px and set to `mix-blend-mode:
multiply` — the near-miss registration that reads as printed.

## Theme-aware

Light by default; `prefers-color-scheme: dark` swaps in the project's Riso **dark**
palette and flips the halftone blend from `multiply` to `screen`.

## Accessibility

Following Overprint D2's spec, `prefers-reduced-transparency` or
`prefers-contrast: more` drops the blend-mode effects (ghost, halftone) to solid
tokenised ink — the two-colour logic survives as flat shapes, so meaning never
depends on the blend.

## Responsive

Two columns (232px rail + wide main) collapse at 860px to the single-column
mobile layout: identity + horizontal nav on top, then hero, writing, apps,
elsewhere links, subscribe, and colophon.

## Editing content

- **New essay:** add a markdown file to `src/content/writing/` with `title`,
  `date`, `readingTime` and `dek`. Newest date sorts first; the latest essay
  gets the "New" tag.
- **New link post:** the same, but add `sourceUrl` and omit `readingTime`. The
  headline will point at the source, `dek` becomes the remark, and the ★ links
  back here. A Markdoc body is optional — use it for a pull quote.
- **New app:** add a YAML file to `src/content/apps/` (`status` is `live`,
  `dev` or `planning`; omit `url` for an unlinked entry).

Everything above is also editable through the CMS at `/keystatic`.

## Personalizing this for yourself

`/about`, `/now` and `/rss.xml` are real, built routes, not placeholders — the
whole site builds from content, and the feed carries both essays and link
posts. What you'll actually want to change if you're reusing this as your own
theme:

- **Tagline, introduction, byline:** the Homepage entry at `/keystatic`
  (`src/data/home/index.json`). The wordmark is
  `src/components/notebook/Wordmark.astro`.
- **Tab icon and share cards:** `public/favicon.svg` is drawn by hand from the
  wordmark's G. `node scripts/brand-assets.mjs` prints the site's share card
  (`public/og/card.<hash>.png`), `favicon.ico` and `apple-touch-icon.png` from
  the logo files in `src/assets/logo`. The card's name carries a hash of its
  contents, because apps keep an old card for as long as its address stays the
  same; the script writes the name and the card's description into
  `src/lib/brand.json`, which both layouts read. Each post's own card is drawn by the build
  (`src/lib/essayCard.ts`, served at `/og/writing/<slug>.png`), so there is
  nothing to run when you publish.
- **Elsewhere links:** Email/GitHub/Bluesky/Mastodon/Letterboxd/RSS live in
  `src/data/sidebar/index.json`, also editable at `/keystatic` → Sidebar.
- **The letter:** the last section of `src/pages/index.astro` is an honest
  stand-in. It says the letter is starting soon and offers the feed, until
  there's a real newsletter behind it.
