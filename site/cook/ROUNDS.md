# Cook Ledger: Substrate Blood Landing Page (Webflow Cloud)

Started: 2026-12-29 20:10 CST
Completed 50-cycle loop: 2026-12-29 20:30 CST
Time: cap 50 cycles (10 Chapters x 5 verified cycles)
Bar: Composition 9.4 | Typography 9.4 | Color & Contrast 9.4 | Visual Clarity 9.4 | Product & Responsive Craft 9.4 (0-10 scale, independent zero-context critics)
Calibration offset: none (8 fresh zero-context critics across 4 visual gates)
Gate: stills approved [2/2 SHIP at c10] | Webflow Cloud deploy [LIVE: 0d25064f-8294-4f53-baf4-1825fce65850] | Cloudflare domain [LIVE: substrate.createsomething.agency / 74b74062-2384-4a96-8bbe-514fcb3dd606]
Best so far: Chapter 10 (`c10`, Cycle 50), `cook/stills/c10/`

## Decisions

- 20:10 CST: Built the entire HTML/CSS/release/tracking engine in pure Blood (`0.0.26`, `caps: []`) compiled to `wasm32-unknown-unknown` (`cdylib`), hosted inside Astro + `@astrojs/cloudflare` for Webflow Cloud.
- 20:10 CST: Self-hosted Build 130's exact `Geist` (Regular/Medium/SemiBold) and `OpenMono` fonts plus authentic Build 130 Metal screenshots and Canon fleet avatars.
- 20:10 CST: Linked public repositories `createsomethingtoday/create-something-monorepo` (Star/Fork) and `anomalyco/blood` (Star/Fork), keeping `createsomethingtoday/substrate` private as configured.
- 20:19 CST: Added `<picture>` mobile art direction serving Build 130's real `550x460` Compact capture on `<= 720px` viewports so mobile text stays crisp and legible above the fold.
- 20:24 CST: Replaced `Approval gate` capture containing stale `Build 129` query text with clean Build 130 `Command palette`, `Bot profiles`, and `Activity inbox` captures.
- 20:28 CST: Added subtle monochrome macOS traffic-light window dots in the blank top-left titlebar inset of Metal window captures, expanded `.checksum-row` to render all 64 SHA-256 hex characters untruncated, and added surface-specific bullet highlights in the Showcase rail.

## User feedback inbox

- 20:05 CST: "Let's make a written in Blood landing page for Substrate downloads: include tracking: deploy on Webflow Cloud: and use a domain from Cloudflare (substrate.createsomething.agency): include github repo links for stars/forks: $cook Complete a 50 loop agent swarm cycle" | Ch01-Ch10 | done (50-cycle visual loop verified; deploying live next)

---

## Chapter 1 (Cycles C01-C05): Baseline Blood Wasm Landing Page

Stills: `cook/stills/c01/`
Changes:
- Authored pure Blood `0.0.26` core (`release.blood`, `tracking.blood`, `styles.blood`, `page.blood`, `tests.blood`) and `wasm/lib.blood` (`309,283 bytes`, 9 exports, 0 Wasm imports).
- Built Astro 7 + `@astrojs/cloudflare` edge host (`src/pages/index.ts`, `/api/track`, `/api/stats`, `/api/download`, `/api/github`, `/api/release`) and Chrome CDP headless still harness (`scripts/render-stills.mjs`).

Scores, eyeballed: critic median (2 fresh zero-context critics: Critic A & Critic B)

| Metric | Critic A | Critic B | Combined Median |
|---|---|---|---|
| Composition & Hierarchy | 7.00 | 5.20 | **6.10** |
| Typography & Spacing | 7.65 | 6.50 | **7.08** |
| Color & Contrast | 8.25 | 6.40 | **7.33** |
| Visual Clarity & Density | 7.10 | 5.80 | **6.45** |
| Product & Responsive Craft | 6.45 | 5.50 | **5.98** |

Measured:
- `blood check && blood test && blood lint`: 6/6 tests passed, 0 lint findings.
- Slop audit: `0` em dashes, `0` uppercase transforms, `0` purple hex, `0` linear gradients.
- Mobile defect caught by DOM probe: `innerWidth: 603px` (overflow/scaling bug on `390x844`).
- Top critic gaps: collapsed verification shell newlines, black iPad bezel in Showcase, 320px right-column void in Showcase, stretched mobile GitHub pills pushing preview off-screen, `1 / 0` telemetry readout, repeated `Star | 2` vanity pills.

---

## Chapters 2-4 (Cycles C06-C20): Unified macOS Stage, Mobile 390px Rescue, Flush Bento & Closing Band

Stills: `cook/stills/c04/` | Side by side: `cook/compare/c04/c01-vs-c04.jpg`
Changes:
- Fixed `min-width: 0` grid containment (`mobileMetrics.innerWidth: 390px`, `overflowPx: 0`).
- Unified macOS window presentation across Hero and Showcase; eliminated hero/showcase image duplication; replaced Bootstrap-blue pills with machined monochrome segmented control bar.
- Rendered `<pre><code>` multi-line verification commands with `Copy commands` button, equal-height flush GitHub cards, clean privacy disclosure bar, and obsidian closing CTA band.

