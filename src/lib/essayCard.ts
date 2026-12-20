import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as fontkit from 'fontkit';
import wawoff2 from 'wawoff2';
import sharp from 'sharp';

/* A post's share card: the picture a link to it unfurls with. 1200 x 630,
   the wordmark small, the title large in the serif, one line of facts.

   It is drawn at build time, for every post, with no browser: the letters
   are read out of the site's own typeface files as outlines and handed to
   sharp as one SVG. So a post written in Keystatic gets its card on the
   next deploy without anyone running a script.

   Node only. Pages never import this; they name the card's address with
   cardOf (src/lib/notebook.ts) and src/pages/og/writing/[id].png.ts draws it. */

export const CARD = { width: 1200, height: 630 };

// The notebook's dark tokens (src/styles/notebook.css).
const PAPER = '#191712', INK = '#EDE8DC', INK_3 = '#9A958A', PINK = '#FF5896', TEAL = '#63CCAF';

const MARGIN = 96;
const MEASURE = CARD.width - MARGIN * 2;
/* The title hangs 208px down, under the wordmark. A tall block is lifted so
   its last line keeps clear of the facts, but never into the wordmark. */
const TITLE_TOP = 208, TITLE_TOP_MIN = 172, TITLE_BOTTOM = 468;
/* The title steps down until it fits: three lines at the two large sizes,
   four below that. -0.035em and a line height of 1 are the page's own
   display setting (.display in notebook.css). */
const STEPS = [{ size: 96, lines: 3 }, { size: 84, lines: 3 }, { size: 72, lines: 4 }, { size: 62, lines: 4 }, { size: 54, lines: 4 }];
const TITLE_TRACKING = -0.035;
const LABEL_SIZE = 26, LABEL_TRACKING = 0.14;

const root = (...parts: string[]) => join(process.cwd(), ...parts);

type Font = any; // fontkit ships no types
type Shaped = { paths: string; width: number };

/* Each family is served as several files split by script. The Latin file
   comes first; a letter it lacks falls through to the next. */
function filesOf(family: string, weight?: string): string[] {
  const faces = JSON.parse(readFileSync(root('src/lib/fonts.json'), 'utf8')) as Record<string, string>;
  const css = faces[family];
  if (!css) throw new Error(`No local typeface for "${family}". Run: node scripts/fetch-fonts.mjs`);
  const files = [...css.matchAll(/@font-face\{([^}]*)\}/g)].map((m) => m[1])
    .filter((face) => /font-style:normal/.test(face) && (!weight || new RegExp(`font-weight:${weight}\\b`).test(face)))
    .map((face) => ({ file: /url\(\/fonts\/([^)]+)\)/.exec(face)![1], latin: /unicode-range:U\+0000-00FF/.test(face) }));
  return files.sort((a, b) => Number(b.latin) - Number(a.latin)).map((f) => f.file);
}

async function open(file: string, variation?: Record<string, number>): Promise<Font> {
  // fontkit cannot set a variable font's axes while it is still packed as woff2.
  const ttf = Buffer.from(await wawoff2.decompress(readFileSync(root('public/fonts', file))));
  const font = fontkit.create(ttf) as Font;
  return variation ? font.getVariation(variation) : font;
}

let faces: Promise<{ serif: Font[]; mono: Font[] }> | undefined;
function load() {
  faces ??= (async () => {
    // One file at a time: the woff2 unpacker shares one buffer between calls.
    const each = async (files: string[], variation?: Record<string, number>) => {
      const fonts: Font[] = [];
      for (const file of files) fonts.push(await open(file, variation));
      return fonts;
    };
    return {
      // Weight 400 at the largest optical size, as a browser sets type this big.
      serif: await each(filesOf('family=Newsreader:ital,opsz,wght@0,6..72,300..800;1,6..72,300..800'), { wght: 400, opsz: 72 }),
      mono: await each(filesOf('family=IBM+Plex+Mono:wght@400;500', '500')),
    };
  })();
  return faces;
}

/** One run of text as outlines, its left edge on x = 0 and its baseline on y = 0. */
function shape(text: string, fonts: Font[], size: number, tracking: number): Shaped {
  // Split into stretches each font can set, so kerning holds inside a stretch.
  const runs: { font: Font; text: string }[] = [];
  for (const ch of text) {
    const font = fonts.find((f) => f.hasGlyphForCodePoint(ch.codePointAt(0)!)) ?? fonts[0];
    const last = runs[runs.length - 1];
    if (last && last.font === font) last.text += ch; else runs.push({ font, text: ch });
  }
  const gap = tracking * size;
  let x = 0, paths = '';
  for (const run of runs) {
    const scale = size / run.font.unitsPerEm;
    const laid = run.font.layout(run.text);
    laid.glyphs.forEach((glyph: any, i: number) => {
      const at = laid.positions[i];
      const d = glyph.path.toSVG();
      if (d) paths += `<path transform="translate(${(x + at.xOffset * scale).toFixed(2)} ${(-at.yOffset * scale).toFixed(2)}) scale(${scale} ${-scale})" d="${d}"/>`;
      x += at.xAdvance * scale + gap;
    });
  }
  return { paths, width: Math.max(0, x - gap) };
}

