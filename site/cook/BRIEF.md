# Cook Brief: Substrate Blood Landing Page (Webflow Cloud)

Started: 2026-12-29 20:10 CST
Project directory: `apps/substrate-landing-webflow`
Canonical target domain: `https://substrate.createsomething.agency`
Hosting target: Webflow Cloud (Astro + `@astrojs/cloudflare` edge worker running native Blood Wasm)

## User Request

> "Let's make a written in Blood landing page for Substrate downloads: include tracking: deploy on Webflow Cloud: and use a domain from Cloudflare (substrate.createsomething.agency): include github repo links for stars/forks: $cook
> Complete a 50 loop agent swarm cycle"

## Architecture Requirements

1. **Written in Blood (`toolchain: "0.0.26"`, `caps: []` -> `wasm32-unknown-unknown`):**
   - Core Blood package (`blood/core`) owns the complete landing page HTML generator, CSS design system, Build 130 release manifest, GitHub repository star/fork metadata renderer, and first-party telemetry event validator/aggregator.
   - Wasm package (`blood/wasm`) exports pure `cdylib` FFI symbols (`substrate_render_page`, `substrate_validate_event`, `substrate_release_json`, `substrate_build_stats`) with zero external Wasm imports.
   - Astro + `@astrojs/cloudflare` edge runtime acts solely as the thin Webflow Cloud HTTP transport host loading `substrate-landing.wasm` directly.
2. **Download & Verification:**
   - Primary CTA for **Substrate Blood 130 (`0.1.130`)**, Apple Silicon macOS notarized & stapled build (`138 MB`, Apple submission `09554f6b-e8b1-4613-8a32-b418c3231345`, 1,555 passing native Blood tests).
   - Full SHA-256 checksum (`1f5377a765c01582247afb7483828f0da99071cb6c94c3d391a45476239d2667`) with one-click copy and terminal verification command.
   - Server-side `/api/download` endpoint that logs the download event via Blood Wasm and serves provenance headers (`X-Rendered-By: Blood-Wasm-0.0.26`).
3. **First-Party Tracking:**
   - Non-blocking first-party telemetry endpoint (`POST /api/track`) validated strictly by Blood Wasm (`substrate_validate_event`).
   - Tracks `page_view`, `download_click`, `checksum_copy`, `github_star_click`, `github_fork_click`, `screen_select`, and `release_notes_toggle` without third-party scripts or cookies.
   - Public `/api/stats` endpoint returning Blood-formatted aggregate totals and transparent privacy disclosure on the page.
4. **GitHub Repo Links for Stars & Forks:**
   - Explicit Star and Fork action links with live edge-cached counts (and verified snapshot fallbacks) for:
     - `createsomethingtoday/create-something-monorepo` (CREATE SOMETHING monorepo, Blood workspaces, release & update tooling)
     - `anomalyco/blood` (Blood programming language powering Substrate desktop and this landing page)
5. **Webflow Cloud + Cloudflare Domain (`substrate.createsomething.agency`):**
   - Configured with `webflow.json` and Astro Cloudflare adapter.
   - Ready for Webflow Cloud deployment and Cloudflare DNS/routing to `substrate.createsomething.agency`.

## Visual Direction & References

- **Product-authentic restraint:** Matches the installed Build 130 Substrate Blood macOS desktop app (`cook/refs/R01`–`R03`) and CREATE SOMETHING editorial clarity (`apps/draw-landing-webflow`).
- **Palette:** Crisp white (`#ffffff`) and cool porcelain (`#f6f7f9`) surfaces, deep ink (`#111317`), muted slate (`#525866`), hairline borders (`#e4e7ec`), obsidian terminal showcase surfaces (`#0f1217`), and disciplined cobalt (`#2563eb`) solely for active states and focus rings.
- **Typography:** Self-hosted `Geist` (Regular 400, Medium 500, SemiBold 600) for all UI, headings, body, and metadata (tabular numerals); self-hosted `OpenMono` strictly for code, SHA-256 digests, terminal commands, and build flags.
- **Real Product Screens:** Six authentic Build 130 Metal desktop captures in `public/screens/` (Docked Agent Shell, Rich Markdown & Code, Approval Gate, Command Palette, Personal 24-bit Obsidian Terminal, Compact Layout), plus real needle-felted Canon fleet avatars.

## Hard Rules (Cook Slop Ban List)

Zero violations permitted (enforced by automated Blood unit tests on the rendered HTML/CSS):
- NO em dashes (`—`) anywhere in visible text or copy.
- NO eyebrow labels above headlines.
- NO monospace uppercase text.
- NO random serif fonts.
- NO purple gradients or purple accents.
- NO beige surfaces.
- NO `01 / 02 / 03` section counters.
- NO glowing orbs, shockwave rings, decorative particles, or long thin decorative lines.
- NO fake SVG stand-ins for product UI; use real Build 130 captures.

## Bar & 50-Cycle Swarm Cadence

- **Total polish loop:** 50 cycles (`C01`–`C50`) organized as 10 Chapters × 5 focused cycles.
- **Target bar:** Independent zero-context critic median **>= 9.4 / 10.0** across all 5 dimensions (Composition, Typography, Color & Contrast, Visual Clarity & Density, Responsive & Product Craft) across all shots (`S01`–`S05`), with zero horizontal overflow, zero console errors, 100% passing `blood check`, `blood test`, `blood lint`, and Wasm validation.
- **Calibration offset:** None initially (strict zero-context fresh subagent critics; self-scores logged only, never decisive).
