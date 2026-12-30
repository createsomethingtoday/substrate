// Live Blood 0.0.26 Wasm execution on Cloudflare Workers (`substrate.createsomething.agency`)
// backed by Webflow Cloud static assets, Cloudflare KV durable tracking, and Cloudflare R2 downloads.
// @ts-expect-error Cloudflare Workers bundles `.wasm` as WebAssembly.Module.
import wasmModule from '../src/wasm/substrate-landing.wasm';

interface Env {
  ASSETS_BUCKET: R2Bucket;
  TRACKING_KV: KVNamespace;
  WEBFLOW_ORIGIN: string;
  RELEASE_OBJECT_KEY: string;
  RELEASE_SHA256: string;
  RELEASE_BUILD: string;
}

interface BloodExports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?: () => void;
  blood_alloc(size: number, align: number): number;
  blood_free(ptr: number, size: number): void;
  substrate_render_page(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_validate_event(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_release_json(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_build_stats(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_render_docs_page(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_render_doc_md(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_render_llms_txt(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_render_llms_full_txt(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_docs_index_json(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_search_docs(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
  substrate_mcp_rpc(inPtr: number, inLen: number, outPtr: number, outLen: number): number;
}

type BloodFn =
  | 'substrate_render_page'
  | 'substrate_validate_event'
  | 'substrate_release_json'
  | 'substrate_build_stats'
  | 'substrate_render_docs_page'
  | 'substrate_render_doc_md'
  | 'substrate_render_llms_txt'
  | 'substrate_render_llms_full_txt'
  | 'substrate_docs_index_json'
  | 'substrate_search_docs'
  | 'substrate_mcp_rpc';

const CANONICAL = 'https://substrate.createsomething.agency';
const enc = new TextEncoder();
const dec = new TextDecoder();
let cachedBlood: BloodExports | null = null;

function getBlood(): BloodExports {
  if (cachedBlood) return cachedBlood;
  const inst = new WebAssembly.Instance(wasmModule as WebAssembly.Module, {});
  const ex = inst.exports as unknown as BloodExports;
  ex.__wasm_call_ctors?.();
  cachedBlood = ex;
  return ex;
}

function callBlood(fn: BloodFn, input: string): string {
  const ex = getBlood();
  const inBytes = enc.encode(input);
  const inPtr = ex.blood_alloc(Math.max(1, inBytes.length), 16) >>> 0;
  if (inBytes.length > 0) {
    new Uint8Array(ex.memory.buffer, inPtr, inBytes.length).set(inBytes);
  }
  let outCap = 262144;
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const outPtr = ex.blood_alloc(outCap, 16) >>> 0;
      try {
        const written = ex[fn](inPtr, inBytes.length, outPtr, outCap);
        if (written < 0) {
          outCap = Math.max(outCap * 2, -written + 64);
          continue;
        }
        return dec.decode(new Uint8Array(ex.memory.buffer, outPtr, written).slice());
      } finally {
        ex.blood_free(outPtr, outCap);
      }
    }
    throw new Error(`Blood Wasm call ${fn} exceeded buffer growth`);
  } finally {
    ex.blood_free(inPtr, Math.max(1, inBytes.length));
  }
}

const KV_KEY = 'substrate:landing:counters:v1';

interface Counters {
  pageViews: number;
  downloads: number;
  checksumCopies: number;
  githubStarClicks: number;
  githubForkClicks: number;
  screenSwitches: number;
}

const EMPTY_COUNTERS: Counters = {
  pageViews: 0,
  downloads: 0,
  checksumCopies: 0,
  githubStarClicks: 0,
  githubForkClicks: 0,
  screenSwitches: 0,
};

async function readDurableCounters(env: Env): Promise<Counters> {
  try {
    const raw = await env.TRACKING_KV.get(KV_KEY);
    if (!raw) return { ...EMPTY_COUNTERS };
    return { ...EMPTY_COUNTERS, ...(JSON.parse(raw) as Partial<Counters>) };
  } catch {
    return { ...EMPTY_COUNTERS };
  }
}

async function incrementDurableCounter(env: Env, eventName: string): Promise<Counters> {
  const c = await readDurableCounters(env);
  switch (eventName) {
    case 'page_view':
    case 'doc_view':
      c.pageViews += 1;
      break;
    case 'download_click':
      c.downloads += 1;
      break;
    case 'checksum_copy':
    case 'doc_copy_md':
    case 'mcp_copy':
      c.checksumCopies += 1;
      break;
    case 'github_star_click':
      c.githubStarClicks += 1;
      break;
    case 'github_fork_click':
      c.githubForkClicks += 1;
      break;
    case 'screen_select':
    case 'doc_search':
    case 'mcp_call':
      c.screenSwitches += 1;
      break;
    default:
      break;
  }
  await env.TRACKING_KV.put(KV_KEY, JSON.stringify(c));
  return c;
}

let cachedGh: { monorepoStars: number; monorepoForks: number; bloodStars: number; bloodForks: number; exp: number } | null = null;

async function fetchGitHubCounts() {
  const now = Date.now();
  if (cachedGh && cachedGh.exp > now) return cachedGh;
  const fallback = { monorepoStars: 2, monorepoForks: 1, bloodStars: 23628, bloodForks: 1071 };
  try {
    const [mRes, bRes] = await Promise.all([
      fetch('https://api.github.com/repos/createsomethingtoday/substrate', {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'substrate-blood-wasm/0.1.146' },
      }),
      fetch('https://api.github.com/repos/anomalyco/blood', {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'substrate-blood-wasm/0.1.146' },
      }),
    ]);
    const m = mRes.ok ? ((await mRes.json()) as { stargazers_count?: number; forks_count?: number }) : {};
    const b = bRes.ok ? ((await bRes.json()) as { stargazers_count?: number; forks_count?: number }) : {};
    cachedGh = {
      monorepoStars: typeof m.stargazers_count === 'number' ? m.stargazers_count : fallback.monorepoStars,
      monorepoForks: typeof m.forks_count === 'number' ? m.forks_count : fallback.monorepoForks,
      bloodStars: typeof b.stargazers_count === 'number' ? b.stargazers_count : fallback.bloodStars,
      bloodForks: typeof b.forks_count === 'number' ? b.forks_count : fallback.bloodForks,
      exp: now + 15 * 60 * 1000,
    };
    return cachedGh;
  } catch {
    return { ...fallback, exp: now + 60 * 1000 };
  }
}

const MCP_CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, mcp-session-id',
};

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const originBase = env.WEBFLOW_ORIGIN.replace(/\/$/, '');

    // 1. Landing page rendered LIVE at the Cloudflare edge by compiled Blood 0.0.26 Wasm
    if (url.pathname === '/' && (request.method === 'GET' || request.method === 'HEAD')) {
      const [gh, counters] = await Promise.all([fetchGitHubCounts(), readDurableCounters(env)]);
      const activeScreen = url.searchParams.get('screen') ?? 'dark-chat-diff';
      const html = callBlood(
        'substrate_render_page',
        JSON.stringify({
          canonicalUrl: CANONICAL,
          downloadUrl: '/api/download',
          monorepoStars: gh.monorepoStars,
          monorepoForks: gh.monorepoForks,
          bloodStars: gh.bloodStars,
          bloodForks: gh.bloodForks,
          trackedViews: counters.pageViews,
          trackedDownloads: counters.downloads,
          activeScreen,
        }),
      );
      return new Response(request.method === 'HEAD' ? null : html, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=60, stale-while-revalidate=300',
          'x-rendered-by': 'Blood-0.0.26-Wasm',
          'x-substrate-build': env.RELEASE_BUILD,
          'x-webflow-origin': 'substrate-landing.webflow.io',
        },
      });
    }

    // 2. AI-First llmstxt.org endpoints rendered LIVE by Blood 0.0.26 Wasm
    if (url.pathname === '/llms.txt' && (request.method === 'GET' || request.method === 'HEAD')) {
      const body = callBlood('substrate_render_llms_txt', CANONICAL);
      return new Response(request.method === 'HEAD' ? null : body, {
        status: 200,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=300',
          'x-rendered-by': 'Blood-0.0.26-Wasm',
        },
      });
    }

    if (url.pathname === '/llms-full.txt' && (request.method === 'GET' || request.method === 'HEAD')) {
      const body = callBlood('substrate_render_llms_full_txt', CANONICAL);
      return new Response(request.method === 'HEAD' ? null : body, {
        status: 200,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=300',
          'x-rendered-by': 'Blood-0.0.26-Wasm',
        },
      });
    }

    // 3. AI-First Documentation pages (/docs, /docs/<slug>, /docs/<slug>.md, Accept: text/markdown)
    if (
      (url.pathname === '/docs' || url.pathname === '/docs/' || url.pathname.startsWith('/docs/')) &&
      (request.method === 'GET' || request.method === 'HEAD')
    ) {
      const trimmed = url.pathname.replace(/^\/docs\/?/, '').replace(/\/$/, '');
      const isMdPath = trimmed.endsWith('.md');
      const slug = (isMdPath ? trimmed.slice(0, -3) : trimmed) || 'index';
      const accept = request.headers.get('accept') || '';
      const wantMd =
        isMdPath ||
        url.searchParams.get('format') === 'md' ||
        (accept.includes('text/markdown') && !accept.includes('text/html'));

      if (wantMd) {
        const mdEnv = JSON.parse(callBlood('substrate_render_doc_md', slug)) as
          | { ok: true; markdown: string }
          | { ok: false; error: string };
        if (!mdEnv.ok) {
          return new Response('Documentation page not found.\n', { status: 404 });
        }
        return new Response(request.method === 'HEAD' ? null : mdEnv.markdown, {
          status: 200,
          headers: {
            'content-type': 'text/markdown; charset=utf-8',
            'cache-control': 'public, max-age=300',
            'x-rendered-by': 'Blood-0.0.26-Wasm',
          },
        });
      }

      // Check slug exists via markdown lookup before rendering HTML
      const existsCheck = JSON.parse(callBlood('substrate_render_doc_md', slug)) as { ok: boolean };
      if (!existsCheck.ok) {
        return new Response('Documentation page not found.', { status: 404 });
      }
      const html = callBlood('substrate_render_docs_page', JSON.stringify({ slug, baseUrl: CANONICAL }));
      return new Response(request.method === 'HEAD' ? null : html, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=300',
          link: `</docs/${slug}.md>; rel="alternate"; type="text/markdown"`,
          vary: 'Accept',
          'x-rendered-by': 'Blood-0.0.26-Wasm',
        },
      });
    }

    // 4. Docs JSON catalog & ranked Blood Wasm search
    if (url.pathname === '/api/docs' && request.method === 'GET') {
      const json = callBlood('substrate_docs_index_json', CANONICAL);
      return new Response(json, {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=300',
          'x-rendered-by': 'Blood-0.0.26-Wasm',
        },
      });
    }

    if (url.pathname === '/api/docs/search' && request.method === 'GET') {
      const q = url.searchParams.get('q') || '';
      const limit = Number(url.searchParams.get('limit') || '6');
      const json = callBlood(
        'substrate_search_docs',
        JSON.stringify({ query: q, baseUrl: CANONICAL, limit: Number.isFinite(limit) ? limit : 6 }),
      );
      return new Response(json, {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=60',
          'x-rendered-by': 'Blood-0.0.26-Wasm',
        },
      });
    }

    // 5. Read-only JSON-RPC 2.0 MCP Server executed LIVE in Blood 0.0.26 Wasm
    if (url.pathname === '/mcp') {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: MCP_CORS });
      }
      if (request.method === 'GET') {
        const index = JSON.parse(callBlood('substrate_docs_index_json', CANONICAL)) as {
          docs: Array<{ resourceUri: string }>;
        };
        return new Response(
          JSON.stringify(
            {
              name: 'substrate-docs-blood-wasm',
              protocolVersion: '2025-06-18',
              transport: 'streamable-http',
              endpoint: `${CANONICAL}/mcp`,
              readOnly: true,
              renderedBy: 'Blood-0.0.26-Wasm',
              tools: ['search_docs', 'read_doc', 'get_release_manifest', 'check_pulse'],
              resources: index.docs.map((d) => d.resourceUri),
            },
            null,
            2,
          ),
          {
            status: 200,
            headers: {
              ...MCP_CORS,
              'content-type': 'application/json; charset=utf-8',
              'x-rendered-by': 'Blood-0.0.26-Wasm',
            },
          },
        );
      }
      if (request.method === 'POST') {
        const raw = await request.text();
        if (raw.length > 32768) {
          return new Response(
            JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Payload too large' } }),
            { status: 413, headers: { ...MCP_CORS, 'content-type': 'application/json; charset=utf-8' } },
          );
        }
        const rpcResp = callBlood('substrate_mcp_rpc', raw);
        ctx.waitUntil(incrementDurableCounter(env, 'mcp_call'));
        return new Response(rpcResp, {
          status: 200,
          headers: {
            ...MCP_CORS,
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'x-rendered-by': 'Blood-0.0.26-Wasm',
          },
        });
      }
    }

    // 6. Machine-readable release manifest rendered LIVE by Blood 0.0.26 Wasm
    if (url.pathname === '/api/release' && request.method === 'GET') {
      const envJson = JSON.parse(callBlood('substrate_release_json', '{}')) as { ok: boolean; result: unknown };
      return new Response(JSON.stringify(envJson.result, null, 2), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=300',
          'x-rendered-by': 'Blood-0.0.26-Wasm',
        },
      });
    }

    // 7. First-party tracking validated LIVE by Blood 0.0.26 Wasm + persisted durably in Cloudflare KV
    if (url.pathname === '/api/track' && request.method === 'POST') {
      const bodyText = await request.text();
      if (bodyText.length > 4096) {
        return new Response(JSON.stringify({ ok: false, code: 'PAYLOAD_TOO_LARGE' }), {
          status: 413,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        });
      }
      const validated = JSON.parse(callBlood('substrate_validate_event', bodyText || '{}')) as
        | { ok: true; result: { event: string } }
        | { ok: false; code: string; field: string; error: string };
      if (!validated.ok) {
        return new Response(JSON.stringify(validated), {
          status: 400,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'x-validated-by': 'Blood-0.0.26-Wasm',
          },
        });
      }
      const counters = await incrementDurableCounter(env, validated.result.event);
      const statsEnv = JSON.parse(
        callBlood('substrate_build_stats', JSON.stringify({ ...counters, storageMode: 'cloudflare-kv' })),
      ) as { ok: boolean; result: unknown };
      return new Response(
        JSON.stringify({ ok: true, event: validated.result, stats: statsEnv.result }),
        {
          status: 202,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'x-validated-by': 'Blood-0.0.26-Wasm',
          },
        },
      );
    }

    // 8. Durable stats JSON formatted LIVE by Blood 0.0.26 Wasm
    if (url.pathname === '/api/stats' && request.method === 'GET') {
      const counters = await readDurableCounters(env);
      const statsEnv = JSON.parse(
        callBlood('substrate_build_stats', JSON.stringify({ ...counters, storageMode: 'cloudflare-kv' })),
      ) as { ok: boolean; result: unknown };
      return new Response(JSON.stringify(statsEnv.result, null, 2), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'x-rendered-by': 'Blood-0.0.26-Wasm',
        },
      });
    }

    // 9. Verified Apple-notarized Build 146 ZIP download streamed directly from Cloudflare R2 with Blood-validated tracking
    if (url.pathname === '/api/download' && (request.method === 'GET' || request.method === 'HEAD')) {
      const obj = await env.ASSETS_BUCKET.get(env.RELEASE_OBJECT_KEY);
      if (!obj) {
        return new Response('Release archive not found in storage.', { status: 404 });
      }
      if (request.method === 'GET') {
        const ref = request.headers.get('referer') || '';
        let refHost = '';
        try {
          refHost = ref ? new URL(ref).hostname : '';
        } catch {
          refHost = '';
        }
        const check = JSON.parse(
          callBlood(
            'substrate_validate_event',
            JSON.stringify({
              event: 'download_click',
              target: 'r2-direct-download',
              path: '/api/download',
              referrerHost: refHost,
              arch: 'macos-arm64',
              build: Number(env.RELEASE_BUILD) || 146,
            }),
          ),
        ) as { ok: boolean };
        if (check.ok) {
          ctx.waitUntil(incrementDurableCounter(env, 'download_click'));
        }
      }
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set('content-type', 'application/zip');
      headers.set('content-disposition', 'attachment; filename="Substrate-Blood-146.zip"');
      headers.set('content-length', String(obj.size));
      headers.set('etag', obj.httpEtag);
      headers.set('cache-control', 'public, max-age=3600');
      headers.set('x-substrate-build', env.RELEASE_BUILD);
      headers.set('x-substrate-sha256', env.RELEASE_SHA256);
      headers.set('x-rendered-by', 'Blood-0.0.26-Wasm');
      return new Response(request.method === 'HEAD' ? null : obj.body, {
        status: 200,
        headers,
      });
    }

    // 10. Static assets (/screens/*, /fonts/*, /brand/*, /bw/*) and /api/github served cleanly from Webflow Cloud origin
    const targetUrl = `${originBase}${url.pathname}${url.search}`;
    const isStaticAsset =
      url.pathname.startsWith('/screens/') ||
      url.pathname.startsWith('/fonts/') ||
      url.pathname.startsWith('/brand/') ||
      url.pathname.startsWith('/bw/');
    const proxyReq = new Request(targetUrl, {
      method: request.method,
      headers: request.headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
      redirect: 'manual',
    });
    const res = await fetch(
      proxyReq,
      isStaticAsset
        ? ({ cf: { cacheEverything: true, cacheTtl: 86400 } } as RequestInit)
        : undefined,
    );
    const outHeaders = new Headers(res.headers);
    outHeaders.delete('set-cookie');
    if (isStaticAsset && res.ok) {
      outHeaders.set('cache-control', 'public, max-age=86400, stale-while-revalidate=604800');
      if (url.pathname.endsWith('.wasm')) {
        outHeaders.set('content-type', 'application/wasm');
      } else if (url.pathname.endsWith('.js')) {
        outHeaders.set('content-type', 'application/javascript; charset=utf-8');
      }
    }
    outHeaders.set('x-webflow-origin', 'substrate-landing.webflow.io');
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: outHeaders,
    });
  },
};
