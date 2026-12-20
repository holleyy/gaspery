/* /studio's category logic, kept free of the DOM so it can be unit-tested
   under `node --test`. The page's paper is the notebook's own
   (src/lib/paper.ts); Studio keeps no appearance of its own. */

/** The small label after each name on /studio. Derived from the app record
    rather than stored: `planning` reads "Soon"; otherwise the platform is
    the segment of `meta` before its first middot, with Apple's "macOS"
    shortened to the studio's "Mac". Anything else passes through. */
export function categoryFor(app: { meta: string; status: string }): string {
  if (app.status === 'planning') return 'Soon';
  const segment = app.meta.split('·')[0].trim();
  return segment === 'macOS' ? 'Mac' : segment;
}
