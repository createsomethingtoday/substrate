# Migrating from Orca.dev & OpenBot to Substrate Blood

Substrate Blood provides a **local-first, read-only, reversible migration pipeline** (native Desktop **Migration Studio** + native **CLI**) to import bots, `SOUL.md` personas, `SKILL.md` packs, workspace rules, scheduled automations/routines, and sanitized connector/MCP inventories from **Orca.dev** and **CopilotKit/OpenBot**.

---

## Security & Zero-Trust Guarantees

Every migration — desktop UI or CLI — enforces five hard invariants:

1. **Read-only source scanning (`0` source writes):** Source Orca.dev and OpenBot folders and SQLite databases are opened strictly read-only (`file:<path>?mode=ro&immutable=1` + bounded `nofollow` reads). Substrate never modifies your source apps.
2. **Zero credential copying:** OAuth tokens, API keys, `credential` fields, `env_json` secret values, and `headers_json` secret values are **never copied**. Exact excluded key names (e.g., `LINEAR_API_KEY`, `Authorization`, `STRIPE_API_KEY`) are surfaced in Review and Receipt so you can reconnect cleanly inside Substrate.
3. **Automations & routines import paused:** Every migrated Orca automation and OpenBot routine is normalized to Substrate's schedule evaluator and saved with `enabled: false` so you can verify prompts and bot assignments before enabling.
4. **Atomic SHA-256 receipts:** Every apply writes a verified receipt to `.substrate-blood/migrations/receipts-v1.json` (and `space.sha256` for migrated Spaces).
5. **Scoped one-click rollback:** Rolling back a receipt removes **only** the exact bots, Space directory, automations, and memory rules added by that migration — pre-existing Substrate bots, chats, rules, and source apps stay untouched.

---

## Option 1 — Desktop Migration Studio (No CLI Required)

1. Open **Substrate Blood** (`~/Applications/Substrate Blood.app`).
2. Open **Migrate** from the left Home sidebar, or press **`⇧⌘P`** (Command Palette) and choose **Migrate from Orca & OpenBot**.
3. **Discover:** Substrate automatically scans local installations:
   - **Orca.dev** (`~/Library/Application Support/orca` + `~/.orca/bots`, plus additional local Orca profiles under `~/Library/Application Support/orca-*` such as `orca-dev-business-suggestions`)
   - **OpenBot** (`~/Library/Application Support/OpenBot/openbot.db` + `~/OpenBot`, honoring `OPENBOT_ROOT_DIRECTORY` and `WORKSPACE_ROOT`)
   - Or switch to **Custom path** to inspect a custom folder, a `.orca` bot-sharing archive, or an OpenBot JSON export bundle.
4. **Review plan:**
   - Filter by category (`All`, `Bots`, `Automations`, `Memory`, `Connectors`) or by **Orca group** (e.g. `Half Dozen`) when a profile defines groups.
   - Choose a **Destination**:
     - **My workspace** — merges selected bots into your active workspace (`local-bots-v1.json`) with configurable **Name conflicts** policy (`Skip existing` or `Import as copy`, e.g. `Canon → Canon-orca`). Exact-match Workspace Memory rules are always deduplicated.
     - **New Space** — creates an isolated **Substrate Business Space** under `~/Library/Application Support/Substrate Blood Spaces/<space-id>/` with real bot portraits, full `SOUL.md` roles, persisted `SKILL.md` bodies, and isolated per-Space storage (`workspace-v1.json`, `workspace-memory-v1.json`, drafts, and preferences).
   - Inspect any row (click any row at `550×460` compact width for the inline detail sheet) to verify normalized schedules, standing instructions, and excluded secret keys before writing anything.
5. **Apply & Receipt:**
   - Click **Migrate N items** (or **Create `<Space>` Space**).
   - Review the verified **Receipt** (timestamp, `Copy SHA-256`, itemized audit trail, `Open imported bots` / `Open <Space> workspace`, `Review automations`, `Reconnect connectors`, and `Roll back migration…`).

---

## Option 2 — Native CLI Reference

The compiled `SubstrateBlood` binary (`~/Applications/Substrate Blood.app/Contents/MacOS/SubstrateBlood`) exposes four deterministic subcommands:

```bash
EXE="$HOME/Applications/Substrate Blood.app/Contents/MacOS/SubstrateBlood"
STORE="$HOME/Library/Application Support/Substrate Blood/.substrate-blood"
```

