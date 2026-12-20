// Prints the pictures that stand for the whole site outside its own pages:
//
//   public/og/card.<hash>.png     the share card a link to the site unfurls with, 1200 x 630
//   public/og/card.png            the same picture at the card's first address
//   src/lib/brand.json            the card's address and its description, for the layouts
//   public/favicon.ico            the tab icon for browsers that skip favicon.svg
//   public/apple-touch-icon.png   the Home Screen icon, 180 x 180
//
// The card's name carries a hash of its contents, as the typefaces' names do.
// Apps keep their own copy of a card for as long as they like, some of them
// by its address, so a redrawn card under the old name goes on unfurling as
// the old picture. A new name is a picture no app has seen.
//
// All three are drawn from the logo pack (src/assets/logo) in the notebook's
// dark paper and two inks, by sharp alone, so this runs anywhere. A post's own
// card is not printed here: the build draws those (src/lib/essayCard.ts).
// public/favicon.svg is written by hand and is the source of the .ico.
// Run from the repo root:
//
//   node scripts/brand-assets.mjs
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname;
const pub = (path) => join(ROOT, 'public', path);
const logo = (name) => readFileSync(join(ROOT, 'src/assets/logo', name), 'utf8');
const W = 1200, H = 630;

// The notebook's dark tokens (src/styles/notebook.css).
const PAPER = '#191712', INK = '#EDE8DC';
const PINK = '#FF5896', TEAL = '#63CCAF';

// ---- The tab icon ---------------------------------------------------------
// An .ico is a small directory of pictures; each one here is a PNG.
const svgIcon = readFileSync(pub('favicon.svg'));
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => sharp(svgIcon, { density: 72 * (s / 64) * 8 }).resize(s, s).png().toBuffer()));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(s, at); head.writeUInt8(s, at + 1); head.writeUInt16LE(1, at + 4); head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(pngs[i].length, at + 8); head.writeUInt32LE(offset, at + 12);
  offset += pngs[i].length;
});
writeFileSync(pub('favicon.ico'), Buffer.concat([head, ...pngs]));
console.log('wrote favicon.ico', sizes.join(', '));

// ---- The Home Screen icon -------------------------------------------------
// Nomi's head with the full stop. The phone rounds the corners itself, so
// the paper runs to the edge.
const profile = logo('Nomi-profile-reverse.svg').replace(/<\?xml[^>]*>/, '').replaceAll('#F6F1E6', INK);
const inner = profile.replace(/<svg[^>]*>/, '').replace('</svg>', '').replace(/<title>[^<]*<\/title>/, '');
const touch = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${PAPER}"/>
<g transform="translate(32 32) scale(.74) translate(-32.5 -32.5)" fill-rule="evenodd">${inner}</g></svg>`;
await sharp(Buffer.from(touch), { density: 72 * (180 / 64) * 4 }).resize(180, 180).png().toFile(pub('apple-touch-icon.png'));
console.log('wrote apple-touch-icon.png 180');

// ---- The share card -------------------------------------------------------
// The lockup with the ball out of her mouth and ahead of her: Nomi is running
// at the full stop across the empty paper. Everything sits inside the middle
// 630px, so an app that crops the card square still shows all of it. The
// teal pass shows from behind the ball: the site's one out-of-register moment.
const lockup = logo('Gaspery-reverse.svg').replace(/<\?xml[^>]*>/, '').replaceAll('#F6F1E6', INK)
  .replace(/<circle id="full-stop"[^>]*\/>/, '')
  .replace('<svg ', '<svg x="287" y="204" width="410" height="201.8" ');
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${PAPER}"/>
${lockup}
<circle cx="873.5" cy="260.5" r="13.5" fill="${TEAL}"/>
<circle cx="867.5" cy="254.5" r="13.5" fill="${PINK}"/>
</svg>`;
// Drawn at twice size and reduced, so the curves are as smooth as a browser's.
const { data, info } = await sharp(Buffer.from(card), { density: 144 }).resize({ width: W, height: H, kernel: 'lanczos3' })
  .png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true });
const name = `card.${createHash('sha256').update(data).digest('hex').slice(0, 8)}.png`;
for (const old of readdirSync(pub('og'))) if (/^card\.[0-9a-f]{8}\.png$/.test(old)) rmSync(pub('og/' + old));
writeFileSync(pub('og/' + name), data);
// Pages an app saved before the rename still ask for the first address.
writeFileSync(pub('og/card.png'), data);
// What the picture shows, for a reader who cannot see it. It is written here
// so that whoever redraws the card rewrites its description in the same place.
const cardAlt = 'The Gaspery wordmark on dark paper. Above it a dalmatian runs after a pink ball.';
writeFileSync(join(ROOT, 'src/lib/brand.json'), JSON.stringify({ card: '/og/' + name, cardAlt }, null, 2) + '\n');
console.log('wrote og/' + name, info.width, info.height, Math.round(info.size / 1024) + ' KB');
