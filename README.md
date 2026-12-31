# aitherium.org — Aitherium Foundation

The foundation's site, and the home of the thesis: **no hyperscale**. The compute to
run frontier AI already exists, idle, on hardware people own; the missing layer is the
operating system that turns it into working agents and a safe way for an ordinary
machine to join. The site argues that with receipts, renders the public stack as a
periodic table, and links to the record instead of asserting credibility in prose.

## Pages

| Page | Purpose |
|---|---|
| `index.html` | The Jan 1 launch front door & thesis: AitherOS/HomeOS, openAW, Eusyra Studio, no hyperscale, Two Frontiers (§02c), 107-brick periodic table, doctrine, receipts, start |
| `start.html` | Guided phone-first and local build path in eight concrete steps |
| `about.html` | The thesis, long form (plus live "Built on open source" credits) |
| `programs.html` | The four programs: the stack, weights & the commons, the operator doctrine, the commons infrastructure |
| `transparency.html` | The record: what is inspectable, the licence map as it actually is, deployed versus specified, sealed money record |
| `get-involved.html` | Run a brain, run a node, contribute, openAW & the rooms, support |
| `news.html` | Points to blog.aitherium.com (one record, not two) plus selected posts |
| `404.html` | Family-kit styled fallback page |

## Design

Tokens come from the Aitherium design system: Sky Blue accent (`#0369A1` light, `#38BDF8`
dark), Forge Orange (`#F97316` with `#07080B` ink) reserved for primary launch CTAs, Inter
at thin display weights, and JetBrains Mono for anything measured.

**Appearance.** Light is the default; dark is the visitor's explicit choice from the
menubar switch (kept in `localStorage`, applied by an inline `<head>` script before first
paint). `prefers-color-scheme` is deliberately not followed. Both palettes live in
`theme.css` with identical token names; `kit/` stays vendored verbatim and is overridden
there, never edited. The periodic-table motif is the brand's own — Aitherium is element 0,
"Ai", The Element of Creation. No glass, no gradient text, no feature grids.

## Stack

Plain HTML + CSS + one small JS file (theme switch, mobile nav, the Jan 1 launch banner
state machine, Discord Collective live widget, the periodic table's detail panel, and the
"Built on open source" credits on `about.html`, fetched live from
`https://aitherium.com/ecosystem.json` `built_on` and left hidden if that fetch fails).
Every page is complete with JavaScript off. **There is no build step at deploy time.**
`scripts/gen_pages.py` is the single source of truth for all pages and `sitemap.xml`, and
renders the periodic table from the canonical registry snapshot (`scripts/bricks.json`):

```bash
python3 scripts/gen_bricks_snapshot.py
python3 scripts/gen_pages.py
python3 scripts/stamp_assets.py
node --test tests/*.test.mjs
```

## Deploy

Production `aitherium.org` is served by Cloudflare Workers Static Assets
(`AitherOS/cloudflare/aitherium-org/`) and mirrored here for GitHub Pages (`scripts/publish.sh`).

## Content rules

- Every external link points at a surface that answered 200 when it was added. The
  monorepo gate `check_org_site_links.py` re-probes the live site and denies hosts
  that serve the wrong thing (`docs.`, `status.`, `demo.`, `irc.`).
- Every number carries its date and its source. Re-measure; never edit a figure by hand.
- Nothing on this site claims what the record does not show. Where the record does not
  exist yet (financials, governance), the transparency page says so.
- The brand line "The Element of Creation" appears on every page; the monorepo gate
  `check_public_surface_brand.py` asserts it against the served site.
- Revenue figures never appear in public content (owner ruling).