### 1. Scan local Orca.dev & OpenBot sources (read-only)
```bash
"$EXE" --migrate-scan
"$EXE" --migrate-scan --json
```

### 2. Preview a migration (dry-run, zero writes)
```bash
# Default Orca.dev profile -> My workspace
"$EXE" --migrate-preview --source orca

# Local OpenBot SQLite + ~/OpenBot workspace
"$EXE" --migrate-preview --source openbot

# Standalone .orca archive or OpenBot JSON export
"$EXE" --migrate-preview --source ~/Downloads/finch-bot.orca
"$EXE" --migrate-preview --source ~/Downloads/openbot-export.json

# Orca group -> dedicated isolated Substrate Space (e.g. Half Dozen)
"$EXE" --migrate-preview \
  --source "$HOME/Library/Application Support/orca-dev-business-suggestions" \
  --group "Half Dozen" \
  --space half-dozen \
  --space-name "Half Dozen" \
  --store "$STORE"
```

### 3. Apply a migration
```bash
# Apply Orca group into its own isolated Substrate Space
"$EXE" --migrate-apply \
  --source "$HOME/Library/Application Support/orca-dev-business-suggestions" \
  --group "Half Dozen" \
  --space half-dozen \
  --space-name "Half Dozen" \
  --store "$STORE"

# Apply into My workspace (pass --rename to import name collisions as copies)
"$EXE" --migrate-apply --source openbot --rename --store "$STORE"
```

### 4. Roll back any migration by receipt ID
```bash
"$EXE" --migrate-rollback <receipt-id> --store "$STORE"
```
This removes the migrated Space folder (if created), the receipt's bots, paused automations, and workspace memory rules while preserving all pre-existing data.

---

## Switching Between Spaces (Clean Switch Boundary)

Migrated Spaces appear automatically under **Spaces** in the Home sidebar alongside **My workspace** and **Webflow Marketplace**.

- Click **Open workspace** (or **Open chat** on any bot inside a migrated Space) to switch your active Codex workspace into that Space.
- **In-flight turn protection:** If a turn, background parked tab, side chat, approval request, or terminal command is currently active, Substrate blocks the switch cleanly with an inline notice so no turn is interrupted and no approval leaks across Spaces.
- **Lossless per-Space checkpointing:** When idle, switching flushes the outgoing Space's open tabs and drafts to its own `workspace-v1.json`, shuts down idle Codex workers, increments session/service tokens, and mounts the target Space's isolated `state/` directory (`~/Library/Application Support/Substrate Blood Spaces/<space-id>/state/`), including its own `workspace-memory-v1.json`, drafts, saved chats, `SKILL.md` bodies, and portraits.
- **Claude-backed Spaces:** Migrated Spaces whose bots use Claude models run isolated per-Space Claude chat inside **Spaces → Open profile** without requiring Webflow-specific hooks.
- **Automations (`⇧⌘A`):** Migrated schedules remain globally visible (paused by default) so you can review and enable them from any Space.

---

## OpenBot JSON Export Format (Docker / PostgreSQL Deployments)

If you run OpenBot via Docker/PostgreSQL rather than local macOS `openbot.db`, export a UTF-8 JSON file (`<= 256 KiB`) and pass it to **Custom path** or `--source <file.json>`:

```json
{
  "agents": [
    {
      "id": "release-steward",
      "name": "Release Steward",
      "description": "Audit release checklists and tag readiness.",
      "systemPrompt": "Verify tests and changelog entries before tagging.",
      "provider": "codex"
    }
  ],
  "routines": [
    {
      "id": "weekly-digest",
      "agentId": "release-steward",
      "name": "Weekly Inbox Digest",
      "schedule": "0 9 * * 1",
      "timezone": "America/Chicago",
      "prompt": "Summarize open release items for Monday standup."
    }
  ],
  "mcpServers": [
    {
      "name": "linear-mcp",
      "transport": "stdio",
      "command": "npx -y @linear/mcp-server",
      "env": { "LINEAR_API_KEY": "redacted-at-import" }
    }
  ],
  "rules": [
    "Always run dry-run previews before mutating production state."
  ]
}
```
All values inside `env`, `headers`, `credential`, `token`, `secret`, or `apiKey` fields are automatically excluded on scan; only key names are preserved for audit transparency.
