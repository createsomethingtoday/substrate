export interface RepoCounts {
  slug: string;
  stars: number;
  forks: number;
  url: string;
  forkUrl: string;
  source: 'github-live' | 'verified-snapshot';
}

export interface GitHubCountsSnapshot {
  monorepo: RepoCounts;
  blood: RepoCounts;
  fetchedAt: string;
}

const SNAPSHOT_DEFAULTS: GitHubCountsSnapshot = {
  monorepo: {
    slug: 'createsomethingtoday/substrate',
    stars: 1,
    forks: 0,
    url: 'https://github.com/createsomethingtoday/substrate',
    forkUrl: 'https://github.com/createsomethingtoday/substrate/fork',
    source: 'verified-snapshot',
  },
  blood: {
    slug: 'anomalyco/blood',
    stars: 23628,
    forks: 1071,
    url: 'https://github.com/anomalyco/blood',
    forkUrl: 'https://github.com/anomalyco/blood/fork',
    source: 'verified-snapshot',
  },
  fetchedAt: '2026-12-29T20:05:00.000Z',
};

let cached: { value: GitHubCountsSnapshot; expiresAt: number } | null = null;

async function fetchOneRepo(fallback: RepoCounts): Promise<RepoCounts> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(`https://api.github.com/repos/${fallback.slug}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'substrate-landing-blood-wasm/0.1.138',
      },
      signal: controller.signal,
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { stargazers_count?: number; forks_count?: number };
    if (typeof data.stargazers_count !== 'number' || typeof data.forks_count !== 'number') {
      return fallback;
    }
    return {
      ...fallback,
      stars: data.stargazers_count,
      forks: data.forks_count,
      source: 'github-live',
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

export async function getGitHubCounts(): Promise<GitHubCountsSnapshot> {
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }
  const [monorepo, blood] = await Promise.all([
    fetchOneRepo(SNAPSHOT_DEFAULTS.monorepo),
    fetchOneRepo(SNAPSHOT_DEFAULTS.blood),
  ]);
  const value: GitHubCountsSnapshot = {
    monorepo,
    blood,
    fetchedAt: new Date(now).toISOString(),
  };
  cached = { value, expiresAt: now + 15 * 60 * 1000 };
  return value;
}
