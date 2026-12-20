import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { essayCard } from '../../../lib/essayCard';
import { cardLabelOf } from '../../../lib/notebook';

/* One share card per post, drawn at build time (src/lib/essayCard.ts).
   Essays, link posts and identity studies all get one; the page names it
   with cardOf. Drafts are built under `astro dev` only, as their pages are. */
export const getStaticPaths = (async () => {
  const posts = await getCollection('writing');
  return posts
    .filter((post) => !(import.meta.env.PROD && post.data.draft))
    .map((post) => ({ params: { id: post.id }, props: { title: post.data.title, label: cardLabelOf(post) } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const png = await essayCard(props as { title: string; label: string });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
