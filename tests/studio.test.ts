import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
// `.ts` is required here: Node's native type stripping runs this file
// directly and ESM needs the extension. Astro files import extensionless.
import { categoryFor } from '../src/lib/studio.ts';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('categoryFor derives the platform from meta and Soon from status', () => {
  assert.equal(categoryFor({ meta: 'macOS · SwiftUI', status: 'dev' }), 'Mac');
  assert.equal(categoryFor({ meta: 'iOS · SwiftUI', status: 'dev' }), 'iOS');
  assert.equal(categoryFor({ meta: 'macOS · SwiftUI', status: 'live' }), 'Mac');
  // Planning wins over whatever meta says.
  assert.equal(categoryFor({ meta: 'Details soon', status: 'planning' }), 'Soon');
  assert.equal(categoryFor({ meta: 'macOS · SwiftUI', status: 'planning' }), 'Soon');
  // No middot: the whole string is the segment.
  assert.equal(categoryFor({ meta: 'macOS', status: 'dev' }), 'Mac');
  // Unknown platforms pass through untouched.
  assert.equal(categoryFor({ meta: 'watchOS · SwiftUI', status: 'dev' }), 'watchOS');
  // Whitespace around the segment is trimmed.
  assert.equal(categoryFor({ meta: '  iOS  · SwiftUI', status: 'dev' }), 'iOS');
});

const contentConfig = read('src/content.config.ts');
const keystaticConfig = read('keystatic.config.ts');

test('proof is optional in the Zod apps schema', () => {
  // A field required in one schema and optional in the other commits fine
  // in Keystatic and then fails the Cloudflare build. Both are pinned.
  const apps = contentConfig.slice(contentConfig.indexOf('const apps = defineCollection'));
  const block = apps.slice(0, apps.indexOf('});') + 3);
  assert.match(block, /proof:\s*z\.string\(\)\.optional\(\)/);
});