/** Break words into the fewest lines that fit `max`, then even the lines out,
    as `text-wrap: balance` does on the page. Returns each line's word
    indexes, or null when a single word is wider than the measure. */
export function balance(widths: number[], space: number, max: number): number[][] | null {
  if (widths.some((w) => w > max)) return null;
  const n = widths.length;
  if (n === 0) return [];
  const span = (from: number, to: number) => widths.slice(from, to).reduce((a, w) => a + w, 0) + space * (to - from - 1);
  // Fewest lines, filling greedily.
  let count = 1, used = 0;
  for (const w of widths) {
    if (used && used + space + w > max) { count += 1; used = w; } else used += (used ? space : 0) + w;
  }
  // Of all ways to make that many lines, the one whose widest line is narrowest.
  const best: { cost: number; breaks: number[] }[][] = Array.from({ length: count + 1 }, () => []);
  best[0][0] = { cost: 0, breaks: [] };
  for (let line = 1; line <= count; line += 1) {
    for (let end = line; end <= n; end += 1) {
      for (let start = line - 1; start < end; start += 1) {
        const before = best[line - 1][start];
        const width = span(start, end);
        if (!before || width > max) continue;
        const cost = Math.max(before.cost, width);
        if (!best[line][end] || cost < best[line][end].cost) best[line][end] = { cost, breaks: [...before.breaks, end] };
      }
    }
  }
  const found = best[count][n];
  if (!found) return null;
  let from = 0;
  return found.breaks.map((to) => { const line = Array.from({ length: to - from }, (_, i) => from + i); from = to; return line; });
}

/** The size and lines a title is set at. Exported for the tests. */
export async function fitTitle(title: string): Promise<{ size: number; lines: string[] }> {
  const { serif } = await load();
  const words = title.trim().split(/\s+/);
  for (const step of STEPS) {
    const widths = words.map((w) => shape(w, serif, step.size, TITLE_TRACKING).width);
    const space = shape('n n', serif, step.size, TITLE_TRACKING).width - 2 * shape('n', serif, step.size, TITLE_TRACKING).width;
    const lines = balance(widths, space, MEASURE);
    if (lines && lines.length <= step.lines) return { size: step.size, lines: lines.map((line) => line.map((i) => words[i]).join(' ')) };
  }
  // Longer than any title here has ever been, or one word wider than the
  // card: the smallest size, shrunk until its widest word fits, cut to four lines.
  const last = STEPS[STEPS.length - 1];
  const widest = Math.max(...words.map((w) => shape(w, serif, last.size, TITLE_TRACKING).width));
  const size = Math.floor(last.size * Math.min(1, MEASURE / widest));
  const widths = words.map((w) => Math.min(MEASURE, shape(w, serif, size, TITLE_TRACKING).width));
  const lines = (balance(widths, size * 0.2, MEASURE) ?? [words.map((_, i) => i)]).slice(0, last.lines);
  return { size, lines: lines.map((line) => line.map((i) => words[i]).join(' ')) };
}

/** The card as a PNG. `label` is the line of facts, e.g. "Essay · 6 min". */
export async function essayCard({ title, label }: { title: string; label: string }): Promise<Buffer> {
  const { serif, mono } = await load();
  const { size, lines } = await fitTitle(title);

  // Where a browser puts the first baseline of a block with a line height of 1.
  const face = serif[0];
  const scale = size / face.unitsPerEm;
  const top = Math.max(TITLE_TOP_MIN, Math.min(TITLE_TOP, TITLE_BOTTOM - size * lines.length));
  const first = top + (size - (face.ascent - face.descent) * scale) / 2 + face.ascent * scale;
  const titlePaths = lines.map((line, i) =>
    `<g transform="translate(${MARGIN} ${(first + i * size).toFixed(2)})">${shape(line, serif, size, TITLE_TRACKING).paths}</g>`).join('');

  const baseline = CARD.height - 92;
  const labelPaths = shape(label.toUpperCase(), mono, LABEL_SIZE, LABEL_TRACKING).paths;

  // The wordmark from the logo pack, in the page's ink, at header scale.
  const wordmark = readFileSync(root('src/assets/logo/Gaspery-wordmark-reverse.svg'), 'utf8')
    .replace(/<\?xml[^>]*>/, '').replaceAll('#F6F1E6', INK)
    .replace('<svg ', '<svg x="93" y="84" width="176" height="47.7" ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}" height="${CARD.height}" viewBox="0 0 ${CARD.width} ${CARD.height}">
<rect width="${CARD.width}" height="${CARD.height}" fill="${PAPER}"/>
${wordmark}
<g fill="${INK}">${titlePaths}</g>
<rect x="${MARGIN}" y="${baseline - 21}" width="22" height="22" fill="${PINK}"/>
<rect x="${MARGIN + 27}" y="${baseline - 21}" width="22" height="22" fill="${TEAL}"/>
<g fill="${INK_3}" transform="translate(${MARGIN + 71} ${baseline})">${labelPaths}</g>
</svg>`;
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
