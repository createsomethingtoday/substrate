# Contributing to Substrate

We welcome pull requests, bug reports, documentation improvements, and feature proposals from the community.

## Prerequisites

- macOS 14+ (Apple Silicon) for building and running the native Metal desktop app (`app/`)
- [Blood `0.0.26`](https://github.com/anomalyco/blood) (`blood toolchain install 0.0.26`)
- Node.js 20+ for building the `site/` Astro + `blood-web` WASM web app

## Workflow

1. Fork `createsomethingtoday/substrate` and create a focused branch from `main`.
2. Keep PRs scoped and easy to review. Include native Blood tests for any new behavior or regression fix.
3. Run the relevant verification checks before opening a PR:

### Desktop app (`app/`)

```bash
cd app
blood check
blood test --engine native
```

### Landing page, `blood-web` islands, and AI-first docs (`site/`)

```bash
cd site
npm run blood:build
npm run build
```

## Principles & Guardrails

- **Blood first:** Keep desktop and web logic in Blood (`0.0.26`). Avoid introducing Electron, Chromium, or ad-hoc client JavaScript frameworks.
- **Zero-trust local credentials:** Never place API keys, OAuth tokens, or secrets into source files, test fixtures (use clearly synthetic markers like `synthetic-fixture`), model tool arguments, or `argv`.
- **Read-only source migrations:** Migration importers must open external Orca.dev and OpenBot sources strictly read-only (`mode=ro&immutable=1`) and support scoped SHA-256 rollback.
- **AI-first documentation:** When adding user-facing features, CLI flags, or shortcuts, update the corresponding guides in `site/blood/core/docs_content.blood` so `/docs`, `/llms.txt`, and `POST /mcp` stay in sync with the app.
