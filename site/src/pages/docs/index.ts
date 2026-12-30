import type { APIRoute } from 'astro';
import { getDocHtmlFromBlood, getDocMdFromBlood } from '../../lib/blood-wasm';

export const GET: APIRoute = async ({ request, url }) => {
  const accept = request.headers.get('accept') || '';
  const wantMd =
    url.searchParams.get('format') === 'md' ||
    (accept.includes('text/markdown') && !accept.includes('text/html'));

  if (wantMd) {
    const md = getDocMdFromBlood('index') || '';
    return new Response(md, {
      status: 200,
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'cache-control': 'public, max-age=300',
        'x-rendered-by': 'Blood-0.0.26-Wasm',
      },
    });
  }

  const html = getDocHtmlFromBlood('index') || '';
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=300',
      link: '</docs/index.md>; rel="alternate"; type="text/markdown"',
      'x-rendered-by': 'Blood-0.0.26-Wasm',
    },
  });
};
