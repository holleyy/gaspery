import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
// The `.ts` extension is required here: Node's native type stripping runs
// this file directly, and ESM in Node needs explicit extensions.
import { count, isoDate, leadEssay, measureOf, neighboursOf, shortDate, shortDekOf, toRow } from '../src/lib/notebook.ts';
import { PAPER_STORAGE_KEY, resolvePaper } from '../src/lib/paper.ts';
import { THEME_STORAGE_KEY } from '../src/lib/theme.ts';
import { Nomi } from '../src/lib/nomi/rig.js';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(`${dir}/${d.name}`) : [`${dir}/${d.name}`]);

const essay = { id: 'two-ink', data: { title: 'The two-ink discipline', date: new Date('2026-07-18'), dek: 'A dek.', readingTime: '7 min' } };
const link = { id: 'worry-stone', data: { title: 'Worry Stone', date: new Date('2026-08-11'), dek: 'A remark.', sourceUrl: 'https://ethanmarcotte.com/x' } };
const study = { id: 'a-mark', data: { title: 'A mark that listens', date: new Date('2026-09-05'), dek: 'A study.', template: 'feature' }, body: 'word '.repeat(690) };

/* The data helpers */

test('shortDate prints a date-only value on its own day, in UTC', () => {
  assert.equal(shortDate(new Date('2026-10-30')), '30 Oct 2026');
  assert.equal(shortDate(new Date('2026-06-09')), '09 Jun 2026');
  assert.equal(isoDate(new Date('2026-10-30')), '2026-10-30');
});

test('shortDekOf prefers the short dek and falls back to the dek', () => {
  assert.equal(shortDekOf({ dek: 'Long.', shortDek: 'Short.' }), 'Short.');
  assert.equal(shortDekOf({ dek: 'Long.' }), 'Long.');
  // Keystatic can save an empty or blank field; that is not a short dek.
  assert.equal(shortDekOf({ dek: 'Long.', shortDek: '   ' }), 'Long.');
});

test('measureOf is the source for a link and the reading time for anything else', () => {
  assert.equal(measureOf(link), 'ethanmarcotte.com');
  assert.equal(measureOf(essay), '7 min');
  assert.equal(measureOf(study), '3 min');
});

test('leadEssay is the newest essay marked Start here', () => {
  const older = { ...essay, id: 'older', data: { ...essay.data, featured: true } };
  const newer = { ...essay, id: 'newer', data: { ...essay.data, featured: true } };
  assert.equal(leadEssay([link, essay, newer, older])?.id, 'newer');
});

test('leadEssay falls back to the newest essay, and never to a link', () => {
  assert.equal(leadEssay([link, essay, study])?.id, 'two-ink');
  // A link marked by mistake still cannot lead: its headline points away.
  const marked = { ...link, data: { ...link.data, featured: true } };
  assert.equal(leadEssay([marked, essay])?.id, 'two-ink');
  assert.equal(leadEssay([link]), null);
  assert.equal(leadEssay([]), null);
});

test('neighboursOf gives the pieces either side in a newest-first list', () => {
  const list = [study, link, essay];
  assert.deepEqual(neighboursOf(list, 'worry-stone'), { newer: study, older: essay });
  assert.deepEqual(neighboursOf(list, 'a-mark'), { newer: null, older: link });
  assert.deepEqual(neighboursOf(list, 'two-ink'), { newer: link, older: null });
  assert.deepEqual(neighboursOf(list, 'missing'), { newer: null, older: null });
});

test('toRow maps an essay and flags it as new when it matches', () => {
  assert.deepEqual(toRow(essay, 'two-ink'), {
    id: 'two-ink',
    href: '/writing/two-ink',
    title: 'The two-ink discipline',
    date: new Date('2026-07-18'),
    dek: 'A dek.',
    measure: '7 min',
    sourceUrl: undefined,
    isNew: true,
    isStudy: false,
  });
});

