/* What the notebook pages (src/layouts/Notebook.astro) need to know about a
   piece of writing, kept as pure functions over plain data so they can be
   tested under `node --test`, like src/lib/links.ts beside it. */
import { isFeature, isLink, readingTimeOf, sourceDomain, type WritingData } from './links.ts';

export type NotebookData = WritingData & { shortDek?: string; featured?: boolean };
export type NotebookEntry = { id: string; data: NotebookData; body?: string };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A date as the notebook prints it: `30 Oct 2026`. Read in UTC, which is
    how a date-only frontmatter value is stored, so the day never slips. */
export function shortDate(date: Date): string {
  return `${String(date.getUTCDate()).padStart(2, '0')} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** The machine form for a <time> element. */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The line a list shows under a title, and an essay's standfirst: the short
    dek when one is written, else the dek. */
export function shortDekOf(data: { dek: string; shortDek?: string }): string {
  return data.shortDek?.trim() || data.dek;
}

/** The fact at the end of a row and in a head's rail: a link post shows where
    it points, anything else how long it takes to read. */
export function measureOf(entry: NotebookEntry): string | undefined {
  return isLink(entry.data) ? sourceDomain(entry.data.sourceUrl) : readingTimeOf(entry);
}

/** The line of facts on a post's share card: what kind of piece it is, then
    its measure. A study uses its own eyebrow, as its page does. */
export function cardLabelOf(entry: NotebookEntry & { data: { template?: string; eyebrow?: string } }): string {
  const kind = isLink(entry.data) ? 'Link' : isFeature(entry.data) ? (entry.data.eyebrow?.trim() || 'Study') : 'Essay';
  const measure = measureOf(entry);
  return measure ? `${kind} \u00b7 ${measure}` : kind;
}

/** Where a post's share card lives and how it reads aloud. The picture is
    drawn at build time by src/pages/og/writing/[id].png.ts. */
export function cardOf(entry: { id: string; data: { title: string } }): { src: string; alt: string } {
  return {
    src: `/og/writing/${entry.id}.png`,
    alt: `The title \u201c${entry.data.title}\u201d on dark paper, under the Gaspery wordmark.`,
  };
}

/** The essay the home page leads with. The newest one marked "Start here" in
    Keystatic; with none marked, the newest essay, so the block is never
    empty. Link posts never lead: their headline points somewhere else. */
export function leadEssay<T extends NotebookEntry>(sorted: T[]): T | null {
  const essays = sorted.filter((e) => !isLink(e.data));
  return essays.find((e) => e.data.featured) ?? essays[0] ?? null;
}

/** The pieces either side of one in a newest-first list. */
export function neighboursOf<T extends { id: string }>(sorted: T[], id: string): { newer: T | null; older: T | null } {
  const i = sorted.findIndex((e) => e.id === id);
  if (i < 0) return { newer: null, older: null };
  return { newer: sorted[i - 1] ?? null, older: sorted[i + 1] ?? null };
}

export type Row = {
  id: string;
  href: string;
  title: string;
  date: Date;
  dek: string;
  measure?: string;
  sourceUrl?: string;
  isNew: boolean;
  isStudy: boolean;
};

/** One row of a writing list. */
export function toRow(entry: NotebookEntry, newestId: string | null): Row {
  return {
    id: entry.id,
    href: `/writing/${entry.id}`,
    title: entry.data.title,
    date: entry.data.date,
    dek: shortDekOf(entry.data),
    measure: measureOf(entry),
    sourceUrl: isLink(entry.data) ? entry.data.sourceUrl : undefined,
    isNew: entry.id === newestId,
    isStudy: isFeature(entry.data),
  };
}

/** `1 piece`, `10 pieces`: a count with its noun, for the rail's fact lines. */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
