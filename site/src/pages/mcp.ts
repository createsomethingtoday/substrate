import type { APIRoute } from 'astro';
import {
  getDocMdFromBlood,
  getDocsIndexFromBlood,
  getReleaseManifestFromBlood,
  searchDocsFromBlood,
} from '../lib/blood-wasm';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, mcp-session-id',
};

export const OPTIONS: APIRoute = async () => new Response(null, { status: 204, headers: CORS });

export const GET: APIRoute = async () =>
  new Response(
    JSON.stringify(
      {
        name: 'substrate-docs-blood-wasm',
        protocolVersion: '2025-06-18',
        transport: 'streamable-http',
        endpoint: 'https://substrate.createsomething.agency/mcp',
        readOnly: true,
        tools: ['search_docs', 'read_doc', 'get_release_manifest', 'check_pulse'],
        resources: getDocsIndexFromBlood().docs.map((d) => d.resourceUri),
      },
      null,
      2,
    ),
    {
      status: 200,
      headers: {
        ...CORS,
        'content-type': 'application/json; charset=utf-8',
        'x-rendered-by': 'Blood-0.0.26-Wasm',
      },
    },
  );

export const POST: APIRoute = async ({ request }) => {
  let req: { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
  try {
    req = (await request.json()) as typeof req;
  } catch {
    return new Response(
      JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }),
      { status: 400, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' } },
    );
  }
  const id = req.id ?? null;
  const method = req.method || '';
  const ok = (result: unknown) =>
    new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), {
      status: 200,
      headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'x-rendered-by': 'Blood-0.0.26-Wasm' },
    });

  if (method === 'initialize') {
    return ok({
      protocolVersion: '2025-06-18',
      capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
      serverInfo: { name: 'substrate-docs-blood-wasm', version: '0.1.138' },
    });
  }
  if (method === 'notifications/initialized' || method === 'ping') {
    return ok({});
  }
  if (method === 'tools/list') {
    return ok({
      tools: [
        {
          name: 'search_docs',
          description: 'Search Substrate Blood Build 138 documentation: Quickstart, Orca.dev and OpenBot migration CLI, live Business Spaces, Workspace search, @ mentions, Settings, Automations, Connectors, CLI reference, and Blood Architecture.',
          inputSchema: {
            type: 'object',
            properties: { query: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 20 } },
            required: ['query'],
          },
        },
        {
          name: 'read_doc',
          description: 'Read complete clean Markdown for a Substrate documentation page by slug.',
          inputSchema: {
            type: 'object',
            properties: {
              slug: {
                type: 'string',
                enum: ['index', 'quickstart', 'migration', 'spaces', 'workspace', 'automations', 'connectors', 'cli', 'architecture'],
              },
            },
            required: ['slug'],
          },
        },
        {
          name: 'get_release_manifest',
          description: 'Return verified Substrate Blood Build 138 release metadata, SHA-256 checksum, and Apple notarization ID.',
          inputSchema: { type: 'object', properties: {} },
        },
        {
          name: 'check_pulse',
          description: 'Easter egg vital-signs check executed live inside Blood 0.0.26 WebAssembly (caps: []).',
          inputSchema: { type: 'object', properties: {} },
        },
      ],
    });
  }
  if (method === 'resources/list') {
    return ok({
      resources: getDocsIndexFromBlood().docs.map((d) => ({
        uri: d.resourceUri,
        name: d.title,
        description: d.summary,
        mimeType: 'text/markdown',
      })),
    });
  }
  if (method === 'resources/read') {
    const uri = String(req.params?.uri || '');
    const slug = uri.replace('substrate://docs/', '').replace(/\.md$/, '');
    const md = getDocMdFromBlood(slug);
    if (!md) {
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32002, message: 'Resource not found' } }),
        { status: 200, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' } },
      );
    }
    return ok({ contents: [{ uri: `substrate://docs/${slug}.md`, mimeType: 'text/markdown', text: md }] });
  }
  if (method === 'tools/call') {
    const name = String(req.params?.name || '');
    const args = (req.params?.arguments || {}) as Record<string, unknown>;
    if (name === 'get_release_manifest') {
      const m = getReleaseManifestFromBlood();
      return ok({ content: [{ type: 'text', text: JSON.stringify(m.ok ? m.result : m) }] });
    }
    if (name === 'check_pulse') {
      return ok({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              status: 'beating',
              bloodType: 'O- (Universal Donor)',
              toolchain: 'Blood 0.0.26',
              target: 'wasm32-unknown-unknown',
              caps: [],
              electronMb: 0,
              build: 138,
              nativeTests: 1572,
              easterEgg:
                'Press Shift+B on https://substrate.createsomething.agency for Blood X-Ray mode or click Listen to Pulse for pure Blood f32 PCM heartbeat synthesis.',
            }),
          },
        ],
      });
    }
    if (name === 'search_docs') {
      const res = searchDocsFromBlood(String(args.query || ''), Number(args.limit || 6));
      return ok({ content: [{ type: 'text', text: JSON.stringify(res) }] });
    }
    if (name === 'read_doc') {
      const md = getDocMdFromBlood(String(args.slug || 'index'));
      if (!md) {
        return ok({ content: [{ type: 'text', text: 'Documentation page not found.' }], isError: true });
      }
      return ok({ content: [{ type: 'text', text: md }] });
    }
  }
  return new Response(
    JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }),
    { status: 200, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' } },
  );
};
