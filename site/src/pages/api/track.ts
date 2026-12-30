import type { APIRoute } from 'astro';
import { recordValidatedEvent, resolveRuntimeEnv } from '../../lib/telemetry';

export const POST: APIRoute = async ({ request, locals }) => {
  const env = resolveRuntimeEnv(locals);
  const rawBody = await request.text();
  if (rawBody.length > 4096) {
    return new Response(
      JSON.stringify({ ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'Event body exceeds 4KB limit.' }),
      { status: 413, headers: { 'content-type': 'application/json; charset=utf-8' } },
    );
  }
  const result = await recordValidatedEvent(env, rawBody || '{}');
  if (!result.ok) {
    return new Response(JSON.stringify(result), {
      status: 400,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'x-validated-by': 'Blood-0.0.26-Wasm',
      },
    });
  }
  return new Response(JSON.stringify(result), {
    status: 202,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-validated-by': 'Blood-0.0.26-Wasm',
    },
  });
};

export const GET: APIRoute = async () =>
  new Response(
    JSON.stringify({
      ok: true,
      endpoint: '/api/track',
      method: 'POST',
      validatedBy: 'Blood-0.0.26-Wasm',
      allowedEvents: [
        'page_view',
        'download_click',
        'checksum_copy',
        'github_star_click',
        'github_fork_click',
        'screen_select',
        'release_notes_toggle',
      ],
    }),
    {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    },
  );
