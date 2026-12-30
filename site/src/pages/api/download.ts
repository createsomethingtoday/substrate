import type { APIRoute } from 'astro';
import { recordValidatedEvent, resolveRuntimeEnv } from '../../lib/telemetry';

const DEFAULT_RELEASE_ASSET_URL =
  'https://substrate.createsomething.agency/api/download';

export const GET: APIRoute = async ({ request, locals }) => {
  const env = resolveRuntimeEnv(locals);
  const ref = request.headers.get('referer') || '';
  let refHost = '';
  try {
    refHost = ref ? new URL(ref).hostname : '';
  } catch {
    refHost = '';
  }

  await recordValidatedEvent(
    env,
    JSON.stringify({
      event: 'download_click',
      target: 'api-download-redirect',
      path: '/api/download',
      referrerHost: refHost,
      arch: 'macos-arm64',
      build: 138,
    }),
  );

  const downloadTarget = env.SUBSTRATE_DOWNLOAD_URL || DEFAULT_RELEASE_ASSET_URL;
  return new Response(null, {
    status: 302,
    headers: {
      location: downloadTarget,
      'cache-control': 'no-store',
      'x-rendered-by': 'Blood-0.0.26-Wasm',
      'x-substrate-build': '138',
      'x-substrate-sha256': 'abab0c1bdb16c537f00ba3cdb58d018219bc57486fadfb7bdb8a87b5de406e40',
    },
  });
};
