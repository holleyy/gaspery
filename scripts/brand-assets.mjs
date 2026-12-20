// Prints the pictures that stand for the whole site outside its own pages:
//
//   public/og/card.png            the share card a link unfurls with, 1200 x 630
//   public/favicon.ico            the tab icon for browsers that skip favicon.svg
//   public/apple-touch-icon.png   the Home Screen icon, 180 x 180
//
// All three are drawn from the logo pack (src/assets/logo) in the notebook's
// dark paper and two inks. public/favicon.svg is written by hand and is the
// source of the .ico. The card is a small page set in the site's own faces,
// drawn by headless Chrome at twice size and reduced. Run from the repo root:
//
//   node scripts/brand-assets.mjs
//
// Chrome is looked for where a Mac keeps it; set CHROME to use another.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname;
const pub = (path) => join(ROOT, 'public', path);
const logo = (name) => readFileSync(join(ROOT, 'src/assets/logo', name), 'utf8');
const W = 1200, H = 630;

// The notebook's dark tokens (src/styles/notebook.css).
const PAPER = '#191712', INK = '#EDE8DC', INK_2 = '#BDB8AD', INK_3 = '#9A958A', RULE = 'rgba(237, 232, 220, .16)';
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
const faces = JSON.parse(readFileSync(join(ROOT, 'src/lib/fonts.json'), 'utf8'));
const fontCss = ['family=Newsreader:ital,opsz,wght@0,6..72,300..800;1,6..72,300..800', 'family=IBM+Plex+Mono:wght@400;500']
  .map((f) => faces[f].replaceAll('url(/fonts/', `url(file://${pub('fonts/')}`)).join('');

// The lockup as drawn, in the page's ink. The one addition is the teal pass
// showing from behind the ball: the site's single out-of-register moment,
// which on a page sits behind the tagline's full stop.
const lockup = logo('Gaspery-reverse.svg').replaceAll('#F6F1E6', INK)
  .replace('<g id="nomi"', `<circle cx="1133.5" cy="324.5" r="38" fill="${TEAL}"/><g id="nomi"`);

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCss}
* { margin: 0; box-sizing: border-box; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
body { position: relative; background: ${PAPER}; color: ${INK}; font-family: "Newsreader", serif; -webkit-font-smoothing: antialiased; }
/* Small, with the paper left empty around it: the card is quiet the way the
   pages are. 69px, so the G's own left edge sits on the 72px margin the
   text keeps. */
.lockup { position: absolute; left: 69px; top: 76px; width: 430px; }
.lockup svg { display: block; width: 100%; height: auto; }
.line { position: absolute; left: 72px; top: 438px; font-size: 37px; font-weight: 400; letter-spacing: -.012em; color: ${INK_2}; font-optical-sizing: auto; }
.foot {
  position: absolute; left: 72px; right: 72px; bottom: 50px; padding-top: 26px; border-top: 1px solid ${RULE};
  display: flex; justify-content: space-between; align-items: center;
  font-family: "IBM Plex Mono", monospace; font-weight: 500; font-size: 17px; letter-spacing: .14em; text-transform: uppercase; color: ${INK_3};
}
.inks { display: inline-flex; margin-right: 18px; vertical-align: -2px; }
.inks i { width: 16px; height: 16px; background: ${PINK}; }
.inks i + i { background: ${TEAL}; margin-left: 4px; }
</style></head><body>
  <div class="lockup">${lockup}</div>
  <p class="line">A working notebook. Product, design &amp; small software.</p>
  <p class="foot"><span><span class="inks"><i></i><i></i></span>Made with two inks</span><span>Alex Holley · gaspery.com</span></p>
</body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'gaspery-card-'));
const page = join(dir, 'card.html');
writeFileSync(page, html);

const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--no-sandbox',
  `--remote-debugging-port=${port}`, `--user-data-dir=${join(dir, 'profile')}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let target;
  for (let i = 0; i < 50 && !target; i += 1) {
    await sleep(200);
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params = {}) => new Promise((resolve) => { id += 1; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url: `file://${page}` });
  await sleep(800);
  const ready = await send('Runtime.evaluate', {
    expression: `(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight).join(', '); })()`,
    awaitPromise: true, returnByValue: true,
  });
  console.log('faces:', ready.result?.result?.value);
  await sleep(300);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  // Flat colour, so a PNG stays small and the edges of the type stay clean.
  const info = await sharp(Buffer.from(shot.result.data, 'base64')).resize({ width: W, height: H, kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: false }).toFile(pub('og/card.png'));
  console.log('wrote og/card.png', info.width, info.height, Math.round(info.size / 1024) + ' KB');
  ws.close();
} finally {
  chrome.kill();
}
