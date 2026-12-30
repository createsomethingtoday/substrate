# Substrate Blood Landing & AI-First Docs (Webflow Cloud + Cloudflare)

Live custom domain: [https://substrate.createsomething.agency](https://substrate.createsomething.agency)
AI-first documentation: [https://substrate.createsomething.agency/docs](https://substrate.createsomething.agency/docs)
Webflow Cloud origin: [https://substrate-landing.webflow.io](https://substrate-landing.webflow.io)

## Architecture

1. **Pure Blood `0.0.26` Core + Wasm (`blood/`):**
   - `blood/core/{release,tracking,styles,page,docs_content,docs_render,tests}.blood` (`caps: []`) owns the HTML5 landing page, all 9 AI-first documentation guides (`index`, `quickstart`, `migration`, `spaces`, `workspace`, `automations`, `connectors`, `cli`, `architecture`), `/llms.txt`, `/llms-full.txt`, ranked docs search, read-only JSON-RPC 2.0 MCP server (`/mcp`), Geist + OpenMono CSS design system, Build 137 (`0.1.137`) notarization & SHA-256 manifest, GitHub Star/Fork links, and first-party telemetry schema validator.
   - `blood/wasm/lib.blood` compiles to zero-import `wasm32-unknown-unknown` (`cdylib`, 16 exports) via `npm run blood:build`.
2. **Webflow Cloud Astro Edge App (`src/`, `public/`, `webflow.json`):**
   - App ID `0add7ad3-fc49-48f3-ac65-749f1d094828`, environment `main` (`6d1ad5c3-3363-4dfa-a6fe-2e13bb69abb6`).
   - Hosts self-hosted `Geist` / `OpenMono` fonts, authentic macOS Metal captures (`public/screens/`), Canon fleet portraits (`public/brand/`), and Blood-compiled landing, docs, `/llms.txt`, `/llms-full.txt`, `/mcp`, and API routes.
3. **Cloudflare Custom Domain Worker (`cloudflare-domain/`):**
   - Worker `substrate-landing-domain` bound directly to `substrate.createsomething.agency` (`custom_domain: true`).
   - Executes `substrate-landing.wasm` live per request (`GET /`, `GET /docs/*`, `GET /llms.txt`, `GET /llms-full.txt`, `GET /api/docs`, `GET /api/docs/search`, `POST /mcp`, `GET /api/release`, `POST /api/track`, `GET /api/stats`), persists first-party aggregate counters in Cloudflare KV (`bcb39a6258fe49b79da9dc9b09440934`), streams the Apple-notarized Build 137 archive (`Substrate-Blood-137.zip`, `143,200,341 bytes`) directly from R2 (`create-something-assets/substrate/Substrate-Blood-137.zip`), and proxies cached static assets from Webflow Cloud.

## Commands

```bash
# Check, test, lint, and compile Blood 0.0.26 -> Wasm + compiled artifacts
npm run blood:build

# Build Astro for Webflow Cloud
npm run build

# Verify all AI-first docs, Markdown negotiation, MCP, and responsive layout
node scripts/verify-docs.mjs

# Run deterministic headless Chrome Cook stills + API/DOM verification
npm run stills -- --round=c13

# Redeploy Webflow Cloud
npx --yes @webflow/webflow-cli@2.18.0 apps deploy --no-input --json --environment main --mount /

# Redeploy Cloudflare custom domain Worker
cd cloudflare-domain && infisical run --env=prod -- sh -c 'CLOUDFLARE_API_TOKEN=$CLOUDFLARE_WORKERS_API_TOKEN wrangler deploy --config wrangler.jsonc'
```
