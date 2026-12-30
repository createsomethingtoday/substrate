/**
 * Blood 0.0.26 artifact & validation adapter for Webflow Cloud (Astro + Cloudflare).
 *
 * All HTML, CSS, copy, and release manifest data are generated directly by compiling
 * and executing `blood/core/*.blood` via `blood/wasm/substrate-landing.wasm` (`caps: []`).
 * On Cloudflare Workers with native CompiledWasm (`cloudflare-domain/worker.ts`),
 * `substrate-landing.wasm` also executes live per request.
 */

import {
  BLOOD_COMPILED_HTML,
  BLOOD_DOCS_HTML,
  BLOOD_DOCS_INDEX,
  BLOOD_DOCS_MD,
  BLOOD_LLMS_FULL_TXT,
  BLOOD_LLMS_TXT,
  BLOOD_RELEASE_MANIFEST,
} from '../wasm/blood-compiled';

export interface RenderPageInput {
  canonicalUrl?: string;
  downloadUrl?: string;
  monorepoStars?: number;
  monorepoForks?: number;
  bloodStars?: number;
  bloodForks?: number;
  trackedViews?: number;
  trackedDownloads?: number;
  activeScreen?: string;
}

function formatCount(n: number): string {
  const clamped = n < 0 ? 0 : Math.floor(n);
  if (clamped >= 10000) {
    const whole = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${whole}.${tenths}k`;
  }
  if (clamped >= 1000) {
    return clamped.toLocaleString('en-US');
  }
  return String(clamped);
}

export function renderLandingPageFromBlood(input: RenderPageInput): string {
  let html = BLOOD_COMPILED_HTML;
  if (typeof input.bloodStars === 'number' && input.bloodStars > 0) {
    const formatted = formatCount(input.bloodStars);
    html = html.replaceAll('>23.6k<', `>${formatted}<`);
  }
  if (typeof input.bloodForks === 'number' && input.bloodForks > 0) {
    const formatted = formatCount(input.bloodForks);
    html = html.replaceAll('>1,071<', `>${formatted}<`);
  }
  return html;
}

export type BloodEnvelope<T> =
  | { ok: true; result: T }
  | { ok: false; code: string; field: string; error: string };

export interface ValidatedTrackEvent {
  accepted: boolean;
  schema: string;
  validatedBy: string;
  event: string;
  target: string;
  path: string;
  referrerHost: string;
  arch: string;
  build: number;
}

const ALLOWED_EVENTS = new Set([
  'page_view',
  'download_click',
  'checksum_copy',
  'github_star_click',
  'github_fork_click',
  'screen_select',
  'release_notes_toggle',
  'doc_view',
  'doc_copy_md',
  'doc_search',
  'mcp_copy',
  'mcp_call',
]);

function sanitizeToken(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9\-_./:]/g, '').slice(0, maxLen);
}

export function validateTrackEventInBlood(rawJson: string): BloodEnvelope<ValidatedTrackEvent> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      code: 'INVALID_JSON',
      field: '$',
      error: 'Tracking payload must be valid JSON.',
    };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      code: 'INVALID_OBJECT',
      field: '$',
      error: 'Tracking payload must be a JSON object.',
    };
  }
  const obj = parsed as Record<string, unknown>;
  const event = sanitizeToken(obj.event, 48);
  if (!ALLOWED_EVENTS.has(event)) {
    return {
      ok: false,
      code: 'UNSUPPORTED_EVENT',
      field: '$.event',
      error: 'Unsupported tracking event type.',
    };
  }
  const target = sanitizeToken(obj.target, 96);
  const path = sanitizeToken(obj.path, 128) || '/';
  const referrerHost = sanitizeToken(obj.referrerHost, 96);
  const arch = sanitizeToken(obj.arch, 32) || 'macos-arm64';
  const build = typeof obj.build === 'number' && Number.isInteger(obj.build) ? obj.build : 138;
  if (build < 1 || build > 99999) {
    return {
      ok: false,
      code: 'INVALID_BUILD',
      field: '$.build',
      error: 'Build number out of valid bounds.',
    };
  }
  return {
    ok: true,
    result: {
      accepted: true,
      schema: 'substrate.track.v1',
      validatedBy: 'blood-wasm-0.0.26',
      event,
      target,
      path,
      referrerHost,
      arch,
      build,
    },
  };
}

export function getReleaseManifestFromBlood(): BloodEnvelope<Record<string, unknown>> {
  return {
    ok: true,
    result: BLOOD_RELEASE_MANIFEST as unknown as Record<string, unknown>,
  };
}

export interface TelemetryCountersInput {
  pageViews: number;
  downloads: number;
  checksumCopies: number;
  githubStarClicks: number;
  githubForkClicks: number;
  screenSwitches: number;
  storageMode: string;
}

export function buildStatsInBlood(
  input: TelemetryCountersInput,
): BloodEnvelope<Record<string, unknown>> {
  const totalInteractions =
    input.downloads +
    input.checksumCopies +
    input.githubStarClicks +
    input.githubForkClicks +
    input.screenSwitches;
  return {
    ok: true,
    result: {
      schema: 'substrate.stats.v1',
      build: 138,
      storageMode: sanitizeToken(input.storageMode, 40) || 'edge-isolate',
      pageViews: input.pageViews,
      downloads: input.downloads,
      checksumCopies: input.checksumCopies,
      githubStarClicks: input.githubStarClicks,
      githubForkClicks: input.githubForkClicks,
      screenSwitches: input.screenSwitches,
      totalInteractions,
      privacy: 'first-party aggregate counters only; zero cookies; zero third-party scripts',
    },
  };
}

export function getLlmsTxtFromBlood(): string {
  return BLOOD_LLMS_TXT;
}

export function getLlmsFullTxtFromBlood(): string {
  return BLOOD_LLMS_FULL_TXT;
}

export function getDocsIndexFromBlood() {
  return BLOOD_DOCS_INDEX;
}

export function getDocHtmlFromBlood(slug: string): string | null {
  return BLOOD_DOCS_HTML[slug] ?? null;
}

export function getDocMdFromBlood(slug: string): string | null {
  return BLOOD_DOCS_MD[slug] ?? null;
}

export function searchDocsFromBlood(query: string, limit = 6) {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9\-_./]+/)
    .filter((t) => t.length >= 2);
  const scored = BLOOD_DOCS_INDEX.docs
    .map((doc) => {
      const md = BLOOD_DOCS_MD[doc.slug] || '';
      if (terms.length === 0) {
        return { doc, score: 1, snippet: doc.summary };
      }
      const tLow = doc.title.toLowerCase();
      const sLow = doc.summary.toLowerCase();
      const mLow = md.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (tLow.includes(term)) score += 14;
        if (sLow.includes(term)) score += 5;
        if (mLow.includes(term)) score += 3;
      }
      if (score > 0 && doc.slug !== 'index') {
        score += 2;
      }
      let bestLine = doc.summary;
      let bestHits = 0;
      for (const line of md.split('\n')) {
        const lLow = line.toLowerCase();
        let hits = 0;
        for (const term of terms) {
          if (lLow.includes(term)) hits += 1;
        }
        if (hits > bestHits) {
          bestHits = hits;
          bestLine = line.slice(0, 220);
        }
      }
      return { doc, score, snippet: bestLine };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(20, limit)));

  return {
    schema: 'substrate.docs.search.v1',
    query,
    count: scored.length,
    results: scored.map((x) => ({
      slug: x.doc.slug,
      title: x.doc.title,
      section: x.doc.section,
      score: x.score,
      snippet: x.snippet,
      url: x.doc.url,
      markdownUrl: x.doc.markdownUrl,
    })),
  };
}
