import type { APIRoute } from 'astro';
import { searchDocsFromBlood } from '../../../lib/blood-wasm';

export const GET: APIRoute = async ({ url }) => {
  const q = url.searchParams.get('q') || '';
  const limit = Number(url.searchParams.get('limit') || '6');
  const res = searchDocsFromBlood(q, Number.isFinite(limit) ? limit : 6);
  return new Response(JSON.stringify(res, null, 2), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=60',
      'x-rendered-by': 'Blood-0.0.26-Wasm',
    },
  });
};
