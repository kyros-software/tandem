# Benchmarks

tandem is a **human-in-the-loop browser with site memory**. It is no longer sold as a context saver,
because we measured that.

**WebArena-Verified mini-pilot (2026-10-21)** — Magento admin, 3 task templates × 4 instances, Sonnet,
@playwright/mcp 0.0.83:

| Arm | Success | Page read per task (warm profile) | Cost per task |
|---|---|---|---|
| A · snapshot | 12/12 | 10–24 KB | — |
| B · `browser_find` | 12/12 | 10–24 KB | **0.060 $** |
| C · + site profile | 12/12 | **2.3–3.6 KB** | 0.072 $ |
| D · + recipes | 12/12 | **2.3–3.6 KB** | 0.076 $ |

- With a warm profile the agent **read 4–7× less of the page** — and it did **not** make tasks cheaper.
  Fixed overhead (system prompt, turns) dominates; C/D only broke even with B from the third instance.
- The templates were too easy to separate the arms by success. One site, one run per cell, varying
  machine load: an indication, not a law.
- Why the old gap closed: since 0.0.78 the MCP distills its snapshots and adds `browser_find`. On that
  admin a snapshot was ~5 KB (one measured task), not the ~105 KB measured on 0.0.76. Historical
  numbers (0.0.76, bytes only: profile vs snapshot ~16–30× smaller) are kept in
  [`docs/01`](01-navigation-memory.md) for the record, not as a current claim.

**Open question:** does site memory raise *success* on hard sites (long navigation, ambiguous pages)?
That needs a pilot with templates where the plain arms fail.
