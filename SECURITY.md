# Security Policy

## Local-First Security Invariants

Substrate Blood enforces strict local boundaries by design:

1. **macOS Keychain credential isolation:** Connector credentials live in macOS Keychain (`com.createsomething.substrate.*`) and are never passed in model tool arguments, `argv`, or inherited child environments.
2. **Read-only migrations:** Orca.dev and OpenBot discovery and imports open source folders and SQLite databases strictly read-only (`file:<path>?mode=ro&immutable=1`), strip all credential values, pause imported automations by default, and emit atomic SHA-256 receipts for scoped rollback.
3. **Explicit shell & memory boundaries:** Stopping a docked agent shell withholds partial output from the model. Workspace Memory writes (`save_memory`) require foreground operator confirmation.
4. **Zero-import WebAssembly web runtime:** The web landing page, interactive islands, docs search, and read-only `/mcp` server compile with `caps: []` to freestanding `wasm32-unknown-unknown`.

## Reporting a Vulnerability

Please do not open a public GitHub issue for security vulnerabilities. Report security issues privately via GitHub Security Advisories on `createsomethingtoday/substrate` or email `security@createsomething.agency` with reproduction steps.
