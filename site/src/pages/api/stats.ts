import type { APIRoute } from 'astro';
import { getFormattedStats, resolveRuntimeEnv } from '../../lib/telemetry';

export const GET: APIRoute = async ({ locals }) => {
  const env = resolveRuntimeEnv(locals);
  const stats = await getFormattedStats(env);
  return new Response(JSON.stringify(stats, null, 2), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-rendered-by': 'Blood-0.0.26-Wasm',
    },
  });
};
