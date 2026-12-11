# Several agents, one Chrome

Claude Code's main agent and each of its subagents — and every other session on the machine — drive
the same Chrome. Since 0.10 **each agent has its own tabs**: it sees and drives only the tabs it opened
(and their popups). Since 0.11 they are **background tabs in one Chrome window** (0.10 opened a window per page);
Chrome is not brought to the front (measured on macOS). `TANDEM_AGENT_WINDOWS=1` brings back a window per page.
Since 0.12 **each agent's tabs are in a tab group of its own**, the main agent's open, each subagent's collapsed,
one color per session. Since 0.13 the groups have readable names: the main agent's is the session's title (the one
`/resume` shows, or yours from `/rename`, which reaches the group on the agent's next browser call), a subagent's
is `↳ ` + the description it was launched with. tandem reads them from Claude Code's own files next to the
transcript, which are not an API: if they can't be read, the names are the 0.12 ones, `main · <project>` and
`sub <id> · <project>` — so you can tell your tabs from theirs at a glance. tandem loads a tiny extension
into its own Chrome for this (CDP has no tab groups; `extension/`, permissions `tabs`, `tabGroups`, `debugger`, no
access to page content); it is gone when Chrome restarts. A tab you hand over joins the agent's group and leaves it
when given back. A group disappears with its last tab. `TANDEM_AGENT_GROUPS=0` turns it off; never in external
browser mode.
Your tabs and other agents' tabs are invisible to it.

- **Handing a tab over.** To let an agent work in one of your tabs (say, one where you are logged in),
  bring it to the front and tell the agent; it calls `browser_tab_adopt`. Only a tab of yours that is in
  view can be taken — what you did with the mouse is the consent, so a page telling the agent to adopt
  another tab can't point anywhere else. When the agent closes it, it is **given back**, not closed.
- **Life cycle.** A subagent that **finishes** has its browser process stopped and its tabs closed at once — a
  finished task leaves no tabs behind (resumed, it starts in a new tab; logins live in the profile). One idle
  for 10 min has its process stopped (it comes back with its tabs on its next call); after 30 min its tabs are
  closed. The tabs you handed over are always given back, not closed. When a session ends, its agents' tabs
  are closed; `/clear` keeps them.
- **How.** tandem's `PreToolUse` hook writes the calling agent into each browser call; the launcher runs one
  `@playwright/mcp` per agent behind a CDP relay that shows each one only its own tabs.
- `TANDEM_MULTISESSION=0` brings back the 0.9 behaviour: one MCP per session that sees every tab. The
  Cursor/OpenCode adapters use it by default (they have no hook to tell agents apart).

Verified on Claude Code 2.1.317 with the real plugin (2026-11-03): a subagent lists only its tab, the main
agent only its own, and both are closed when the session ends. Thirty simultaneous popup clicks from three
agents on real pages: none hung.

## The `web-navigator` subagent

For heavy reading (large pages, many pages, scraping), Claude can delegate to the `web-navigator` subagent that
comes with tandem. It reads the pages in its own context and returns only the data, so your conversation
doesn't fill up with page content.
