import type { APIRoute } from 'astro';
import { getDocsIndexFromBlood } from '../../../lib/blood-wasm';

export const GET: APIRoute = async () =>
  new Response(JSON.stringify(getDocsIndexFromBlood(), null, 2), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'x-rendered-by': 'Blood-0.0.26-Wasm',
    },
  });
