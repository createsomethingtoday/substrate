import type { APIRoute } from 'astro';
import { getReleaseManifestFromBlood } from '../../lib/blood-wasm';

export const GET: APIRoute = async () => {
  try {
    const manifest = getReleaseManifestFromBlood();
    return new Response(JSON.stringify(manifest.ok ? manifest.result : manifest, null, 2), {
      status: manifest.ok ? 200 : 500,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'public, max-age=300',
        'x-rendered-by': 'Blood-0.0.26-Wasm',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { 'content-type': 'application/json; charset=utf-8' } },
    );
  }
};
