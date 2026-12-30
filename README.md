# Substrate

**Your local agent fleet, written in Blood.**

Substrate is a native macOS Apple Silicon agent workspace compiled on **Blood `v0.0.26`** and rendered directly on **macOS Metal** (`0 MB Electron`, `0 Chromium`). Run Codex and Claude teammates in isolated Business Spaces, migrate cleanly from Orca.dev or CopilotKit/OpenBot with read-only SHA-256 receipts, and work inside a 900ms anti-flash docked shell and 24-bit Metal `zsh` terminal.

- **Download (Build 138 · `0.1.138`, Apple Developer ID notarized):** [substrate.createsomething.agency](https://substrate.createsomething.agency)
- **AI-First Docs & Migration Guide:** [substrate.createsomething.agency/docs](https://substrate.createsomething.agency/docs) · [llms.txt](https://substrate.createsomething.agency/llms.txt) · `POST https://substrate.createsomething.agency/mcp`

![Substrate Blood 138 native Metal app](docs/assets/substrate-app.png)

## Highlights (Build 138 · `0.1.138`)

- **100% Native Blood `v0.0.26` + Metal:** Fast native binary (`9.4 MB`), `Geist` + `OpenMono` typography, and `1,572 / 1,572` passing native Blood tests.
- **Isolated Business Spaces & Clean Switch Boundary:** Separate per-Space `state/` directories (`workspace-v1.json`, `workspace-memory-v1.json`, drafts, portraits, `SKILL.md` packs) with active-turn refusal guards and 1-click `Return to active chat`.
- **Read-Only Migration from Orca.dev & OpenBot:** Built-in Desktop Migration Studio and native CLI (`--migrate-scan`, `--migrate-preview`, `--migrate-apply`, `--migrate-rollback`) with zero source writes (`mode=ro&immutable=1`), zero copied credentials, paused automations, and atomic SHA-256 receipts.
- **First-Class Agent Ergonomics:** Unified Workspace Search (`⇧⌘F`), In-Chat Find (`⌥⌘F`), live `@` bot mentions and `/` slash skills with shared keyboard cursor, inline composer `model ▾` and reasoning effort picker, mid-turn follow-up queue (up to 8 messages), skill-derived starter cards, direct Workspace Memory authoring, Activity Inbox keyboard triage (`⌘1-4`, `↑/↓/↵`), and Unified Settings & Shortcuts (`⌘,` / `⌘/`).
- **Automations & 15 Read-Only Connectors:** Visual cron schedule picker (`⇧⌘A`), `codex`/`claude`/`script_only` modes, macOS Keychain credential isolation, native Blood stdio MCP workers (`2025-06-18`), local CTX parity, and Turbopuffer v2 hybrid search.
- **Blood All the Way to the Edge:** The landing page, interactive browser workspace, AI-first docs, and read-only `/mcp` server in `site/` are built in Blood `0.0.26` (`caps: []` -> `wasm32-unknown-unknown`) using [`anomalyco/blood-web`](https://github.com/anomalyco/blood-web).

![Substrate Blood 138 landing page powered by blood-web WASM](docs/assets/substrate-landing.png)

## Repository Layout

| Directory | Contents |
|---|---|
| [`app/`](app/) | Native macOS Metal desktop workspace written in Blood `v0.0.26` (`package.blood`, `MIGRATION.md`, 850+ `.blood` modules, bundled fonts, portraits, connector icons) |
| [`site/`](site/) | Live landing page, interactive `blood-web` WASM islands, AI-first docs (`/docs`, `/llms.txt`, `/llms-full.txt`), and read-only JSON-RPC 2.0 `/mcp` server for `substrate.createsomething.agency` |

## Quickstart (Download & Verify)

```bash
curl -fL -o Substrate-Blood-138.zip https://substrate.createsomething.agency/api/download
shasum -a 256 Substrate-Blood-138.zip
# Expected: abab0c1bdb16c537f00ba3cdb58d018219bc57486fadfb7bdb8a87b5de406e40

unzip -q Substrate-Blood-138.zip
spctl --assess --type execute --verbose "Substrate Blood.app"
```

## Building from Source (Blood `0.0.26`)

Requires macOS 14+ (Apple Silicon) and [Blood `0.0.26`](https://github.com/anomalyco/blood):

```bash
# Install and pin Blood 0.0.26
blood toolchain install 0.0.26
blood toolchain default 0.0.26

# Check, test, and build the native macOS Metal desktop app
cd app
blood check
blood test --engine native
blood build

# Check, test, lint, and compile the blood-web WASM landing & docs site
cd ../site
npm install
npm run blood:build
npm run build
```

## Contributing & Pull Requests

Community PRs, issues, bug reports, and ideas are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the Blood check/test/lint checklist and [SECURITY.md](SECURITY.md) for our credential and local-first safety guarantees.

## License

MIT License. See [LICENSE](LICENSE).