test('proof is an image field in the Keystatic apps collection, uploading to /shots', () => {
  const start = keystaticConfig.indexOf('apps: collection({');
  assert.notEqual(start, -1, 'apps collection not found in keystatic.config.ts');
  const block = keystaticConfig.slice(start, keystaticConfig.indexOf('singletons: {', start));
  assert.match(block, /proof:\s*fields\.image\(\{/);
  assert.match(block, /directory:\s*'public\/shots'/);
  assert.match(block, /publicPath:\s*'\/shots\/'/);
  // fields.image is optional by default; a `validation: { isRequired: true }`
  // here would be the exact drift this test exists to catch.
  const field = block.slice(block.indexOf('proof:'), block.indexOf('}),', block.indexOf('proof:')));
  assert.doesNotMatch(field, /isRequired/);
});

test('every proof sits where Keystatic would put it, and the file exists', () => {
  // Keystatic stores an image field at <directory>/<slug>/<field>.<ext>
  // and moves anything else there on the first save, deleting the old
  // file. A seeded proof must already be in that layout, or a routine
  // edit in the CMS breaks whatever else referenced the old path.
  const dir = new URL('../src/content/apps/', import.meta.url);
  let found = 0;
  for (const file of readdirSync(dir)) {
    const yaml = readFileSync(new URL(file, dir), 'utf8');
    const match = yaml.match(/^proof:\s*(\S+)\s*$/m);
    if (!match) continue;
    found += 1;
    const slug = file.replace(/\.yaml$/, '');
    assert.match(match[1], new RegExp(`^/shots/${slug}/proof\\.[a-z0-9]+$`), `${file}: proof is not in Keystatic's layout`);
    assert.doesNotThrow(() => readFileSync(new URL(`../public${match[1]}`, import.meta.url)), `${file}: proof file missing`);
  }
  assert.ok(found >= 1, 'expected at least one app with a proof');
});

const studioCss = read('src/styles/studio.css');
const notebookCss = read('src/styles/notebook.css');
const studioPage = read('src/pages/studio.astro');

/* Studio on the notebook layout */

test('Studio is a notebook page: the site header, paper switch and footer are its own', () => {
  assert.match(studioPage, /layouts\/Notebook\.astro/);
  assert.match(studioPage, /<Notebook title="Studio · Gaspery"[^>]*current="Studio"/);
  assert.doesNotMatch(studioPage, /layouts\/Base\.astro/);
  // No header, navigation, colophon or imprint of its own: the layout
  // carries one of each, and a second would print the facts twice.
  assert.doesNotMatch(studioPage, /<header|<nav|<footer|Imprint|sidebar/);
  assert.doesNotMatch(studioPage, /<main\b/, 'the layout owns the page’s one <main>');
});

test('Studio keeps no appearance of its own', () => {
  // It had a three-dot switch with a magenta plate and its own storage key.
  // The paper is the notebook's now, so nothing here may read or write one.
  assert.doesNotMatch(studioPage, /localStorage|dataset\.(studio|theme)|<script is:inline>/);
  assert.doesNotMatch(studioCss, /data-studio|data-theme|prefers-color-scheme/);
  assert.doesNotMatch(read('src/lib/studio.ts'), /STORAGE_KEY|Appearance/);
});

test('the stylesheet reads the notebook’s tokens, never the Riso ones', () => {
  const rules = studioCss.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(rules, /var\(--color-|var\(--font-|var\(--text-|var\(--radius-|var\(--margin|var\(--page-max/);
  for (const [, token] of rules.matchAll(/var\((--[a-z0-9-]+)/g)) {
    assert.match(notebookCss, new RegExp(`${token}:`), `${token} is not a notebook token`);
  }
});

test('the app names are the one size off the scale; everything else is on it', () => {
  const rules = studioCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const sizes = [...rules.matchAll(/([^{}]+)\{[^{}]*?font-size:\s*([^;}]+)[;}]/g)].map((m) => [m[1].trim(), m[2].trim()]);
  const poster = sizes.filter(([, size]) => !/^var\(--(t|m)-[a-z]+\)$/.test(size));
  // Once at full width and once in the collapse, both on the cloud.
  assert.equal(poster.length, 2);
  for (const [selector, size] of poster) {
    assert.match(selector, /\.studio-cloud$/, `${selector} sets ${size}, off the scale`);
    assert.match(size, /^clamp\(/);
  }
  for (const [, family] of rules.matchAll(/font-family:\s*([^;}]+)[;}]/g)) {
    assert.match(family.trim(), /^var\(--(serif|mono)\)$/);
  }
});

test('every name is printed twice with a decorative ghost, and the ghost never carries a heading', () => {
  assert.match(studioPage, /class="studio-name__ghost" aria-hidden="true"/);
  assert.match(studioPage, /class="studio-name__ink"/);
  assert.match(studioPage, /<h1 class="sr-only">Apps<\/h1>/);
  // The ghost is the logo's pink under the ink: a second impression, drawn.
  assert.match(studioCss, /\.studio-name__ghost\s*\{[^}]*color:\s*var\(--magenta\)/);
});

test('the accessibility gate drops the second impression', () => {
  const gateStart = studioCss.indexOf('@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)');
  assert.notEqual(gateStart, -1, 'no accessibility gate in studio.css');
  const gate = studioCss.slice(gateStart, studioCss.indexOf('\n}\n', gateStart));
  // The ghosts drop out, and the proof loses its plate (a drop-shadow of the
  // card, so it is a filter, not an element).
  assert.match(gate, /\.studio-name__ghost\s*\{[^}]*display:\s*none/);
  assert.match(gate, /\.studio-card\s*\{[^}]*filter:\s*none/);
});

test('the page keeps its line, and the category is a label', () => {
  assert.match(studioPage, /<p class="studio-line">Small software, printed in two inks\.<\/p>/);
  assert.match(studioPage, /<span class="label studio-cat">\{app\.category\}<\/span>/);
});

test('no em dashes in the studio stylesheet or the page', () => {
  assert.doesNotMatch(studioCss, /—/);
  assert.doesNotMatch(studioPage, /—/);
});

test('the proof image is not lazy: its card is display none until hover', () => {
  assert.doesNotMatch(studioPage, /loading="lazy"/);
  assert.match(studioPage, /fetchpriority="low"/);
});

test('the page is one screen under the header, and gates motion', () => {
  // The header's own height, so the footer starts below the fold.
  const header = notebookCss.match(/\.site-header__inner\s*\{[^}]*min-height:\s*(\d+)px/);
  assert.ok(header, 'header height not found in notebook.css');
  const under = Number(header[1]) + 1; // and its hairline
  assert.match(studioCss, new RegExp(`\\.studio-page\\s*\\{[^}]*min-height:\\s*calc\\(100dvh - ${under}px\\)`));
  assert.match(studioCss, /@media \(prefers-reduced-motion: reduce\)/);
});

const parity = read('scripts/verify-parity.sh');

test('the parity gate counts one appearance control a page', () => {
  assert.match(parity, /class="theme-toggle"/);
  assert.match(parity, /"\$theme" -ne 1/);
  assert.doesNotMatch(parity, /studio-switch/);
});

test('the proof plate is a hard drop-shadow of the card, so a framed proof keeps its silhouette', () => {
  // A transparent device frame has no rectangle to put a plate behind. A
  // zero-blur drop-shadow copies the alpha channel in the second ink instead,
  // so the offset plate hugs a laptop or a phone the way it hugs a card.
  assert.match(studioCss, /\.studio-card\s*\{[^}]*filter:\s*drop-shadow\(8px 8px 0 var\(--teal\)\)/);
  // Image cards are bare: no paper box, no crop. Blank cards keep the paper
  // box, so an app without an upload looks exactly as it did.
  const image = studioCss.match(/\.studio-card--image\s*\{([^}]*)\}/);
  assert.ok(image, 'no .studio-card--image rule');
  assert.doesNotMatch(image[1], /background|border|aspect-ratio|overflow/);
  const blank = studioCss.match(/\.studio-card--blank\s*\{([^}]*)\}/);
  assert.ok(blank, 'no .studio-card--blank rule');
  assert.match(blank[1], /background:\s*#F6F1E6/);
  assert.match(blank[1], /aspect-ratio:\s*3 \/ 2/);
  // Portrait proofs are capped in height, never cropped.
  assert.match(studioCss, /\.studio-card--image img\s*\{[^}]*max-height/);
  assert.doesNotMatch(studioCss, /object-fit:\s*cover/);
  assert.match(studioPage, /class="studio-card studio-card--image"/);
  // The script reads the shown card's real height, since a phone is taller than a laptop.
  assert.match(studioPage, /H = proof\.offsetHeight/);
});

test('a name links to the app\'s own site when it has one, else to its page here', () => {
  assert.match(studioPage, /url: a\.data\.site \?\? a\.data\.url/);
  // The two apps with minisites carry `site`, as a root-relative path.
  for (const app of ['skal', 'afterframe']) {
    const yaml = read(`src/content/apps/${app}.yaml`);
    assert.match(yaml, new RegExp(`^site: /${app}$`, 'm'), `${app}.yaml has no site line`);
  }
});
