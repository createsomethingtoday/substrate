import type { APIRoute } from 'astro';
import { renderLandingPageFromBlood } from '../lib/blood-wasm';
import { getGitHubCounts } from '../lib/github';
import { readCounters, resolveRuntimeEnv } from '../lib/telemetry';

export const GET: APIRoute = async ({ url, locals }) => {
  const env = resolveRuntimeEnv(locals);
  const [gh, counters] = await Promise.all([getGitHubCounts(), readCounters(env)]);
  const activeScreen = url.searchParams.get('screen') ?? 'dark-chat-diff';

  const html = renderLandingPageFromBlood({
    canonicalUrl: env.CANONICAL_URL || 'https://substrate.createsomething.agency',
    downloadUrl: '/api/download',
    monorepoStars: gh.monorepo.stars,
    monorepoForks: gh.monorepo.forks,
    bloodStars: gh.blood.stars,
    bloodForks: gh.blood.forks,
    trackedViews: counters.pageViews,
    trackedDownloads: counters.downloads,
    activeScreen,
  });

  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-rendered-by': 'Blood-0.0.26-Wasm',
      'x-substrate-build': '146',
      'cache-control': 'public, max-age=60, stale-while-revalidate=300',
    },
  });
};
