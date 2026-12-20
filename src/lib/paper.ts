/* Which paper a notebook page is printed on (src/layouts/Notebook.astro):
   dark, or bone as its light twin. Kept free of the DOM so it can be tested
   under `node --test`; the DOM work lives in PaperSwitch.astro and in the
   layout's pre-paint script.

   Deliberately its own module, not an addition to src/lib/theme.ts. That
   one holds the three-state rule (light, dark, or the reader's system) the
   product pages are served by; the notebook has two papers and no system
   state, so its rule is a different one. */

/** The localStorage key: the same one the rest of the site uses
    (THEME_STORAGE_KEY), so a choice made here is the one a product page
    reads too. tests/notebook.test.ts pins the two together. */
export const PAPER_STORAGE_KEY = 'theme';

export type Paper = 'light' | 'dark';

/** The notebook is designed dark, so dark is the default: only an explicit
    `light` turns the page to bone. Anything else stored there (absent,
    corrupt, hand-edited) is dark. Must never throw. */
export function resolvePaper(stored: unknown): Paper {
  return stored === 'light' ? 'light' : 'dark';
}
