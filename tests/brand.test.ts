import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { imageSize } from '../src/lib/imageSize.ts';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const bytes = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url));

test('the tab icon is the wordmark\'s own G and the pack\'s pink full stop', () => {
  const icon = read('public/favicon.svg');
  const wordmark = read('src/components/notebook/Wordmark.astro');
  const g = icon.match(/ d="([^"]+)"/)?.[1] ?? '';
  assert.ok(g.length > 200, 'the icon carries a drawn letter, not a typed one');
  // The letter is traced once: the icon's path is the first letter of the
  // header's wordmark, so a redrawn logo cannot leave the tab behind.
  assert.ok(wordmark.includes(`d="${g}`), 'the icon\'s G is the wordmark\'s G');
  assert.doesNotMatch(icon, /<text/);
  assert.match(icon, /fill="#191712"/);
  assert.match(icon, /fill="#EDE8DC"/);
  assert.match(icon, /<circle[^>]*fill="#FF5896"/);
});

test('both layouts name the same icon and the same share card', () => {
  for (const layout of ['src/layouts/Base.astro', 'src/layouts/Notebook.astro']) {
    const src = read(layout);
    assert.match(src, /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg" \/>/, layout);
    assert.match(src, /card\?\.src \?\? '\/og\/card\.png'/, layout);
  }
});

test('the share card is 1200 by 630 and light enough to unfurl', () => {
  assert.deepEqual(imageSize('/og/card.png'), { width: 1200, height: 630 });
  assert.ok(bytes('public/og/card.png').length < 300 * 1024);
});

test('browsers that skip the svg icon and phones find theirs at the root', () => {
  // Neither is named in a page: /favicon.ico and /apple-touch-icon.png are
  // where a browser and a phone look unasked, so the product pages' markup
  // did not have to change to get them.
  const ico = bytes('public/favicon.ico');
  assert.equal(ico.readUInt16LE(2), 1, 'an icon file');
  const count = ico.readUInt16LE(4);
  const sizes = Array.from({ length: count }, (_, i) => ico.readUInt8(6 + 16 * i));
  assert.deepEqual(sizes, [16, 32, 48]);
  assert.deepEqual(imageSize('/apple-touch-icon.png'), { width: 180, height: 180 });
});

test('the card is printed from the logo pack in the notebook\'s dark tokens', () => {
  const script = read('scripts/brand-assets.mjs');
  const css = read('src/styles/notebook.css');
  for (const hex of ['#191712', '#EDE8DC', '#BDB8AD', '#9A958A', '#FF5896', '#63CCAF']) {
    assert.ok(script.includes(hex), `${hex} in the script`);
    assert.ok(css.includes(hex), `${hex} is a notebook token`);
  }
  assert.match(script, /Gaspery-reverse\.svg/);
  assert.match(script, /Nomi-profile-reverse\.svg/);
  assert.ok(!script.includes('\u2014'), 'no em dashes');
});
