# Configuration

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `TANDEM_CHROME_BIN` | autodetect (macOS/Linux) | path to the Chrome/Chromium binary |
| `TANDEM_AUTOSTART` | on (off under WSL) | `1`/`0`: start tandem's Chrome automatically on the first `browser_*` call. Off by default under WSL, where the browser is often an external Windows Chrome |
| `TANDEM_MCP_ARGS` | — | extra `@playwright/mcp` flags, appended last so they override tandem's defaults (`--output-max-size 52428800 --timeout-action 10000`), e.g. `--image-responses omit` |
| `TANDEM_CHROME_ARGS` | — | extra Chrome flags (e.g. `--headless=new` for unattended runs/CI) |
| `TANDEM_CDP_PORT`   | `9222` | CDP port on loopback. Wins over the port saved by the last start (`cdp-port`); set it where Claude Code gets its env (shell or settings `env`) so the MCP, commands and hooks all see it |
| `TANDEM_DATA_DIR`   | `~/.claude/tandem` | Chrome profile, logs, and site profiles |
| `TANDEM_CDP_WAIT`   | `15` | seconds `start` waits for Chrome's CDP (raise it on a slow or loaded machine) |
| `TANDEM_PROFILE_GATE` | — | `strict`: in bypass-permissions mode, DENY site-profile writes instead of allowing them with a notice (default/auto mode always ask) |
| `TANDEM_SANDBOX_GUARD` | on | `0`: don't deny the browser calls that hang on pages that cannot run scripts (see [Troubleshooting](troubleshooting.md)) |
| `TANDEM_FOCUS_EMULATION` | on | `0`: don't keep the agent's tab painting while its tools run (see [Troubleshooting](troubleshooting.md)) |
| `TANDEM_TAB_DRIFT` | on | `0`: don't warn the agent when its tab moved without it asking (see [Troubleshooting](troubleshooting.md)) |
| `TANDEM_PDF_CAPTURE` | on | `0`: don't save the PDFs that reach the agent's tab (see [Troubleshooting](troubleshooting.md)) |
| `TANDEM_DEBUG` | off | `1`: the launcher logs what it does (agents' MCPs, relay, focus emulation, PDF capture) to the MCP's stderr |
| `TANDEM_MULTISESSION` | on (off in the adapters) | `0`: one MCP per session that sees every tab, as in 0.9 (no per-agent tabs, no `browser_tab_adopt`) |
| `TANDEM_AGENT_IDLE_MS` | `600000` | a subagent's browser process is stopped after this long without browser calls (its tabs stay) |
| `TANDEM_AGENT_TABS_IDLE_MS` | `1800000` | …and its tabs are closed after this long (the ones you handed over are given back) |
| `TANDEM_AGENT_GROUPS` | on | `0`: no tab groups (agents' tabs loose in the window, as in 0.11) |
| `TANDEM_AGENT_WINDOWS` | off | `1`: each agent page in a window of its own (in the background), as in 0.10, instead of a background tab |
| `TANDEM_START_WINDOW` | — | `minimized` or `background`: the window `/tandem:browser-start` opens for you comes up minimized / behind, without taking the focus (measured on Linux X11; not with `TANDEM_MULTISESSION=0` from cold, where Chrome opens its own window) |
| `TANDEM_MAX_AGENTS` | `8` | subagents' browser processes alive at once (`0` = no cap); a new one stops the least recently used idle one |
| `TANDEM_FOCUS_LINGER_MS` | `15000` | how long the agent's tab keeps painting after its last tool call |
| `TANDEM_BROWSER`    | — | `external`: tandem only talks to the CDP port (e.g. Windows Chrome from WSL); start/stop via `TANDEM_BROWSER_START_CMD` / `_STOP_CMD` |

## Platforms

| | |
|---|---|
| **macOS** | Supported and tested (CI + manual). |
| **Linux** | Supported. Engine tests, shellcheck and a real headless-Chrome e2e (daemon, recorder, intercept over several tabs, cookies, pdf, external mode) run in CI. |
| **Windows native** | The MCP launcher is node, and the engine + MCP handshake run in CI on `windows-latest`. The browser lifecycle (`lib.sh`, Git Bash) is **best effort**: Chrome is autodetected under Program Files / LocalAppData, but start/stop is not verified. Reliable option: start Chrome yourself and use external browser mode. |
| **WSL2** | Behaves as Linux. If the browser is the **Windows** Chrome over mirrored networking, use external browser mode — tandem's own start would open a Linux Chrome (that's why autostart is off under WSL). |

### External browser mode

`TANDEM_BROWSER=external`: tandem never launches or kills a browser, it
only talks to the CDP port. `browser-start` checks that something answers, `browser-stop` and
`SessionEnd` leave it alone, `status` says `mode: external`. To delegate the lifecycle (e.g. a script
that starts the Windows Chrome with its certificates), set `TANDEM_BROWSER_START_CMD` /
`TANDEM_BROWSER_STOP_CMD` (run with `sh -c`); with a start command, autostart uses it.
