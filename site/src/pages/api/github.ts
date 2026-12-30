import type { APIRoute } from 'astro';
import { getGitHubCounts } from '../../lib/github';

export const GET: APIRoute = async () => {
  const counts = await getGitHubCounts();
  return new Response(JSON.stringify(counts, null, 2), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
};