test('toRow carries a link to its source and marks a study', () => {
  const row = toRow(link, 'two-ink');
  assert.equal(row.sourceUrl, 'https://ethanmarcotte.com/x');
  assert.equal(row.href, '/writing/worry-stone');
  assert.equal(row.measure, 'ethanmarcotte.com');
  assert.equal(row.isNew, false);
  assert.equal(toRow(study, null).isStudy, true);
});

test('count agrees with its noun', () => {
  assert.equal(count(1, 'piece'), '1 piece');
  assert.equal(count(10, 'piece'), '10 pieces');
  assert.equal(count(0, 'small tool'), '0 small tools');
});

/* Paper */

test('the notebook is dark unless bone was chosen, and never throws', () => {
  assert.equal(resolvePaper('light'), 'light');
  assert.equal(resolvePaper('dark'), 'dark');
  assert.equal(resolvePaper(null), 'dark');
  assert.equal(resolvePaper(undefined), 'dark');
  assert.equal(resolvePaper('system'), 'dark');
  assert.equal(resolvePaper('aubergine'), 'dark');
  assert.equal(resolvePaper(42), 'dark');
});

const layout = read('src/layouts/Notebook.astro');
const css = read('src/styles/notebook.css');
const paperSwitch = read('src/components/notebook/PaperSwitch.astro');

test('the paper choice shares its storage key with the rest of the site', () => {
  // A choice made here is the one a product page reads too.
  assert.equal(PAPER_STORAGE_KEY, THEME_STORAGE_KEY);
  // The pre-paint script runs before the bundle and repeats the literal.
  const match = layout.match(/localStorage\.getItem\(\s*['"]([^'"]+)['"]\s*\)/);
  assert.ok(match, 'Notebook.astro does not read localStorage in its inline script');
  assert.equal(match[1], PAPER_STORAGE_KEY);
  assert.match(layout, /<script is:inline>/);
});

test('the paper switch takes its rule from the paper module', () => {
  // The notebook has two papers and no system state; src/lib/theme.ts holds
  // the product pages' three-state rule, which is a different one.
  assert.doesNotMatch(paperSwitch, /lib\/theme/);
  assert.match(paperSwitch, /lib\/paper/);
});

test('a page is served dark, with one appearance control that starts hidden', () => {
  assert.match(layout, /<html lang="en" data-theme="dark">/);
  const tags = layout.match(/<meta name="theme-color"[^>]*>/g) ?? [];
  assert.equal(tags.length, 1);
  // The class scripts/verify-parity.sh counts, exactly as it greps for it.
  assert.equal(paperSwitch.match(/class="theme-toggle"/g)?.length, 1);
  assert.match(paperSwitch, /<button type="button" class="theme-toggle" hidden>/);
  assert.match(css, /\.theme-toggle:not\(\[hidden\]\)\s*\{[^}]*display:/);
  assert.doesNotMatch(css, /\.theme-toggle\s*\{[^}]*display:/);
});