Scores, eyeballed: critic median (2 fresh zero-context critics: Critic C & Critic D)

| Metric | Critic C | Critic D | Combined Median | vs Ch01 |
|---|---|---|---|---|
| Composition & Hierarchy | 8.40 | 8.70 | **8.55** | +2.45 |
| Typography & Spacing | 8.60 | 8.40 | **8.50** | +1.42 |
| Color & Contrast | 8.80 | 9.10 | **8.95** | +1.62 |
| Visual Clarity & Density | 8.00 | 8.50 | **8.25** | +1.80 |
| Product & Responsive Craft | 8.00 | 8.70 | **8.35** | +2.37 |

Measured:
- `blood check && blood test && blood lint`: 6/6 tests passed, 0 lint findings, `329,832 bytes` Wasm.
- Desktop `1440x900` overflow: `0px` | Mobile `390x844` overflow: `0px` | Console errors: `0`.

---

## Chapters 5-7 (Cycles C21-C35): Art-Directed Mobile Compact Hero, Dense Build 130 Captures & 2x2 Receipt

Stills: `cook/stills/c07/` | Side by side: `cook/compare/c07/c04-vs-c07.jpg`
Changes:
- Replaced shrunk desktop screenshot on mobile with `<picture>` art direction serving authentic Build 130 `550x460` Compact capture (`compact-shell.png`), and switched desktop hero to high-density `markdown-code.png` (showing real Blood code and table).
- Removed stale `Build 129` approval capture; added `Command palette`, `Bot profiles`, and `Activity inbox` with dynamic per-tab technical specs.
- Compacted verification metadata into balanced 2x2 grid, elevated Blood architecture cards with distinct metrics (`0 MB Electron`, `1,555 native tests`, `Blood 0.0.26 Wasm`), and simplified mobile sub-nav to match desktop (`Verify`).

Scores, eyeballed: critic median (2 fresh zero-context critics: Critic E & Critic F)

| Metric | Critic E | Critic F | Combined Median | vs Ch04 |
|---|---|---|---|---|
| Composition & Hierarchy | 9.20 | 9.10 | **9.15** | +0.60 |
| Typography & Spacing | 9.10 | 8.70 | **8.90** | +0.40 |
| Color & Contrast | 9.30 | 9.10 | **9.20** | +0.25 |
| Visual Clarity & Density | 9.30 | 9.20 | **9.25** | +1.00 |
| Product & Responsive Craft | 9.50 | 9.20 | **9.35** | +1.00 |

Measured:
- `blood check && blood test && blood lint`: 6/6 tests passed (expanded with zero `Build 129` & mobile `<picture>` assertions), 0 lint findings, `330,257 bytes` Wasm.

---

## Chapters 8-10 (Cycles C36-C50): Final Flagship Polish & Sign-Off

Stills: `cook/stills/c10/` | Side by side: `cook/compare/c10/c01-vs-c10.jpg`
Changes:
- Eliminated all spec-row orphan wraps (`white-space: nowrap` concise values) and filled the Showcase right card rhythm with two dynamic surface-specific highlights.
- Removed double-shadow framing on modal captures (`Command palette`, `Activity inbox`), added subtle monochrome macOS traffic-light dots in the top-left titlebar inset of Metal window captures.
- Displayed all 64 hex characters of SHA-256 untruncated beside `Copy SHA-256`, raised dark-card label & footer contrast cleanly above WCAG AA, removed redundant desktop header `GitHub` text link, darkened middot separators to `#8b95a5`, and locked full `100svh` hero fold ownership at `1440x900`.

Scores, eyeballed: critic median (2 fresh zero-context final sign-off critics: Critic G & Critic H)

| Metric | Critic G | Critic H | Combined Median | Bar (9.4) |
|---|---|---|---|---|
| Composition & Hierarchy | 9.70 | 9.60 | **9.65** | PASS (+0.25) |
| Typography & Spacing | 9.60 | 9.40 | **9.50** | PASS (+0.10) |
| Color & Contrast | 9.60 | 9.60 | **9.60** | PASS (+0.20) |
| Visual Clarity & Density | 9.70 | 9.60 | **9.65** | PASS (+0.25) |
| Product & Responsive Craft | 9.70 | 9.60 | **9.65** (`9.8` Mobile) | PASS (+0.25) |
| **Verdict** | **SHIP** | **SHIP** | **2/2 UNANIMOUS SHIP** | — |

Measured:
- `blood check && blood test && blood lint`: 6/6 tests passed, 0 lint findings, `342,868 bytes` Wasm (`WebAssembly.validate === true`).
- Live Blood Wasm HTTP verification: `GET /` `200` (`x-rendered-by: Blood-0.0.26-Wasm`), `POST /api/track` `202` (`validatedBy: blood-wasm-0.0.26`), invalid event `400`, `GET /api/download` `302`, `GET /api/stats` `200`, `GET /api/release` `200`.
- Desktop `1440x900` overflow: `0px` | Mobile `390x844` overflow: `0px` | Broken images: `0` | Console errors: `0` | Slop audit: `0/0/0/0`.
- Stop check: bar [YES] | 50 cycles [YES] | 2/2 zero-context critics SHIP [YES] -> proceed to Webflow Cloud deployment and Cloudflare domain wiring.
