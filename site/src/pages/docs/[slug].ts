import type { APIRoute } from 'astro';
import { getDocHtmlFromBlood, getDocMdFromBlood } from '../../lib/blood-wasm';

export const GET: APIRoute = async ({ params, request, url }) => {
  const rawSlug = params.slug || 'index';
  const isMdPath = rawSlug.endsWith('.md');
  const slug = (isMdPath ? rawSlug.slice(0, -3) : rawSlug).toLowerCase();
  const accept = request.headers.get('accept') || '';
  const wantMd =
    isMdPath ||
    url.searchParams.get('format') === 'md' ||
    (accept.includes('text/markdown') && !accept.includes('text/html'));

  if (wantMd) {
    const md = getDocMdFromBlood(slug);
    if (!md) {
      return new Response('Documentation page not found.\n', { status: 404 });
    }
    return new Response(md, {
      status: 200,
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'cache-control': 'public, max-age=300',
        'x-rendered-by': 'Blood-0.0.26-Wasm',
      },
    });
  }

  const html = getDocHtmlFromBlood(slug);
  if (!html) {
    return new Response('Documentation page not found.', { status: 404 });
  }
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=300',
      link: `</docs/${slug}.md>; rel="alternate"; type="text/markdown"`,
      'x-rendered-by': 'Blood-0.0.26-Wasm',
    },
  });
};