test('the browser chrome colours are the paper tokens', () => {
  const dark = css.match(/:root\s*\{[^}]*--paper:\s*(#[0-9A-Fa-f]{6})/);
  const light = css.match(/:root\[data-theme='light'\]\s*\{[^}]*--paper:\s*(#[0-9A-Fa-f]{6})/);
  assert.ok(dark && light, 'paper tokens not found');
  for (const [name, source] of [['Notebook.astro', layout], ['PaperSwitch.astro', paperSwitch]] as const) {
    assert.ok(source.includes(dark[1]), `${name} is missing the dark paper literal ${dark[1]}`);
    assert.ok(source.includes(light[1]), `${name} is missing the bone paper literal ${light[1]}`);
  }
});

/* Type */

test('the stylesheet sets every size from the scale, and uses two faces', () => {
  // Six serif steps and two mono sizes, declared once.
  for (const token of ['--t-small', '--t-body', '--t-lead', '--t-head', '--t-title', '--t-display', '--m-label', '--m-fact']) {
    assert.match(css, new RegExp(`${token}:`), `${token} is not declared`);
  }
  const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.ok(sizes.length > 20, 'expected the stylesheet to set sizes');
  for (const size of sizes) assert.match(size, /^var\(--(t|m)-[a-z]+\)$/, `font-size ${size} is off the scale`);
  const families = [...css.matchAll(/font-family:\s*([^;]+);/g)].map((m) => m[1].trim());
  for (const family of families) assert.match(family, /^var\(--(serif|mono)\)$/, `font-family ${family} is not one of the two faces`);
  // The layout asks for exactly those two, and nothing from the Riso pair.
  assert.match(layout, /family=Newsreader:/);
  assert.match(layout, /family=IBM\+Plex\+Mono:wght@400;500/);
  assert.doesNotMatch(layout, /Merriweather|Inter:/);
});

test('the notebook layout stands apart from the product pages', () => {
  // Base.astro and global.css belong to the product pages, whose HTML the
  // parity gate holds byte for byte.
  assert.doesNotMatch(layout, /global\.css|layouts\/Base/);
  assert.doesNotMatch(css, /var\(--color-|var\(--font-|var\(--text-/);
});

/* Identity studies */

const studySheets = [
  'src/styles/feature.css',
  ...readdirSync(new URL('../src/components/feature/', import.meta.url)).map((f) => `src/components/feature/${f}`),
];

test('a study is set in the notebook’s tokens, faces and type scale', () => {
  // The studies were the last pages on the Riso tokens. On the notebook
  // layout those tokens do not exist, so a leftover would resolve to nothing
  // and the text would silently fall back to whatever it inherits.
  assert.equal(studySheets.length, 7, 'expected feature.css and the six blocks');
  for (const file of studySheets) {
    const source = read(file);
    // Declarations only: the comments still tell the Riso story in places.
    const rules = source.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(rules, /var\(--color-|var\(--font-|var\(--text-|var\(--radius-/, `${file} still reads a Riso token`);
    for (const [, size] of rules.matchAll(/font-size:\s*([^;}]+)[;}]/g)) {
      assert.match(size.trim(), /^var\(--(t|m)-[a-z]+\)$/, `${file}: font-size ${size} is off the scale`);
    }
    for (const [, family] of rules.matchAll(/font-family:\s*([^;}]+)[;}]/g)) {
      assert.match(family.trim(), /^var\(--(serif|mono)\)$/, `${file}: font-family ${family} is not one of the two faces`);
    }
  }
});

test('a study runs edge to edge inside the notebook’s header and footer', () => {
  const route = read('src/pages/writing/[...id].astro');
  assert.match(route, /<Notebook[^>]*\sbleed\b/);
  // `bleed` drops the page container from <main>; every other page keeps it.
  assert.match(layout, /<main class=\{bleed \? undefined : 'container'\} id="main">/);
  // The stage is the page container's own width and gutter, so a block's
  // left edge is the header's.
  const stage = read('src/styles/feature.css').match(/\.feature-wrap\s*\{([^}]*)\}/);
  assert.ok(stage, '.feature-wrap rule missing');
  const container = css.match(/\.container\s*\{([^}]*)\}/);
  assert.ok(container, '.container rule missing');
  const maxWidth = (rule: string) => rule.match(/max-width:\s*([^;]+);/)?.[1].trim();
  assert.equal(maxWidth(stage[1]), maxWidth(container[1]));
  assert.match(stage[1], /padding-inline:\s*var\(--gutter\)/);
  assert.match(container[1], /padding:\s*0 var\(--gutter\)/);
});

test('the band’s accent is the other paper’s pink, on both papers', () => {
  // The band sits on --ink, so its accent has to be the pink made for the
  // opposite ground.
  const token = (block: RegExp, name: string) => css.match(block)?.[1].match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1];
  const dark = /:root\s*\{([^}]*)\}/;
  const light = /:root\[data-theme='light'\]\s*\{([^}]*)\}/;
  assert.equal(token(dark, '--magenta-on-ink'), token(light, '--magenta-text'));
  assert.equal(token(light, '--magenta-on-ink'), token(dark, '--magenta-text'));
  assert.match(read('src/components/feature/Band.astro'), /\[data-accent\]\s*\{\s*color:\s*var\(--magenta-on-ink\)/);
});

/* Routes */

test('each writing route builds only its own kind of post', () => {
  const standard = read('src/pages/writing/[id].astro');
  const feature = read('src/pages/writing/[...id].astro');
  assert.match(standard, /layouts\/Notebook\.astro/);
  assert.match(standard, /!isFeature\(post\.data\)/);
  assert.doesNotMatch(standard, /layouts\/Base\.astro/);
  assert.match(feature, /layouts\/Notebook\.astro/);
  assert.match(feature, /\.filter\(\(post\) => isFeature\(post\.data\)/);
  assert.doesNotMatch(feature, /layouts\/Base\.astro/);
  // Two routes, so the studies' stylesheet reaches study pages only.
  assert.doesNotMatch(standard, /import [^;]*(FeatureArticle|feature\.css)/);
  assert.match(read('src/components/FeatureArticle.astro'), /import '\.\.\/styles\/feature\.css';/);
});

test('every notebook page is on the notebook layout', () => {
  const pages = [
    'src/pages/index.astro', 'src/pages/now.astro', 'src/pages/404.astro', 'src/pages/studio.astro',
    'src/pages/apps/[id].astro', 'src/pages/writing/[id].astro', 'src/pages/writing/[...id].astro',
    'src/components/notebook/WritingIndex.astro', 'src/components/notebook/TextPage.astro',
  ];
  for (const page of pages) assert.match(read(page), /layouts\/Notebook\.astro/, `${page} is not on the notebook layout`);
  for (const page of ['src/pages/about.astro', 'src/pages/company.astro']) assert.match(read(page), /notebook\/TextPage\.astro/);
  for (const page of ['src/pages/writing/index.astro', 'src/pages/essays.astro', 'src/pages/links.astro']) {
    assert.match(read(page), /notebook\/WritingIndex\.astro/);
  }
});

test('a link post in a list points at its source, with the star as the way back', () => {
  const rows = read('src/components/notebook/PostRows.astro');
  assert.match(rows, /<a class="row__title" href=\{row\.sourceUrl\}>/);
  assert.match(rows, /<a class="perma" href=\{row\.href\}>/);
});

/* Content */

test('the notebook fields are optional in both schemas', () => {
  // Required in Zod but optional in Keystatic is how deploys froze before.
  const zod = read('src/content.config.ts');
  assert.match(zod, /shortDek:\s*z\.string\(\)\.optional\(\)/);
  assert.match(zod, /featured:\s*z\.boolean\(\)\.optional\(\)/);
  const keystatic = read('keystatic.config.ts');
  const writing = keystatic.slice(keystatic.indexOf('writing: collection'), keystatic.indexOf('appPages: collection'));
  assert.match(writing, /shortDek: fields\.text\(/);
  assert.match(writing, /featured: fields\.checkbox\(/);
  const field = writing.slice(writing.indexOf('shortDek:'), writing.indexOf('featured:'));
  assert.doesNotMatch(field, /isRequired/);
});

test('the home page words are edited in Keystatic, not in the template', () => {
  const home = JSON.parse(read('src/data/home/index.json'));
  for (const key of ['tagline', 'intro', 'byline']) assert.equal(typeof home[key], 'string', `home.${key} missing`);
  assert.ok(home.nowSummary, 'nowSummary must survive');
  const keystatic = read('keystatic.config.ts');
  const singleton = keystatic.slice(keystatic.indexOf('home: singleton('), keystatic.indexOf('sidebar: singleton('));
  for (const key of ['tagline', 'intro', 'byline']) assert.match(singleton, new RegExp(`${key}: fields\\.text\\(`));
  const index = read('src/pages/index.astro');
  assert.match(index, /\{home\.tagline/);
  assert.match(index, /\{home\.intro/);
  // The template prints the full stop, in pink; the field must not carry one.
  assert.doesNotMatch(home.tagline, /\.$/);
  assert.match(index, /title="Gaspery · a working notebook"/);
});

test('the chrome says Gaspery; only content names Alex', () => {
  const chrome = [...walk('src/pages'), ...walk('src/layouts'), ...walk('src/components')];
  for (const f of chrome) assert.doesNotMatch(read(f), /Alex Holley/, `${f} still names Alex Holley`);
});

/* Nomi */

test('the first frame of the run is the logo, exactly', () => {
  const logo = Nomi.pose(Nomi.REST);
  const first = Nomi.pose(Nomi.CYCLES.gallop(0));
  assert.equal(first.sil, logo.sil);
  assert.equal(first.str, logo.str);
  assert.equal(first.y, 0);
});

test('Nomi is printed standing, and only moves for readers who want motion', () => {
  const component = read('src/components/notebook/Nomi.astro');
  // Drawn at build time, so she is there without JavaScript.
  assert.match(component, /Nomi\.pose\(Nomi\.STAND\)/);
  assert.match(component, /aria-hidden="true"/);
  const scene = read('src/lib/nomi/arrive.js');
  assert.match(scene, /prefers-reduced-motion: reduce/);
  assert.match(scene, /if \(still\) \{ rest\(\); return; \}/);
  // Once per visit: after the first arrival she is simply there.
  assert.match(scene, /if \(once && seen\(\)\) rest\(\); else run\(\);/);
  // Pointing at her starts a wag; a click has to be able to cut it short.
  assert.match(scene, /if \(stopWag\) \{ stopWag\(\); stopWag = null; busy = false; \}/);
});

test('on the 404 Nomi chases the ball, and both are printed at rest', () => {
  const page = read('src/pages/404.astro');
  assert.match(page, /<Nomi chase \/>/);
  assert.match(page, /class="split head lost"/);
  const component = read('src/components/notebook/Nomi.astro');
  // The ball is on the line ahead of her, so she does not carry one.
  assert.match(component, /\{!chase && <circle class="mark-stop" data-n="mouth"/);
  assert.match(component, /\{chase && <i class="nomi-ball"><\/i>\}/);
  assert.match(component, /if \(stage\.hasAttribute\('data-chase'\)\) chase\(stage\); else arrive\(stage\);/);
  const scene = read('src/lib/nomi/arrive.js');
  const chase = scene.slice(scene.indexOf('export function chase'));
  // Every visit, without touching the home page's once-per-visit memory.
  assert.match(chase, /once: false/);
  assert.match(scene, /if \(once\) remember\(\);/);
  // The ball is only ever moved as an offset from where the stylesheet rests it,
  // so the page reads right with no script and under reduced motion.
  assert.match(chase, /ball\.style\.transform = `translate\(/);
  const rules = css.slice(css.indexOf('/* 404: the chase.'), css.indexOf('.js .nomi-ball'));
  assert.match(rules, /\.nomi-ball \{[^}]*right: calc\(var\(--chase-h\) \* 0\.14\)/);
  assert.match(rules, /\.nomi-stage--chase \.nomi-actor \{ right: calc\(var\(--chase-h\) \* 0\.42\); \}/);
  assert.match(rules, /background: var\(--magenta\)/);
  assert.match(rules, /0 var\(--teal\)/);
  assert.match(css, /\.js \.nomi-ball \{ visibility: hidden; \}/);
});
