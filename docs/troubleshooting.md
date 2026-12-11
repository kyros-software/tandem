# Troubleshooting

## `ECONNREFUSED 127.0.0.1:9222`

No Chrome is running → `/tandem:browser-start`.

## `File access denied … outside allowed roots` when passing `filename`

@playwright/mcp only writes files under the output dir (`~/.claude/tandem/output/`) or the MCP's
workspace root. Use an absolute path inside the output dir, or omit `filename`.

## `tandem: the current page (…) cannot run scripts`

The page is served with CSP `sandbox` (every `raw.githubusercontent.com` file is), and on it
@playwright/mcp 0.0.83 never returns from `browser_evaluate`, `browser_click` & co. — its post-action
wait is a timer inside the page ([microsoft/playwright#43752](https://github.com/microsoft/playwright/issues/43752)).
tandem denies those calls instead of hanging. Read such a page by `fetch()`ing it from
`browser_evaluate` on a normal page (`browser_snapshot` flattens the text and cuts it short).
`TANDEM_SANDBOX_GUARD=0` turns the guard off.

## A click on a background tab, a covered or a minimized window timed out (before 0.9.5)

@playwright/mcp connects without focus emulation, so Chrome stops painting a page it thinks nobody
sees, and the click's "stable" check waits for frames that never come. tandem's MCP launcher switches
focus emulation on for the agent's tabs (its current one; with multi-session, all of its own) while its tools run, and off 15 s after the last one (an
animated page keeps costing CPU only that long). The page sees `visibilitychange` around those
windows. `TANDEM_FOCUS_EMULATION=0` turns it off.

## You clicked in the window while the agent was reading a page

Nobody owns a tab, so your click moves the page the agent works on. Since 0.9.6 the agent is told: when
a browser call that only reads finds the tab on another URL than at its previous call, a hook warns it
that what it read before belongs to the old page. Changes within 15 s of the agent's own click or
navigation are taken as its effects (a redirect) and not reported. `TANDEM_TAB_DRIFT=0` turns the
warning off.

## The agent sees nothing of a PDF tab

Chrome's PDF viewer is outside the DOM and the accessibility tree. Since 0.9.7 a PDF that reaches the
agent's tab while its tools run — a link, a form POST, a download — is saved to
`~/.claude/tandem/output/pdf/` as it arrives, and the tool's result says where; the agent reads the
file. You see the PDF in the viewer as always. Iframes, `<embed>`/`<object>` and `blob:` PDFs the page
makes are covered too. Not covered: what arrives outside the agent's tools' run + 15 s — for an open PDF
tab, `tandem-pdf --url <url>` (or `/tandem:pdf`) saves it from Chrome's cache. `TANDEM_PDF_CAPTURE=0`
turns the capture off. Before 0.9.7, `tandem-pdf` on a PDF tab printed the viewer's frame, not the
document.
