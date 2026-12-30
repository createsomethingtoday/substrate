import {
  buildStatsInBlood,
  validateTrackEventInBlood,
  type TelemetryCountersInput,
  type ValidatedTrackEvent,
} from './blood-wasm';

interface KvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface EnvLike {
  SUBSTRATE_TRACKING_KV?: KvLike;
  SUBSTRATE_DOWNLOAD_URL?: string;
  CANONICAL_URL?: string;
}

const memoryCounters = {
  pageViews: 0,
  downloads: 0,
  checksumCopies: 0,
  githubStarClicks: 0,
  githubForkClicks: 0,
  screenSwitches: 0,
};

const KV_COUNTERS_KEY = 'substrate:landing:counters:v1';

export function resolveRuntimeEnv(locals: unknown): EnvLike {
  try {
    const runtime = (locals as { runtime?: { env?: EnvLike } } | undefined)?.runtime;
    return runtime?.env ?? {};
  } catch {
    return {};
  }
}

export async function readCounters(env: EnvLike): Promise<TelemetryCountersInput> {
  if (env.SUBSTRATE_TRACKING_KV) {
    try {
      const raw = await env.SUBSTRATE_TRACKING_KV.get(KV_COUNTERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof memoryCounters>;
        return {
          pageViews: parsed.pageViews ?? 0,
          downloads: parsed.downloads ?? 0,
          checksumCopies: parsed.checksumCopies ?? 0,
          githubStarClicks: parsed.githubStarClicks ?? 0,
          githubForkClicks: parsed.githubForkClicks ?? 0,
          screenSwitches: parsed.screenSwitches ?? 0,
          storageMode: 'cloudflare-kv',
        };
      }
      return { ...memoryCounters, storageMode: 'cloudflare-kv' };
    } catch {
      // Fall back cleanly to isolate-local counters if KV read fails.
    }
  }
  return { ...memoryCounters, storageMode: 'edge-isolate' };
}

function applyIncrement(
  counters: TelemetryCountersInput,
  eventName: string,
): TelemetryCountersInput {
  const next = { ...counters };
  switch (eventName) {
    case 'page_view':
      next.pageViews += 1;
      break;
    case 'download_click':
      next.downloads += 1;
      break;
    case 'checksum_copy':
      next.checksumCopies += 1;
      break;
    case 'github_star_click':
      next.githubStarClicks += 1;
      break;
    case 'github_fork_click':
      next.githubForkClicks += 1;
      break;
    case 'screen_select':
      next.screenSwitches += 1;
      break;
    default:
      break;
  }
  return next;
}

export async function recordValidatedEvent(
  env: EnvLike,
  rawJson: string,
): Promise<
  | { ok: true; event: ValidatedTrackEvent; stats: Record<string, unknown> }
  | { ok: false; code: string; field: string; error: string }
> {
  const validated = validateTrackEventInBlood(rawJson);
  if (!validated.ok) {
    return validated;
  }
  const current = await readCounters(env);
  const updated = applyIncrement(current, validated.result.event);

  memoryCounters.pageViews = updated.pageViews;
  memoryCounters.downloads = updated.downloads;
  memoryCounters.checksumCopies = updated.checksumCopies;
  memoryCounters.githubStarClicks = updated.githubStarClicks;
  memoryCounters.githubForkClicks = updated.githubForkClicks;
  memoryCounters.screenSwitches = updated.screenSwitches;

  if (env.SUBSTRATE_TRACKING_KV) {
    try {
      await env.SUBSTRATE_TRACKING_KV.put(
        KV_COUNTERS_KEY,
        JSON.stringify({
          pageViews: updated.pageViews,
          downloads: updated.downloads,
          checksumCopies: updated.checksumCopies,
          githubStarClicks: updated.githubStarClicks,
          githubForkClicks: updated.githubForkClicks,
          screenSwitches: updated.screenSwitches,
        }),
      );
    } catch {
      // Structured log below still captures the event for edge observability.
    }
  }

  console.info(
    JSON.stringify({
      type: 'substrate_track_event',
      ts: new Date().toISOString(),
      ...validated.result,
    }),
  );

  const statsEnvelope = buildStatsInBlood(updated);
  return {
    ok: true,
    event: validated.result,
    stats: statsEnvelope.ok ? statsEnvelope.result : {},
  };
}

export async function getFormattedStats(env: EnvLike): Promise<Record<string, unknown>> {
  const counters = await readCounters(env);
  const res = buildStatsInBlood(counters);
  if (!res.ok) {
    throw new Error(res.error);
  }
  return res.result;
}
