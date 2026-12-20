import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { imageSize } from '../src/lib/imageSize.ts';
import { cardLabelOf, cardOf } from '../src/lib/notebook.ts';
import { CARD, balance, essayCard, fitTitle } from '../src/lib/essayCard.ts';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const bytes = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url));
const brand = JSON.parse(read('src/lib/brand.json')) as { card: string; cardAlt: string };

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
    assert.match(src, /import BRAND from '\.\.\/lib\/brand\.json';/, layout);
    assert.match(src, /card\?\.src \?\? BRAND\.card,/, layout);
    assert.match(src, /card\?\.alt \?\? BRAND\.cardAlt;/, layout);
  }
});

test('the share card is named after its contents, so a redrawn card is a new address', () => {
  // Apps keep a card for as long as its address stays the same. Swapping the
  // picture under the old name left the old card unfurling; this fails if the
  // file changes and its name does not.
  const hash = createHash('sha256').update(bytes('public' + brand.card)).digest('hex').slice(0, 8);
  assert.equal(brand.card, `/og/card.${hash}.png`, 'run: node scripts/brand-assets.mjs');
  // One card, not a drawer of old ones.
  assert.deepEqual(readdirSync(new URL('../public/og', import.meta.url)).filter((f) => /^card\.[0-9a-f]{8}\.png$/.test(f)), [brand.card.slice(4)]);
  // Pages an app saved before the rename still find the picture at the first address.
  assert.ok(bytes('public/og/card.png').equals(bytes('public' + brand.card)));
});

test('the share card is described as the picture it is', () => {
  assert.match(brand.cardAlt, /wordmark/);
  assert.match(brand.cardAlt, /dalmatian/);
  assert.doesNotMatch(brand.cardAlt, /two inks|out of register/);
  assert.doesNotMatch(brand.cardAlt, /\u2014/);
});

test('the share card is 1200 by 630 and light enough to unfurl', () => {
  assert.deepEqual(imageSize(brand.card), { width: 1200, height: 630 });
  assert.ok(bytes('public' + brand.card).length < 300 * 1024);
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
  for (const hex of ['#191712', '#EDE8DC', '#FF5896', '#63CCAF']) {
    assert.ok(script.includes(hex), `${hex} in the script`);
    assert.ok(css.includes(hex), `${hex} is a notebook token`);
  }
  assert.match(script, /Gaspery-reverse\.svg/);
  assert.match(script, /Nomi-profile-reverse\.svg/);
  assert.ok(!script.includes('\u2014'), 'no em dashes');
  // No browser: the site card has no type on it, so sharp draws it alone.
  assert.doesNotMatch(script, /child_process|Chrome/);
});

test('every post names a card of its own, and the build draws one for each', () => {
  for (const route of ['src/pages/writing/[id].astro', 'src/pages/writing/[...id].astro']) {
    assert.match(read(route), /<Notebook[^>]*card=\{cardOf\(post\)\}/, route);
  }
  const endpoint = read('src/pages/og/writing/[id].png.ts');
  assert.match(endpoint, /getCollection\('writing'\)/);
  // Drafts get a card only where they get a page.
  assert.match(endpoint, /import\.meta\.env\.PROD && post\.data\.draft/);
  assert.match(endpoint, /'Content-Type': 'image\/png'/);
  assert.deepEqual(cardOf({ id: 'a-post', data: { title: 'A post' } }), {
    src: '/og/writing/a-post.png',
    alt: 'The title \u201cA post\u201d on dark paper, under the Gaspery wordmark.',
  });
});

test('a card\'s line of facts says what kind of piece it is, then its measure', () => {
  const date = new Date('2026-01-01');
  assert.equal(cardLabelOf({ id: 'e', data: { title: 'E', dek: '', date, readingTime: '6' } }), 'Essay \u00b7 6 min');
  assert.equal(cardLabelOf({ id: 'l', data: { title: 'L', dek: '', date, sourceUrl: 'https://www.example.com/a' } }), 'Link \u00b7 example.com');
  assert.equal(cardLabelOf({ id: 's', data: { title: 'S', dek: '', date, template: 'feature', eyebrow: 'Icon study 02', readingTime: '4 min' } }), 'Icon study 02 \u00b7 4 min');
  assert.equal(cardLabelOf({ id: 's', data: { title: 'S', dek: '', date, template: 'feature', readingTime: '4 min' } }), 'Study \u00b7 4 min');
});

test('balance uses the fewest lines, then evens them out', () => {
  // Four words of 100 with a 10 gap fit 250 two to a line, never three and one.
  assert.deepEqual(balance([100, 100, 100, 100], 10, 250), [[0, 1], [2, 3]]);
  // Greedy would set 3 + 1; balanced is 2 + 2.
  assert.deepEqual(balance([100, 100, 100, 100], 10, 330), [[0, 1], [2, 3]]);
  assert.deepEqual(balance([100, 100], 10, 400), [[0, 1]]);
  assert.equal(balance([500], 10, 400), null);
  assert.deepEqual(balance([], 10, 400), []);
});

test('a title steps down in size until it fits, and the card is always 1200 by 630', async () => {
  const short = await fitTitle('Blonde Turns 10');
  assert.deepEqual(short, { size: 96, lines: ['Blonde Turns 10'] });
  const lead = await fitTitle('The thing that gets us to the thing');
  assert.equal(lead.size, 96);
  assert.deepEqual(lead.lines, ['The thing that', 'gets us to the thing']);
  const long = await fitTitle('What a small language model, and Halt and Catch Fire, taught me about choosing a constraint and sticking with it for a year');
  assert.ok(long.size < 96 && long.lines.length <= 4, 'a long title is smaller, in at most four lines');
  assert.equal(long.lines.join(' ').split(' ').length, 23, 'and loses no words');
  const word = await fitTitle('Antidisestablishmentarianism-and-other-unbreakable-words considered harmful');
  assert.ok(word.size < 54, 'a word wider than the card shrinks the type until it fits');

  // Letters outside the Latin file (the dotless i here) fall through to the next file.
  const png = await essayCard({ title: 'GR\u00d8D, Sk\u00e5l and \u0131', label: 'Essay \u00b7 6 min' });
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), CARD.width);
  assert.equal(png.readUInt32BE(20), CARD.height);
  assert.equal(CARD.width, 1200);
  assert.equal(CARD.height, 630);
});
