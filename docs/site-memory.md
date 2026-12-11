# Site memory

A profile lives at `~/.claude/tandem/sites/<host>.md`, outside git, and holds:

- **Route skeleton and durable locators**, anchored by role + name from the accessibility tree — not by
  ephemeral refs or position — with several anchors each.
- **Recipes and gotchas**, every line dated and tagged `[verified]` or `[hypothesis]`.
- **Executable recipes** (procedural memory): a named, parameterized task (`open-ticket-by-id
  TCK-2026-123`) compiles to observable steps (`--step`) or to a single Playwright call (`--fast`).
- **Executable locators (`sel:`)**: Claude clicks or types by durable selector
  (`role=button[name="…"]`) without first reading a snapshot to find the element — only when the
  route's fingerprint says `match`. *Maintained, frozen: no new features until a measurement shows they
  raise success.*
- **Drift by signal, not by date**: a fingerprint of the page's *skeleton* (not its data) says when
  the structure changed, so only what's affected gets re-validated.

Two hooks keep it honest:

- **Auto-injection** (`PostToolUse`): navigating to a host with a profile injects it into Claude's
  context as data — once per session, silent if there's none.
- **Writes need you** (`PreToolUse`): profiles are drafted from web pages, which can carry injected
  instructions, and they reach every later session. So the hook asks before anything writes
  `sites/*.md` — Write/Edit by path, the MCP's own `filename`, and Bash heuristically. Defense in depth,
  not a sandbox: other MCP servers' file tools and `*.fingerprints.json` (never injected; tampering only
  fakes drift/match) are not covered. In bypass-permissions mode the write goes through with a notice;
  `TANDEM_PROFILE_GATE=strict` denies it.

Design and research: [`docs/01-navigation-memory.md`](01-navigation-memory.md).

## Prior art

None of the pieces is new: cross-session site memory (e.g. WebCoach), semantic
locators by role + name, and human handoff for captcha/login (AuthRelay, Cloudflare Browser Run,
BrowserAct) all exist. tandem's difference is **where it lives** — local, on the real Chrome you see,
native to Claude Code, with memory as markdown you edit and commit instead of an opaque store or a
cloud SaaS — plus structural drift detection and executable locators gated by a fingerprint.
