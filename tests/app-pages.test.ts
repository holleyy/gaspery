import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { imageSize } from '../src/lib/imageSize.ts';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('the quiet template screenshot is optional in both schemas', () => {
  // Required in Zod but optional in Keystatic is how deploys froze in August.
  const zod = read('src/content.config.ts');
  const block = zod.slice(zod.indexOf('const appPages'), zod.indexOf('const about'));
  assert.match(block, /shot:\s*z\.string\(\)\.optional\(\)/);
  assert.match(block, /alt:\s*z\.string\(\)\.optional\(\)/);
  const ks = read('keystatic.config.ts');
  const kblock = ks.slice(ks.indexOf('appPages: collection'), ks.indexOf('apps: collection'));
  assert.match(kblock, /^\s{8}shot: fields\.image\(\{/m);
  const field = kblock.slice(kblock.indexOf('shot:'), kblock.indexOf('}),', kblock.indexOf('shot:')));
  assert.match(field, /directory:\s*'public\/shots'/);
  assert.match(field, /publicPath:\s*'\/shots\/'/);
  assert.match(kblock, /^\s{8}alt: fields\.text\(/m);
});

test('every quiet-page shot sits where Keystatic would put it, has alt text, and exists', () => {
  // Keystatic stores an image field at <directory>/<slug>/<field>.<ext> and
  // moves anything else there on the first save, deleting the old file.
  // A seeded shot must already be in that layout.
  const dir = new URL('../src/content/appPages/', import.meta.url);
  let found = 0;
  for (const file of readdirSync(dir)) {
    const src = readFileSync(new URL(file, dir), 'utf8');
    const fm = src.slice(0, src.indexOf('\n---', 3));
    const image = fm.match(/^shot:\s*(\S+)\s*$/m);
    if (!image) continue;
    found++;
    const slug = file.replace(/\.mdoc$/, '');
    assert.match(image[1], new RegExp(`^/shots/${slug}/shot\\.[a-z0-9]+$`), `${file}: shot is not in Keystatic's layout`);
    assert.match(fm, /^alt:\s*\S/m, `${file}: a screenshot needs alt text`);
    assert.ok(imageSize(image[1]), `${file}: screenshot missing or unreadable`);
  }
  assert.ok(found >= 1, 'expected at least one quiet page with a shot');
});

test('imageSize reads the dimensions the site states on <img>', () => {
  assert.deepEqual(imageSize('/shots/grod/briefing.webp'), { width: 1840, height: 1242 });
  assert.deepEqual(imageSize('/shots/skal/proof.webp'), { width: 1084, height: 758 });
  assert.equal(imageSize('/shots/nope/missing.webp'), undefined);
});

test('an app page prints a real shot flat and keeps the placeholder otherwise', () => {
  // Both bodies live in the route now: editorial spreads and the quiet lede.
  const route = read('src/pages/apps/[id].astro');
  assert.match(route, /class="shot"/);
  assert.match(route, /Screenshot coming soon/);
  assert.doesNotMatch(route, /riso-duotone/);
  // Dimensions come from the file, never hand-typed, for both bodies.
  assert.match(route, /\{\.\.\.sized\(spread\.image\)\}/);
  assert.match(route, /\{\.\.\.sized\(shot\)\}/);
  // A quiet page with no shot of its own prints the app's proof, with an
  // alt that names the app; the placeholder is for an app with no picture.
  assert.match(route, /const shot = page\.data\.shot \?\? app\.data\.proof;/);
  assert.match(route, /`Screenshot of \$\{app\.data\.name\}`/);
  // An orphaned page still stops the build with both file names.
  assert.match(route, /has no matching apps\/\$\{page\.id\}\.yaml/);
});
