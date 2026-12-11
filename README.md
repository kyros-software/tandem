# tandem

[![CI](https://github.com/kyros-software/tandem/actions/workflows/ci.yml/badge.svg)](https://github.com/kyros-software/tandem/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**A Chrome that you and Claude Code drive together, and that remembers how each site works.**

Claude opens pages, reads them and clicks in a real Chrome window on your machine. When a page needs
a person (a login, a two-factor code, a client certificate), you do it in that same window and Claude
carries on from there. What it learns about a site is saved to a file you can read, so next time it
already knows its way around.

<!-- DEMO: replace this diagram with the GIF. -->
```mermaid
sequenceDiagram
    actor You
    participant Chrome
    participant Claude as Claude Code
    Claude->>Chrome: opens the page
    Chrome-->>Claude: login required
    Claude->>You: "Your turn: please sign in"
    You->>Chrome: sign in, in the same window
    Claude->>Chrome: carries on, signed in
    Claude->>You: "Save what I learned about this site?"
```

## Install

In Claude Code:

```
/plugin marketplace add kyros-software/plugins
/plugin install tandem@kyros-software
```

Restart Claude Code and ask for something:

> Open books.toscrape.com with tandem and list the five cheapest travel books.

Chrome opens by itself the first time (on WSL, run `/tandem:browser-start` first).

You need Claude Code 2.1.120 or later, Node 22 or later, and Chrome or Chromium. macOS, Linux and WSL2
are supported; native Windows is [best effort](docs/configuration.md#platforms). There are also adapters
for [Cursor and OpenCode](README.adapters.md).

## Things to ask for

> Open our staging admin. I'll sign in when it asks. Then put today's failed orders in a table.

> Explore this site and draft a tandem profile for it.

> I've brought a tab to the front, already signed in. Take it and summarize the open tickets.

> Send three subagents to compare prices on these three shops.

## Why tandem

### It remembers each site

After exploring a site, Claude drafts a profile: its pages, how to find things on them, and what to
watch out for. You review it before it is saved, and Claude loads it the next time it goes there. It is
plain markdown. This is part of [a real one](examples/books.toscrape.com.md):

```markdown
## Routes (skeleton)
- /catalogue/page-{n}.html ........... catalogue pagination (n=1..50)   | verified 2026-06-26

## Locators
- item-catalogue:
    sel:       article.product_pod
    price:     article.product_pod .price_color

## Gotchas
- [verified 2026-06-26] RATING is not text: it is in the CLASS. Read className, not textContent.
```

In [a small benchmark](docs/benchmarks.md), Claude read 4 to 7 times less of each page with a profile.
Tasks did not get cheaper.

### It has a Chrome of its own

tandem uses a separate Chrome profile, not your personal one. You sign in only to the sites you want
Claude to use, and you have no browser extension to install.

### Several agents don't get in each other's way

Each session and each subagent works in its own tabs, in a tab group named after its task. Agents don't
see your tabs unless you hand one over, and a subagent's tabs close when it finishes.
[How it works](docs/agents.md).

## tandem or Claude in Chrome?

[Claude in Chrome](https://code.claude.com/docs/en/chrome) is Anthropic's own extension. Both show you
the browser, and both stop and ask when they reach a login or a captcha.

| | tandem | Claude in Chrome |
|---|---|---|
| **Browser** | A separate Chrome profile | The browser you already use |
| **Your accounts** | Sign in once, in tandem's profile | The ones you are already signed in to |
| **Memory of each site** | Yes, in markdown you can edit | Not mentioned in its docs |
| **Claude plan** | tandem needs none: it is a local MCP server | Pro, Max, Ultra, Team or Enterprise; not with an API key, Bedrock or Google Cloud |
| **WSL** | Yes | No |

Choose Claude in Chrome to work in the browser and accounts you already have open. Choose tandem to keep
Claude's browser apart from yours, to keep what it learns about each site, or if Claude in Chrome isn't
available to you.

For repeatable tests in CI, use [Playwright MCP](https://github.com/microsoft/playwright-mcp) directly.
tandem is built on it.

## Commands

| Command | What it does |
|---|---|
| `/tandem:browser-start`, `browser-status`, `browser-stop` | Open, check or close the shared Chrome |
| `/tandem:map` | Create or read the profile of a site |
| `/tandem:pdf` | Save the tab you are looking at as a PDF or a full-page image |
| `/tandem:intercept` | Record the requests and responses of every tab |
| `/tandem:cookies` | Export cookies from tandem's Chrome |

## Security

- **Treat tandem's Chrome profile as a secret.** It keeps the sessions you sign in to. It lives in
  `~/.claude/tandem/chrome-profile`; leave it out of git and backups.
- **While Chrome is open, any program on your computer can control it.** The debugging port only listens
  on `127.0.0.1`, but it has no password. Close it with `/tandem:browser-stop` when you are done.
- **Claude reads whatever is on the page**, and a page can contain instructions meant to mislead it. Since
  site profiles are loaded in later sessions, tandem asks you before one is written. In bypass-permissions
  mode it only notifies you, unless you set `TANDEM_PROFILE_GATE=strict`.

Found a vulnerability? See the [security policy](https://github.com/kyros-software/.github/blob/main/SECURITY.md).

## Documentation

- [Site memory](docs/site-memory.md): profiles, recipes, and how tandem notices that a site changed
- [Several agents](docs/agents.md): tabs, groups, and handing over a tab
- [Configuration](docs/configuration.md): environment variables, platforms, using another Chrome
- [Troubleshooting](docs/troubleshooting.md)
- [How it's built](docs/development.md): architecture and tests
- [Changelog](CHANGELOG.md) and [contributing](https://github.com/kyros-software/.github/blob/main/CONTRIBUTING.md)

MIT license. Made by [Kyros Software](https://github.com/kyros-software).
