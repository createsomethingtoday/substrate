import type { APIRoute } from 'astro';
import { getLlmsFullTxtFromBlood } from '../lib/blood-wasm';

export const GET: APIRoute = async () =>
  new Response(getLlmsFullTxtFromBlood(), {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'x-rendered-by': 'Blood-0.0.26-Wasm',
    },
  });
