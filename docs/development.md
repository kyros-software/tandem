# How it's built

```
   you (mouse)                agents
        |                        |
        |            Claude Code (the PreToolUse hook adds `agent` to each call)
        |                        | stdio
        |                     router
        |                        |
        |            one @playwright/mcp per agent
        |                        | ws://127.0.0.1/<token>/agent/<id>
        |            CDP relay, one per session (each agent sees only its own tabs)
        |                        | CDP
        v                        v
   Chrome: visible window, dedicated profile, debugging port on 127.0.0.1
```

- **`scripts/chrome-daemon.sh`** `{start|stop|restart|status}` — Chrome lifecycle, idempotent,
  based on the CDP healthcheck (the source of truth for state is CDP, not the PID).
- **`scripts/mcp-launch.mjs`** — the `.mcp.json` command (`mcp-launch.sh` is a wrapper kept for the
  adapters); launches the Playwright MCP lazily (it doesn't start Chrome, so `initialize` never blocks)
  behind a stdio proxy that keeps each agent's tabs painting while its tools run
  (`scripts/focus-emulation.mjs`) and saves the PDFs they receive (`scripts/pdf-capture.mjs`).
  **`scripts/mcp-install.mjs`** installs the pinned version in the data dir the first time.
- **`scripts/agent-router.mjs`** — the proxy: one MCP per agent, started on its first call, with its own
  queue; `browser_tab_adopt` and the agents' life cycle. **`scripts/cdp-relay.mjs`** (+ `ws-server.mjs`) —
  the CDP relay: tab ownership, popups, handing over, the hold that arms a new page before its first load.
  **`scripts/tab-owners.mjs`** — who owns each tab, shared by every session on the machine.
  **`scripts/human-tabs.mjs`** — which of your tabs is in view.
- **`scripts/map.sh`**, **`fingerprint.mjs`**, **`page-signals.mjs`**, **`selector.mjs`**,
  **`recipe.mjs`**, **`hook-inject-profile.mjs`** — the `tandem:map` engine (profile store, page
  fingerprint, drift, executable selectors, recipes, auto-injection). `page-signals.mjs print` emits the
  canonical evaluate; `selector.mjs` generates the `sel:` values; `recipe.mjs compile` compiles recipes
  to Playwright (`--fast`) or steps (`--step`).
- **`skills/`** — `tandem` (operating the shared browser) and `map` (site memory).
- **`agents/web-navigator.md`** — subagent for heavy extraction without polluting the main context.

## Development

Two checks before publishing or after touching the shell/JS (neither starts Chrome):

```
tests/smoke.sh                                         # tandem:map engine + regression guards
shellcheck -x -S style scripts/*.sh cli/* tests/*.sh   # shell lint (brew install shellcheck)
```

Real public pages, three agents in parallel (not in CI: sites change): `node tests/multi-real-e2e.mjs`
with tandem's Chrome up on a disposable `TANDEM_DATA_DIR`/`TANDEM_CDP_PORT`.

`smoke.sh` isolates state in a temporary `TANDEM_DATA_DIR` and verifies: parsing of all scripts, the
`+x` bit on the invocables, `map.sh` (including `index` with valid JSON even when the frontmatter has
quotes), `fingerprint` (capture/check/drift and **rejection of a host with traversal**), and the
injection hook (silent without a profile · once-per-session · cleanup).

CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) on every push/PR: `smoke.sh` + MCP
handshake on `ubuntu-latest` (Node 22/24/26) and `macos-latest`; engine tests + handshake on
`windows-latest`; a headless-Chrome e2e on `ubuntu-latest`; shellcheck and adapter parsing. A headed
start/stop needs a display and is tested by hand: `/tandem:browser-start` → `/tandem:browser-status` →
`/tandem:browser-stop`.
