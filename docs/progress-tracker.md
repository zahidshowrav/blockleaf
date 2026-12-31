# Progress tracker

Where the build actually stands, phase by phase. `PROJECT_PLAN.md` §9 owns the
_scope_ of each block and the reasoning behind it; this file owns the _state_ of
it. When the two disagree, the plan is right and this file is stale.

Open decisions that block work are tracked separately in
[`open-flags.md`](./open-flags.md).

**Status values:** `Done` · `In progress` · `Not started` · `Blocked` · `Moved`

Every task carries a stable id — `SC-01`, `EC-04` — so it can be named in a
commit, an issue or a flag without quoting its wording. Ids are never reused: a
dropped task leaves its number behind rather than renumbering the block.

A commit id is the commit that finished the task, not the one that started it.
Tasks completed outside a commit — repository settings, registry actions — show
`—` in that column and still carry a date.

Blocks run in the order listed: `SC` → `EC` → `CH` → `MC` → `RD` → `HD` → `FC` →
`PA` → `TB` → `OP` → `UX` → `EX` → `V1`, the same ids `PROJECT_PLAN.md` §9 uses.

**Position:** `MC` and `RD` are closed apart from `RD-06`. In `HD`, `HD-01` to
`HD-10`, `HD-12` to `HD-14` are done; only `HD-11` is left. `FC` is closed: `FC-01` to `FC-05` are done. Both packages are live on npm and the docs
site is deployed at `blockleaf.dev`. `PA` is closed: `PA-01` to `PA-24` are done.

**Next:** `TB` is closed: `TB-01` to `TB-09` are done. `UX` is next. `TB-09` (2026-12-15) shipped as browser tests only; mouse drag on the renderer was dropped. `TB-04`, `TB-05`, `TB-06` and `TB-08` (2026-12-11) shipped together in schema v2 with no new bump: the core grew 2.03 kB to 166.15 kB (`TB-04` 0.58, `TB-05` 0.53, `TB-06` 0.46 with the bubble formatting marks, `TB-08` 0.46). `TB-04` stores `backgroundColor`, not the `tone` this table first named, so a cell and a block share one attribute. `TB-08` replaced Tiptap's table view with `BlockleafTableView`, which also clears a `<col>` width a column has lost. Before them, PR #95 tidied the table menus: no "Turn into" on a table, caption items only in the block menu, checkmarks on the header toggles, equal widths in the block menu, and no "Delete table" in the row, column or cell menus. `TB-02`, `TB-03` and `TB-07` (2026-12-09) shipped together in the core: the core grew 2.94 kB to 164.12 kB. `TB-01` (2026-12-09) shipped column resize in the core, after the ceiling moved to 170 kB so every `TB` row can land there (`F35`); the core grew 1.74 kB to 161.18 kB. `PA-17` (2026-11-28) put columns in `./layout` (`F34`); the core grew 0.26 kB, for the two slash items, to 155.47 kB. PA work runs as short stacks of PRs, one per dependency chain (decided 2026-11-23), with the tracker updated once, in each stack's top PR. The early release shipped `PA-01` and `PA-19` as
editor `0.10.0` and renderer `0.4.0` on 2026-11-22. `PA-02` then moved
`SCHEMA_VERSION` to 2 on `main` (`F24`), with a migration from 1 that
changes nothing. Every other `PA` and `TB` task joins version 2 without
bumping again, and version 2 is released once that batch is in.
`PA-08` and `PA-09` share the `./toc` subpath; the table of contents stores
nothing but its id (`F27`). `PA-18` (2026-11-28) writes GitHub-style Markdown from `@blockleaf/renderer/markdown`, with its own walk so a paragraph's marks are placed once around the text they share. `HD-11`
waits for someone past ten thousand blocks to ask for it. `HD-13` made pasting linear: 5,000 blocks in 1.7s, from 20.5s. `HD-10` gave tables a caption
as a `figure` holding the table and a `caption` (`F20`, amended 2026-11-20),
and needed no `SCHEMA_VERSION` bump: both are new node types and no existing
node changed. `HD-09` added `migrate()`, and `SG-04` fails CI when
`SCHEMA_VERSION` moves without a migration. The `FC` block changed no stored
shape — the `FC-03` placeholder lives only in the open editor and is swapped
back on save — so it needed none. It reached npm in editor `0.6.0` and
renderer `0.2.0`.

**Schema releases are held (decided 2026-11-19):** `HD-09` ships on its own,
since it changes no stored shape. Every stored-shape change after it — `HD-10`,
the `PA` blocks and marks, the `TB` table work — merges to `main` but does not
reach npm until all three are done. Then `SCHEMA_VERSION` goes from 1 to 2
once, with one v1 → v2 migration, in one release. The reason: nothing is known
to depend on the package yet, and each bump makes every reader of a stored
document upgrade, since an older editor locks a newer document (`FC-02`). Leave
the Changesets release PR open meanwhile; non-schema fixes wait with it.
`HD-10` turned out to be outside this: it adds node types and bumps nothing.
`SG-05` keeps `blockleaf.dev` from documenting the held work before it ships.

**Last verified:** 2026-11-23: 552 editor unit tests, 184 renderer, 90
Playwright across two projects — 81 on desktop Chrome, 9 on an emulated Pixel 7. Bundle at 152.58 kB of 160 kB, schema entry at 397 B of 2 kB. Subpaths
measured on their own, most of each being the shared runtime: code block,
mentions, text style and emoji all within their budgets. On top of the
editor: mentions 0.86 kB, text style 0.45 kB, emoji 1.82 kB plus a 36 kB
emoji list loaded on first use.

---

## How a feature that spans blocks is split

Tables are the first feature that does not fit in one block, so the rule it
forced is written here rather than rediscovered by the next one.

**The dependency runs one way, always: `CH` calls `EC`, `EC` never calls `CH`.**
A block of chrome is a button that calls a command that already exists and
already has tests. If a menu needs logic that the command API cannot express,
the logic is missing from `EC` — it does not get written into the menu.

Which means each block's exit test stands on its own:

| Block | Owns                                 | Proven by                                                                             |
| ----- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| `EC`  | Capability — schema, commands, keys  | Headless tests against `editor.commands.*` and simulated keys. No chrome is rendered. |
| `CH`  | Affordance — menus, handles, pickers | Component tests plus axe. The command is a stub's worth of work; the surface is not.  |
| `RD`  | Output — React and HTML string       | Stored JSON in, markup out, with no ProseMirror loaded.                               |
| `HD`  | Behaviour under stress — a11y, touch | A real browser, a narrow viewport, a screen reader.                                   |

The test that would have been ambiguous is `EC`'s "created by keyboard alone".
It means a keyboard **shortcut or input rule**, not a slash menu — the slash
menu is mouse-free, but it is chrome, and `EC` finishes before any chrome
exists. So `EC-13` ships a keyboard path to a table that does not depend on
`CH-06` existing, and `CH-06` is then a menu entry calling it. Neither block
waits on the other, and the table is usable at the end of both.

---

## SC — Scaffold (½ week)

**Exit:** `pnpm add @blockleaf/editor` works in a throwaway app and renders a box
you can type in.

| Id    | Task                                                                  | Status | Commit    | Completed  |
| ----- | --------------------------------------------------------------------- | ------ | --------- | ---------- |
| SC-01 | pnpm workspace + Turborepo, stripped to the §2 layout                 | Done   | `b96a94f` | 2026-10-09 |
| SC-02 | Shared `@blockleaf/tsconfig` and `@blockleaf/eslint-config`           | Done   | `b96a94f` | 2026-10-09 |
| SC-03 | `core` → `react` → `ui` import boundary enforced in lint              | Done   | `b96a94f` | 2026-10-09 |
| SC-04 | Vitest + jsdom; schema, extensions and editor tests                   | Done   | `b96a94f` | 2026-10-09 |
| SC-05 | Changesets, release workflow, npm provenance via `id-token: write`    | Done   | `b96a94f` | 2026-10-09 |
| SC-06 | CI gates: typecheck, lint, format, test, build, publint + attw, size  | Done   | `b96a94f` | 2026-10-09 |
| SC-07 | Changeset-required gate on pull requests                              | Done   | `b96a94f` | 2026-10-09 |
| SC-08 | `size-limit` budgets declaring `import` (130 kB editor, 2 kB schema)  | Done   | `b96a94f` | 2026-10-09 |
| SC-09 | MIT LICENSE, CODE_OF_CONDUCT, CONTRIBUTING                            | Done   | `b96a94f` | 2026-10-09 |
| SC-10 | `docs/schema.md` written before any extension work (§12.7)            | Done   | `b96a94f` | 2026-10-09 |
| SC-11 | Toolchain pins recorded with their rationale                          | Done   | `30c432a` | 2026-10-09 |
| SC-12 | GitHub remote connected, `main` pushed and tracking                   | Done   | —         | 2026-10-09 |
| SC-13 | Playwright — moved to EC-20 on 2026-10-10; see F3                     | Moved  | —         | —          |
| SC-14 | npm scope registered and published (`0.0.2` on npm); SC exit proven   | Done   | `98fff4e` | 2026-10-11 |
| SC-15 | Issue templates done; Discussions enabled in repository settings (F4) | Done   | —         | 2026-10-11 |

## EC — Editing core (1½ weeks)

**Exit:** every node and mark can be created by keyboard alone, tables included,
and the JSON round-trips through a snapshot test. Proven headlessly against the
command API, with no chrome rendered.

| Id    | Task                                                                    | Status | Commit    | Completed  |
| ----- | ----------------------------------------------------------------------- | ------ | --------- | ---------- |
| EC-01 | Schema module — `SCHEMA_VERSION`, `createEmptyDocument`, struct. guard  | Done   | `b96a94f` | 2026-10-09 |
| EC-02 | `BlockleafNode` as a discriminated union over the real node set; F5     | Done   | `8e6a8c8` | 2026-10-11 |
| EC-03 | Full node and mark set per `docs/schema.md`                             | Done   | `32d55f2` | 2026-10-12 |
| EC-04 | Extension presets — `minimal` / `standard` beyond capped StarterKit     | Done   | `32d55f2` | 2026-10-12 |
| EC-05 | Stable block ids                                                        | Done   | `c15f81e` | 2026-10-12 |
| EC-06 | Markdown input rules                                                    | Done   | `00b273e` | 2026-10-12 |
| EC-07 | Keyboard shortcuts for every node and mark                              | Done   | `1243e38` | 2026-10-12 |
| EC-08 | Paste normalisation                                                     | Done   | `f42a550` | 2026-10-12 |
| EC-09 | Link `href` sanitisation — in the schema, never only in the UI          | Done   | `32d55f2` | 2026-10-12 |
| EC-10 | Schema snapshot test that fails loudly on an accidental shape change    | Done   | `c8bb06d` | 2026-10-12 |
| EC-11 | Table node set in the schema and `docs/schema.md`; no nesting           | Done   | `e19816e` | 2026-10-12 |
| EC-12 | `@tiptap/extension-table` — `TableKit`, +11.74 kB measured (F9)         | Done   | `e0d61c8` | 2026-10-12 |
| EC-13 | `insertTable` command **and** a keyboard path that needs no menu        | Done   | `8e6559d` | 2026-10-12 |
| EC-14 | Structure commands — add/delete row and column, toggle header, delete   | Done   | `880c0a9` | 2026-10-12 |
| EC-15 | Cell merge and split                                                    | Done   | `d350b3b` | 2026-10-12 |
| EC-16 | Tab, Shift-Tab and arrow navigation; resolve the list-indent key clash  | Done   | `550813e` | 2026-10-12 |
| EC-17 | Table paste from HTML, Google Docs and Word, normalised to the node set | Done   | `f05eaf2` | 2026-10-12 |
| EC-18 | Table document in the schema snapshot and the round-trip test           | Done   | `011304d` | 2026-10-12 |
| EC-19 | `@blockleaf/editor/validate` subpath — Zod schema, Zod as optional peer | Done   | `d9d74ec` | 2026-10-12 |
| EC-20 | Playwright harness and a smoke spec, ahead of table selection work      | Done   | `efbd920` | 2026-10-12 |

## CH — The chrome (2 weeks)

**Exit:** a stranger sits down, types `/`, and builds a document — a table in it
— without touching the mouse or reading a doc.

`src/ui/` is an empty placeholder today, existing only so the import boundary is
enforced from the first commit.

| Id    | Task                                                                     | Status | Commit    | Completed  |
| ----- | ------------------------------------------------------------------------ | ------ | --------- | ---------- |
| CH-01 | Slash menu backed by a command registry                                  | Done   | `d4ee34a` | 2026-10-12 |
| CH-02 | Bubble menu with a link editor — `extension-bubble-menu`, +6.16 kB (F11) | Done   | `e44eabb` | 2026-10-13 |
| CH-03 | Drag handle and block menu — hand-rolled, +1.83 kB (F12)                 | Done   | `7f1cbc8` | 2026-10-13 |
| CH-04 | Placeholder and trailing node — hand-rolled, +0.40 kB (F13)              | Done   | `5f8e57e` | 2026-10-13 |
| CH-05 | Keyboard-complete and axe-clean                                          | Done   | `5efe7d3` | 2026-10-13 |
| CH-06 | Slash menu "Table" item with a grid-size picker, calling EC-13           | Done   | `67a6702` | 2026-10-13 |
| CH-07 | In-table controls — row and column handles, calling EC-14 and EC-15      | Done   | `b40815c` | 2026-10-13 |
| CH-08 | Bubble menu, inside a table only, for cell-level actions                 | Done   | `d1f6727` | 2026-10-13 |

## MC — Media and code (1 week)

**Exit:** dragging a 5 MB image in works, shows progress, survives a mid-upload
navigation, and a failed upload is retryable. **Met** — `e2e/uploads.spec.ts`
drops real files in a browser and asserts each of the four.

Syntax highlighting ships from `@blockleaf/editor/code-block` rather than the
default build: it costs 16.53 kB and there were 15.37 kB left. See F14.

| Id    | Task                                                            | Status | Commit    | Completed  |
| ----- | --------------------------------------------------------------- | ------ | --------- | ---------- |
| MC-01 | Upload adapter interface (§4)                                   | Done   | `b6f7882` | 2026-10-13 |
| MC-02 | Drop, paste and picker entry points — +1.24 kB                  | Done   | `05657cb` | 2026-10-13 |
| MC-03 | Progress and abort — cancel and retry, +0.49 kB                 | Done   | `5fa4e4c` | 2026-10-13 |
| MC-04 | Image block with alt text and alignment — hand-rolled, +1.02 kB | Done   | `a114e5d` | 2026-10-13 |
| MC-05 | Code block — `lowlight`, curated grammars, opt-in subpath (F14) | Done   | `c004dfe` | 2026-10-13 |

## RD — Renderer + docs → public 0.1.0 (1½ weeks)

**Exit:** someone who has never seen the repo installs it from the docs alone
and renders stored JSON on a server.

The renderer is built on its own walker rather than `@tiptap/static-renderer`,
which nests marks in the opposite order to the editor and would have broken the
stylesheet both packages share. See F15.

User-facing documentation now lives in `apps/docs/content/docs/*.mdx` and is
published at `blockleaf.dev`; `docs/` keeps only the project's own records. The
site runs Fumadocs, which requires Tailwind — see F16 for why that does not
breach the no-CSS-framework rule.

RD-04 ships the site, the live demo and the pages that already existed. It is
deployed on Vercel and serving `blockleaf.dev`.

`RD-05` is done. The README describes the shipped state and now leads with the
demo GIF: a heading, a paragraph, a bullet list chosen from the slash menu, and
bold applied from the bubble menu. `scripts/record-demo.ts` records it —
Playwright drives the sandbox and `gifenc` encodes the frames — so
`pnpm demo:gif` regenerates the GIF when the chrome changes, rather than
someone re-recording it by hand. No ffmpeg and no system binary, so it runs
wherever the test suite does.

A third pass rebuilt the landing page on the brand prototype — a centred hero,
the editor panel with the real editor beside its stored JSON, the
why-Blockleaf cards and the npm packages section — and adopted the leaf mark
across the navbar, the favicon, the apple touch icon and the social card. The
mark ships as two cuts swapped in CSS rather than by reading the resolved
theme, which would flash the wrong one before hydration.

A later pass added the navbar (a Documentation dropdown, plus Examples and
Blog as placeholder pages), moved the live demo into three full-width tabs —
the editor, the renderer's output and the stored JSON — and switched the
install commands to `package-install`, which Fumadocs expands into npm, pnpm,
yarn and bun.

A second pass rebuilt the information architecture around four sidebar
sections — Introduction, Documentation, Integration and Resources — and
pinned the sidebar to the left edge of the window, which the Fumadocs grid
centres by default. It wrote what §6 was missing: `what-is-blockleaf`, the
comparison table, a fuller `getting-started`, the style guide with its
theming, Tailwind and shadcn/ui pages, and the two extension pages. Four live
examples replaced the `/examples` placeholder, the Fumadocs blog replaced the
`/blog` one and carries four posts, and `/changelog` and `/contributors` are
read from the GitHub API at build time. Social cards, canonicals, JSON-LD, a
sitemap and `robots.txt` are generated, and `llms.txt` and the Markdown
representations now cover the blog as well as the docs.

Two things from §6 are still unwritten: the recipes beyond those four
examples, and the migration guides from Novel and from plain Tiptap.
`fumadocs-page-history` would add
per-page contributors and change history, but it requires Node 24.14 and a
`satteri` peer dependency while this repository is pinned to 22.22.1, so
`/contributors` is repository-wide instead.

| Id    | Task                                                                   | Status      | Commit    | Completed  |
| ----- | ---------------------------------------------------------------------- | ----------- | --------- | ---------- |
| RD-01 | `@blockleaf/renderer` package                                          | Done        | `5da026d` | 2026-10-13 |
| RD-02 | Component overrides                                                    | Done        | `6d2770d` | 2026-10-13 |
| RD-03 | HTML-string and plain-text exports                                     | Done        | `a9c4af8` | 2026-10-13 |
| RD-04 | Fumadocs on Next.js in `apps/docs`, live demo                          | Done        | `ff4045a` | 2026-10-14 |
| RD-05 | README with a demo GIF                                                 | Done        | `dfe0b71` | 2026-10-19 |
| RD-06 | Dogfood in a real app (§10); target unnamed, F7                        | Not started | —         | —          |
| RD-07 | Table rendering — real `<table>`/`<thead>`, both React and HTML string | Done        | `b358752` | 2026-10-13 |

## HD — Hardening (1–2 weeks)

**Exit:** a 500-page document stays responsive; the editor is fully usable on a
phone.

`HD-01` widened the browser a11y suite from four surfaces to twelve — the
block menu, drag handle, table and its controls, row menu, callout, link
editor, upload placeholder and image joined the editor at rest, the slash
menu, the bubble menu and the grid picker. Two real findings came out of it
and are fixed: an uploaded image carried no `alt`, which makes a screen reader
announce the URL instead, and the block menu was a scroll container focusable
only in script, so its items below the fold could not be reached. Alt text now
comes from the upload adapter when it supplies one and from the file name
otherwise.

`HD-02` put every string the chrome renders into one typed label set on
`BlockleafEditor`, grouped by surface and merged a level at a time, so
overriding one group heading does not mean restating the others. `blockTypes`
names each block once — the slash menu's items and the block menu's "Turn
into" group both read it, so the two cannot drift apart. Each default registry
became a function of a label set, with the old `default*` arrays kept as those
functions called with English. A misspelled key is a compile error, which is
the whole reason the set is shaped rather than a flat key space.

`HD-04` found the editor's worst mobile defect by running the suite against
an emulated phone: the drag handle only ever appeared on `mousemove`, which a
touch device never fires, so every block action — turn into, move, duplicate,
delete — was unreachable. On a coarse pointer the handle now follows the caret
instead. A touch press on it also had to stop blurring the editor, which was
unmounting the handle under the finger before the click landed; mouse presses
are left alone, because preventing their default would stop `dragstart` too.
Targets grow to 44px under `@media (pointer: coarse)`.

A second Playwright project runs `e2e/touch.spec.ts` on a Pixel 7, because a
phone is not a narrow desktop. Still open there and belonging to `HD-08`: a
table wider than the screen, and the layout shift when the virtual keyboard
opens over a toolbar near the bottom of the viewport.

`HD-07` and `HD-08` closed both IOUs the earlier tasks wrote. Header cells now
carry `scope`, decided from the document's shape exactly as the renderer
decides it — the editor had been emitting a bare `<th>`, so a document
announced one way while it was edited and another once it was published. The
caret's cell is announced through a live region, counted with `TableMap` so a
merged cell reports the first column it really occupies. An empty header is
named rather than silent; axe still reports `empty-table-header` on it because
that rule checks visible text, so the scan excepts that one rule by name.

`HD-08` turned on a CSS detail worth keeping: `overflow-x` on the table
wrapper did nothing on its own. A grid or flex item defaults to
`min-width: auto`, so a 780px table pushed the _host's_ layout wider than the
screen and the wrapper inherited that width with nothing left to scroll. The
wrapper uses `contain: inline-size`, which keeps the table's width out of the
host's layout — the alternative was asking every consumer to set
`min-width: 0` on whatever box they put the editor in. The sandbox serves such
a document at `?wide`, because a stored `colwidth` cannot be typed.

`HD-05` was the first task here that had to measure before it could decide
anything, so it built `pnpm perf` first. The measurement found one thing, and
it was bad: a document that had never been through this editor — an import, a
migration, anything without block ids — took **137 seconds** to open at ten
thousand blocks. `UniqueID` assigns the missing ids inside ProseMirror, one
`setNodeMarkup` step per block on a single transaction, each step applied to
the document the one before it produced. Quadratic. Stamping them in one pass
over plain JSON before the document reaches ProseMirror took it to 2.3
seconds, and `withBlockIds` is exported so a bulk migration can do it at rest.

`onChange` was also serialising the whole document on every keystroke and
debouncing only the delivery, which is precisely what the debounce exists to
avoid; it now serialises inside the timer.

Two things the measurement ruled **out**, worth recording so nobody pays for
them twice. `UniqueID`'s per-transaction `oldState.doc.eq(newState.doc)` is a
deep comparison of the whole document and looked like the obvious remaining
cost — removing the extension entirely changed nothing measurable. The
workbench's JSON pane, which re-stringifies the document on every change, was
not it either. What is left is ProseMirror's own cost, about four milliseconds
per thousand blocks and linear, so virtualisation is not bought yet: it is
`HD-11`, and it wants evidence from someone working past ten thousand blocks
rather than caution.

`HD-06` put `examples/vite-spa` in the tree — a runnable app rather than
another snippet, because the thing worth showing only appears when the pieces
are together. It writes a document, stores it as JSON, reads it back with
`@blockleaf/renderer`, and builds its table of contents from `extractHeadings`
off that same JSON. Switch it to Read and there is no ProseMirror on the page
at all, which is the whole argument for storing a document rather than HTML.
`examples/*` joined the pnpm workspace, so the repository's own lint,
typecheck and build now cover it and a breaking change to either package
fails here first.

The table `<caption>` that `HD-07` also named is **not** done, and the reason
is worth recording. It would be stored content, the pre-`0.1.0` additive
exemption expired when `0.1.0` was published on 2026-10-18, and there is no
migration runner to hang a migration on: `withSchemaVersion` stamps the
current version onto a document without transforming it, so after a bump it
would relabel a version 1 document as version 2 and change nothing. That
machinery is `HD-09` and the caption is `HD-10`, in that order. Worth doing
soon rather than late: `@blockleaf/editor` had 1198 downloads across five
days last month, every one of them a publish day with nothing in between —
registry mirrors, not consumers. The schema is as cheap to change now as it
will ever be.

Three more gaps came out of reviewing that work rather than doing it, and are
written down here because the only other copy was a merged pull request body.

`HD-12` is **done**. `HD-08` taught the editor to contain a table wider than
the screen; `@blockleaf/renderer` emitted a bare `<table>`, so a published
page blew out its host's layout exactly as the editor used to — on the read
path, the one §1 argues is used a thousand times for every time a document is
written. Both targets now wrap a table identically in
`.blockleaf-table-scroll`, focusable and named, and the class is styled
unscoped on purpose: rendered output lands in whatever markup the host wrote,
and a table that only behaves when somebody remembered `.blockleaf-editor__content`
is a table that does not behave. Proven in a browser rather than asserted — a
900px published table inside a 428px box on a 500px viewport scrolls, stays in
the viewport, and leaves the page alone.

The renderer gained a `labels` option in the process. It had no user-facing
strings before this one, and hard-coding English while the editor has had a
full label set since `HD-02` would have made it the odd one out.

`HD-13`: `withBlockIds` fixed loading, not pasting. `UniqueID`'s
`transformPasted` strips ids from pasted content and `appendTransaction`
re-assigns them with the same `setNodeMarkup` loop, scoped to the pasted
range. Fifty blocks is nothing; ten thousand is the 137-second path again.
Fixing it here means fighting another extension for the same hook, so it may
belong upstream.

Fixed here (2026-11-22) without fighting for the hook. Two costs, both
quadratic: the `setNodeMarkup` loop, and a duplicate check that recounts the
range once per block. `PastedBlockIds` stamps ids onto the slice in
`transformPasted`, which runs after `UniqueID`'s because `UniqueID` sets
priority 10000, and does the duplicate check in one pass. Blockleaf's
`UniqueID` is Tiptap's with `filterTransaction` defaulting to skip pastes, a
default so `UniqueID.configure({ types })` keeps it. 5,000 blocks pasted in
Chrome: 20.5s before, 1.7s after. Both costs are still in Tiptap; reporting
them upstream is worth doing, not blocking.

Settled while recording these, so nobody re-opens it: `contain: inline-size`
has been in Safari since 16.0, Chrome since 105 and Firefox since 101. The
containment `HD-08` leans on is three years old and needs no fallback.

`open-flags.md` stays empty, correctly. None of these three is a decision
that blocks work — they are known defects with known fixes, which is what
this table is for.

| Id    | Task                                                                                      | Status      | Commit    | Completed  |
| ----- | ----------------------------------------------------------------------------------------- | ----------- | --------- | ---------- |
| HD-01 | Full accessibility pass                                                                   | Done        | `61d82a8` | 2026-10-20 |
| HD-02 | i18n via `labels`                                                                         | Done        | `52aa00f` | 2026-10-20 |
| HD-03 | Theming docs for the `--bl-*` custom properties                                           | Done        | `f7108af` | 2026-10-14 |
| HD-04 | Mobile and touch behaviour                                                                | Done        | `fe25a20` | 2026-10-20 |
| HD-05 | Large-document performance — 10k+ blocks measured, nothing quadratic                      | Done        | `dda1a78` | 2026-10-21 |
| HD-06 | `examples/vite-spa`                                                                       | Done        | `4734b38` | 2026-10-21 |
| HD-07 | Table a11y — header `scope`, announced cell position (caption → HD-10)                    | Done        | `316b929` | 2026-10-21 |
| HD-08 | Table on a narrow screen — overflow, touch, `colwidth` override                           | Done        | `316b929` | 2026-10-21 |
| HD-09 | A migration runner, so a `SCHEMA_VERSION` bump is survivable                              | Done        | `f55edd9` | 2026-11-20 |
| HD-10 | Table `<caption>` — a `figure` wrapper (`F20`), so no bump; shares its shape with `PA-20` | Done        | `80bd590` | 2026-11-20 |
| HD-11 | Virtualisation — only if someone past 10k blocks reports needing it                       | Not started | —         | —          |
| HD-12 | A wide table in `@blockleaf/renderer`, which wrapped one in nothing                       | Done        | `a52d2dc` | 2026-10-22 |
| HD-13 | Pasting a long document, which still takes the quadratic path                             | Done        | `f3b8165` | 2026-11-22 |
| HD-14 | Autofocus threw on Android, iOS and Safari, and `create` never fired — Tiptap 8546        | Done        | `729dae6` | 2026-11-08 |

## FC — Forward compatibility (½–1 week)

**Exit:** an editor built without the table extensions opens a document full
of tables, shows them as placeholders, saves, and the tables come back out
byte for byte.

Measured against the pinned ProseMirror on 2026-10-28 and re-checked through
the editor on 2026-11-07, because the surfaces do not fail the same way and
the differences decide the work. `nodeFromJSON` **throws** — `RangeError:
Unknown node type` for a node, `There is no mark type … in this schema` for a
mark — but Tiptap catches it: with `enableContentCheck` off, the editor logs
a console warning and opens an **empty document**, the valid blocks gone with
the unknown one. The paste path parses HTML instead and **silently drops**
what it does not recognise. The validator rejects the whole document, because
`blockNodeSchema` is a strict `z.union`. `@blockleaf/renderer` keeps an
unknown node's children and loses its wrapper, so a childless node renders as
nothing at all.

The empty document is the worst of these. A refused document leaves the
stored copy alone; an empty editor that still saves writes nothing over
something on the first keystroke, and nothing told the host.

Already-published versions cannot be fixed from here. The walk has to exist
in the version doing the reading, which is why this block runs before `PA`
rather than beside it.

| Id    | Task                                                                              | Status | Commit    | Completed  |
| ----- | --------------------------------------------------------------------------------- | ------ | --------- | ---------- |
| FC-01 | `onContentError` surfaced; a document the editor cannot read opens read-only      | Done   | `a8f517c` | 2026-11-08 |
| FC-02 | A newer `attrs.schemaVersion` joins the `incompatibleDocument` trigger; `'throw'` | Done   | `4344313` | 2026-11-11 |
| FC-03 | Unknown nodes and marks round-trip through a placeholder, byte for byte           | Done   | `cc7933e` | 2026-11-11 |
| FC-04 | Validator accepts unrecognised types; `schema.mdx` records the contract           | Done   | `f46ac4a` | 2026-11-11 |
| FC-05 | Renderer takes an `unknown` component override                                    | Done   | `70dcf8a` | 2026-11-11 |

`FC-01` depends on nothing — not on `HD-09`, not on the rest of the block. It
turns Tiptap's content check on, and when `defaultValue` fails it the editor
opens read-only whatever `editable` says, with `onChange` and
`onChangeImmediate` silent, so the empty fallback can never be saved over the
stored document. `onContentError` reports why. `incompatibleDocument` is the
override — `'readonly'` by default, `'discard'` to edit the empty document
and accept the loss — and it is live, so a host can flip it after a
confirmation. The lock is the package's job rather than the host's because
the safe move is the same for every host and needs nothing a host knows; the
override is where host knowledge comes in. See `F17`.

Two consequences of the check being on, both documented: `setContent` with
unreadable content throws rather than reporting, and a known block whose
children break the schema's content rules now fails too. Every document the
editor writes is valid, because ProseMirror enforces those rules on every
edit; the editor's unit and browser suites were run with the check on and
nothing locked.

The block ships as **one release** when `FC-05` lands. Changesets accumulate
on `main` until then and collapse into a single minor bump, so the release
carries the whole story — refusal, placeholder, validator and renderer
together — rather than a locked empty editor on its own.

## PA — Parity blocks and marks (3–4 weeks)

**Exit:** each addition is importable on its own, the base bundle is
unchanged without it, and the schema moved in planned batches with a
migration per batch.

Nothing here lands in the main entry. The core is at 147.46 kB of a 160 kB
budget, so every item below is a subpath or its own package, each with its
own `size-limit` entry declaring `import`. Five of the marks share
`./text-style` and two share `./toc`, because a subpath per feature is
release overhead with nothing to show for it.

The additive schema changes land in **one planned bump** — every `PA` and
`TB` change joins version 2 (decided 2026-11-24). Six bumps for six node types is
churn every host pays to follow, and the migration for a purely additive
change is the same work whether it runs once or six times.

`PA-01` needs no bump at all: `details` is already in `schema.ts`, in
`validate.ts` and in both renderer targets, and has no editor extension
behind it. `PA-18` and `PA-19` do not touch the stored shape either.

`PA-01` (2026-11-22): the schema never said where a toggle's title lives.
`F23` settles it — the first block is the title — so the stored shape stays
as documented, and the renderer now puts that block in `<summary>`. The
toggle's button sits where the drag handle is clamped when there is no
gutter, so it is drawn above the handle and covers the insert button beside
a toggle; with a gutter they never meet. The browser tests wait for the
editor's own selection after a click or a Home before the next key, because
a key sent straight after one sometimes acted on the old selection.

`PA-02` (2026-11-22): the first task of the version 2 batch, so it carries
the bump. A mention stores `{ id, label, kind }` (`F24`): the host's key,
the name at the time so the renderer needs no lookup, and an optional kind
so `@` people and `#` pages share one node. The picker asks the host itself
rather than through the suggestion plugin, which waits for an answer before
it shows anything; a slow lookup shows a loading line and a stale answer is
dropped. The HTML uses `data-mention-id`, because `data-id` is a block's.

`PA-03`, `PA-06`, `PA-07` (2026-11-23), one PR. Emoji store as plain text,
so they need nothing in the schema; the list (Emoji 14.0 and older, from
`unicode-emoji-json` and `emojilib`, generated by
`scripts/generate-emoji-data.ts`) is a lazy chunk, and the mention picker now
shares its list component. Subscript and superscript are marks that exclude
each other. Text alignment is the batch's one attribute on an existing node,
and an editor drops an attribute it does not know, so `textAlign` is in
every preset while its commands and menu stay in `./text-style` (`F25`). It
defaults to `undefined`, not `null`, so an unaligned block stores what it
stored in version 1, and `onChange` drops `undefined` attributes.

`PA-05` (2026-11-23): text colour is a `textColor` mark of its own, not an
attribute on a shared `textStyle` mark (`F26`), so `PA-10` and `PA-11` add
marks rather than attributes an older editor would drop. It stores a token;
the nine built in have light and dark values at 4.5:1 or better, and a host
token needs only its `--bl-text-<token>` property, since the output is
`style="color: var(--bl-text-<token>, currentColor)"`. The token is checked
before it reaches `style` in the editor, validator and both renderers.

`PA-10`, `PA-11`, `PA-22` (2026-11-23), one stack. Font family and size
are marks of their own like text colour (`F26`), and the three now share
one token-mark helper in the core and one radio-group component in the
chrome. Family tokens `sans`, `serif`, `mono` resolve through
`--bl-font-<token>`; size tokens `sm`, `lg`, `xl` through
`--bl-font-size-<token>`, in `em`. Background colour needed no new mark:
`highlight` has carried `color` since `0.1.0`, so it now holds a token,
resolved through `--bl-highlight-<token>` with the token itself as the
fallback, and a hex or `rgb()` stored before still renders. The colour panel
became "Color", with Text and Background groups; the font panel has Typeface
and Size. Each panel's groups are separate tab stops.

The media stack (2026-11-24): `PA-20` → `PA-21` → `PA-12` to `PA-14` →
`PA-24`, all in version 2 with no new bump (decided 2026-11-24: every `PA`
and `TB` change joins version 2). A figure now holds `(table | captionable)
caption`; `captionable` is a node group, so `./media` adds blocks to it
without the core naming them (`F28`), and the caption's own alignment is the
`textAlign` attribute every preset already carries. `./media` holds the
caption toolbar, the `video`, `audio` and `attachment` blocks (`F29`), a
toolbar for them, and resizing. Media sources are `https:` or relative and
never `data:`. Uploads go to the block for the file's type, and the default
`accept` follows what is loaded. The renderer draws all of it built in,
which took both its entries past 3 kB; both budgets are now 3.5 kB (`F29`).
Full width is `width: "full"` on `image` and `video`, and the handles are an
overlay, so an image keeps its markup (`F21`). The core is at 154.20 kB.

The embeds stack (2026-11-25): `PA-15` → `PA-16`, in version 2. `./embeds`
holds the `embed` block, a frame for YouTube, Vimeo, Loom, Spotify or
CodePen whose `src` must be a player address on a fixed list in the schema
(`F30`), and the `linkPreview` card, whose text is stored and which the host
fills in through `fetchLinkPreview` (`F31`). Both share the media toolbar,
the caption toolbar and resizing with `./media`. The slash menu gained an
address picker for both. The renderer draws both built in; both its budgets
are now 4.25 kB (decided 2026-11-25). The core is at 154.71 kB, and the
subpath adds 3.5 kB on top of it.

| Id    | Task                                                              | Ships as                       | Status | Commit    | Completed  |
| ----- | ----------------------------------------------------------------- | ------------------------------ | ------ | --------- | ---------- |
| PA-01 | `details` — the toggle block the schema already carries           | core                           | Done   | `c6149b6` | 2026-11-22 |
| PA-02 | Mentions                                                          | `./mentions`                   | Done   | `10a117b` | 2026-11-22 |
| PA-03 | Emoji                                                             | `./emoji`                      | Done   | `f4b8327` | 2026-11-23 |
| PA-04 | Math, block and inline                                            | `@blockleaf/math`              | Done   | `8479f86` | 2026-11-28 |
| PA-05 | Text colour                                                       | `./text-style`                 | Done   | `9cc3941` | 2026-11-23 |
| PA-06 | Text alignment                                                    | `./text-style`                 | Done   | `acbe2a0` | 2026-11-23 |
| PA-07 | Subscript and superscript                                         | `./text-style`                 | Done   | `897531e` | 2026-11-23 |
| PA-08 | Table of contents                                                 | `./toc`                        | Done   | `9dd7ece` | 2026-11-23 |
| PA-09 | Character and word count                                          | `./toc`                        | Done   | `280a25f` | 2026-11-23 |
| PA-10 | Font family, stored as a token                                    | `./text-style`                 | Done   | `b810f8e` | 2026-11-23 |
| PA-11 | Font size, stored as a token                                      | `./text-style`                 | Done   | `8ac43bd` | 2026-11-23 |
| PA-12 | Video, with `PA-20`'s caption built in                            | `./media`                      | Done   | `5a05f62` | 2026-11-24 |
| PA-13 | Audio, with `PA-20`'s caption built in                            | `./media`                      | Done   | `591902f` | 2026-11-24 |
| PA-14 | File attachment, with `PA-20`'s caption built in                  | `./media`                      | Done   | `2b04a32` | 2026-11-24 |
| PA-15 | Embeds — provider allowlist in the schema; caption included       | `./embeds`                     | Done   | `0ad1a1d` | 2026-11-25 |
| PA-16 | Link preview card, caption included                               | `./embeds`                     | Done   | `f413487` | 2026-11-25 |
| PA-17 | Columns                                                           | `./layout`                     | Done   | `42d47f3` | 2026-11-28 |
| PA-18 | Markdown export — a fourth target on the renderer's walker        | `@blockleaf/renderer/markdown` | Done   | `7cc92cd` | 2026-11-28 |
| PA-19 | Print stylesheet, so the browser can save a readable PDF          | `blockleaf.css`                | Done   | `2299442` | 2026-11-22 |
| PA-20 | `figure`/`figcaption` on `image` — caption and its own alignment  | core                           | Done   | `0f5095c` | 2026-11-24 |
| PA-21 | Caption chrome shared by every media and embed block              | `./media`, `./embeds`          | Done   | `6167d57` | 2026-11-24 |
| PA-22 | Background colour, a second bubble-menu action beside text colour | `./text-style`                 | Done   | `bcea22e` | 2026-11-23 |
| PA-23 | Block background colour                                           | core                           | Done   | `520c078` | 2026-11-27 |
| PA-24 | Resize handles and one-click full width, image and video          | `./media`                      | Done   | `a173335` | 2026-11-24 |

`PA-10` and `PA-11` store a token — `fontSize: "lg"` resolving through
`--bl-font-size-lg` — not a CSS value. A `14px` written into a document is
presentation stored in content: wrong on a phone, wrong under a host's theme,
wrong in the renderer, and a free-text style attribute is the same injection
shape the schema's `href` rule exists to close. See `F18`.

Amended 2027-01-01 (`F37`), before version 2 was released: `PA-11` now stores
a number of pixels (`ef5c874`), `PA-10` has twelve typefaces and the host
page's font by default (`64b5b7f`), and `PA-05`, `PA-22` and `PA-23` share 24
colours (`4813587`). `textStyles` on `BlockleafEditor` sets what each menu
offers. The image, media and caption toolbars lost the Font and Color buttons
they should never have had (`4315ff7`). The core is 182.15 kB of 183 kB, and
`./layout` is at its 63 kB limit.

`PA-15` carries the same rule: an `<iframe>` pointed at an arbitrary URL is
the risk `href` sanitising already guards against, so the provider allowlist
belongs in the schema.

`PA-17` is last in the block because it is the only item that fights existing
chrome — the drag handle and block menu both assume one vertical stack.

`PA-20` is the structural one. `image` is `atom: true` today — a leaf the
caret cannot enter — and a caption that can hold a link or an emphasis stops
it being one. That changes selection, the drag handle, the block menu and the
`HD-01` axe surfaces, which is why it is its own task and not a line in
`PA-12`. It also changes what the renderer emits, from a bare `<img>` to a
`<figure>`, so any host styling that targets the old output moves with it.
See `F20`.

A caption is **not** alt text and does not replace it. Alt text describes the
image for someone who cannot see it; a caption adds context for everyone, and
a screen reader reads both. Where they say the same thing it is announced
twice, so the docs page for `PA-20` has to say what each is for rather than
leaving hosts to guess.

Amended 2026-11-20 (`F20`): the caption lives in a `figure` wrapper beside the
block, not inside it, so `image` stays an atom and most of the paragraph above
no longer applies. The renderer still moves to a `<figure>` for a captioned image.

`PA-20`, `PA-21` and `HD-10` are one design, not three. A table caption and a
figure caption that store differently would put two caption mechanisms in one
schema, permanently. Whichever ships first sets the shape.

`PA-22` is mostly chrome: `highlight` already carries an optional `color`, so
a text background exists in the stored shape and has no menu. `PA-23` is the
schema-heavy one — a background on _every_ block is a new attribute
everywhere, and it overlaps the callout, which is already a block whose
purpose is being a coloured box.

Colours store a **token**, not a value, for the same reasons as `PA-10` and
`PA-11` and with one more: a hex that reads well on white is often unreadable
on dark. The precedent is already here — `callout` stores `tone`, not a
colour. See `F18`.

`PA-24` resizes **width only, with the aspect ratio locked**, plus a
full-width toggle, unless `F21` decides otherwise. Dragging a top or bottom
edge means either distorting the picture or cropping it; the first is almost
never wanted and the second is a different feature with its own stored shape.
Full width is a named value rather than a pixel count, because a number
measured on the author's screen is wrong on everyone else's.

## TB — Tables (2–3 weeks)

**Exit:** a column can be resized, a row or column moved, a cell aligned and
coloured, and a whole row formatted in one go, from a mouse, from the
keyboard and from a touch screen alike; a table that stores none of it looks
as it did before the block, apart from its default width.

The table has had its own rules since `EC`: `CH` calls `EC`, and every
feature has a keyboard path that owes nothing to the chrome. This block
extends the table under those same rules, first to the set of features a
Notion-style editor's table is expected to have, then to what a spreadsheet
user reaches for in a document: alignment, one format across a whole row,
equal widths back in one click.

It sits after `PA` rather than after `FC` on purpose. `PA-06` gives a cell
its horizontal alignment, because it is a paragraph attribute and a cell
holds paragraphs, and `TB-05` applies it across a selection. `PA-23` sets the
token precedent a cell background follows. And `HD-09` has landed by then, so
the block's stored additions are one planned bump rather than three rushed
ones.

Unlike `PA`, this block lands beside the table that is already in the main
entry; a subpath for one feature of a block the core ships would be a strange
shape. Each row is measured before it lands, against the 160 kB budget, and
anything that does not fit ships as a subpath after all.

| Id    | Task                                                                                       | Status | Commit    | Completed  |
| ----- | ------------------------------------------------------------------------------------------ | ------ | --------- | ---------- |
| TB-01 | Column resize by drag, writing the `colwidth` the schema already stores (`F22`)            | Done   | `94b0ebf` | 2026-12-09 |
| TB-02 | Move a row or column, from the handles and from the keyboard                               | Done   | `860391b` | 2026-12-09 |
| TB-03 | Add a column or a row from the table's right and bottom edges, one tap, no menu            | Done   | `82d0e85` | 2026-12-09 |
| TB-04 | Cell background, stored as a `backgroundColor` token, as blocks store it                   | Done   | `e880022` | 2026-12-11 |
| TB-05 | Vertical and horizontal alignment, for a cell or across selected rows and columns          | Done   | `a469ef7` | 2026-12-11 |
| TB-06 | Bubble menu on a cell selection — one format applied to every cell in a row or column      | Done   | `8f88972` | 2026-12-11 |
| TB-07 | Equal column widths restored in one command, after any column was resized                  | Done   | `228b636` | 2026-12-09 |
| TB-08 | Table width follows its columns, with a named full width; the renderer matches             | Done   | `b496bc1` | 2026-12-11 |
| TB-09 | Renderer: a wide table scrolls by touch, trackpad, wheel and keyboard, proven in a browser | Done   | `843bfd2` | 2026-12-15 |

`TB-01` changes nothing in the stored shape. `colwidth` has been in the
schema since `EC-11`, `@blockleaf/renderer` has honoured it since `RD-07`,
and since `HD-08` and `HD-12` a table wider than its container scrolls inside
its wrapper in both. `F22` records the reversal of the plan's v0.1 note that
resizing would not be persisted.

**Built (2026-12-09).** One assumption above was wrong. prosemirror-tables'
`columnResizing` listens for `mousedown` and `mousemove` only, so it has no
touch path to reuse. So `TB-01` is its own plugin on pointer events
(`TableResize`, in `src/core/table-resize.ts`): one drag path for mouse, pen
and touch. A mouse gets the handle on the hovered edge; a coarse pointer gets
it on the caret's column, 44px wide with a grip, as the block handle follows
the caret (`HD-04`). The keyboard path is `Alt-Shift-ArrowLeft` /
`Alt-Shift-ArrowRight`, a tenth of the page per press, the same keys and step
as `PA-24`'s media resize; the column menu was not needed once touch could
drag. `Escape` cancels a drag; the minimum is 48px. Resizing works as in a
spreadsheet (decided 2026-12-09, after review): the first resize stores every
column's drawn width, so only the resized column moves and the table grows or
shrinks. Storing only the dragged column, as prosemirror-tables does, made the
unstored columns absorb the difference.

It first shipped as a `./table` subpath, because the core had 0.54 kB left of
160 kB. Measured, resizing costs 1.74 kB on top of the core, so the ceiling
moved to 170 kB and it went into the `standard` preset in the same PR
(`F35`, decided 2026-12-09). Every later `TB` row lands in the core too. The
renderer gained two fixes so it draws what the editor draws: a stored `0`
(prosemirror-tables' "no width" for one column of a spanning cell) is no
width, and a table whose columns all have a width is exactly that wide, as
Tiptap's table view sets it.

**Built (2026-12-09): `TB-02`, `TB-03`, `TB-07`.** One PR, a commit each,
all in the core as `F35` decided, measured row by row: `TB-02` 1.96 kB,
`TB-03` 0.75 kB, `TB-07` 0.23 kB, 164.12 kB in all. The commands live in
`TableCommands` (`src/core/table-commands.ts`): `moveRowTo`, `moveColumnTo`,
`addRowAtEnd`, `addColumnAtEnd` and `equalColumnWidths`. Moving uses
prosemirror-tables' own `moveTableRow` and `moveTableColumn`, which refuse a
move across a merged cell, so the menus leave it out there. The handles
drag: past 4px a press becomes a drag with a drop line, a plain click still
opens the menu, and `Escape` cancels. The keyboard path is the menus, which
`Mod-Alt-R` and `Mod-Alt-C` already open; no new shortcut was needed. "Move
column left" follows the screen in a right-to-left table. The edge strips
follow the mouse on any table, not only the caret's, and keep the caret
where it was; on a coarse pointer they follow the caret and are 44px. A new
column in a table whose columns all have widths takes its neighbour's, as a
spreadsheet would. `TB-07` found a Tiptap bug: its table view sets a
`<col>`'s width when a column gains one but never clears it, so equal
widths, and an undone resize, stayed drawn at the old width. `TableResize`
now clears the stale `<col>` widths of the caret's table after a change.

`TB-03` is the edge affordance: a strip down the table's right side adds a
column, a strip along its bottom adds a row, and the corner where they meet
shows both. They appear while the pointer is over the table and, on a phone,
while the caret is in it. `TB-02` and `TB-03` are commands plus chrome with
no stored change, and so is `TB-06`: a drag across cells or a tap on a row
or column handle makes a cell selection, the bubble menu opens on it, and a
mark applied there lands in every cell of it. `TB-07` writes `colwidth` back
to `null` on every cell, so the table returns to equal columns.

`TB-08` changes a default. A table today is as wide as its container however
few columns it has. After this row a column has a default width, a token
resolving through a `--bl-*` property; a table is the sum of its columns;
each added column makes it wider; and once it is wider than the container it
scrolls. Full width is a named value stored on the table, the shape `F21`
chose for images rather than a pixel count measured on the author's screen,
and the toggle is offered only while the table is narrower than its
container, because a scrolling table is already as wide as it can be. The
renderer changes in the same release, so a document reads as it edits, and
the changeset says plainly that an existing table with no stored widths will
render narrower than it did.

`TB-09` mostly proves what `HD-08` and `HD-12` built: the wrapper is a native
`overflow-x: auto` region, so a finger or a trackpad scrolls it already. What
the row adds is dragging the table sideways with a mouse, and a browser test
on the emulated phone against the renderer's output rather than the editor's.

**Built (2026-12-15).** Mouse drag was dropped (decided 2026-12-15). The
renderer has no runtime script: its React output has no hooks and its HTML
output is a string, so drag would have been its first client-side code. And on
a read view a mouse drag over a table usually means selecting text to copy.
Touch, trackpad, the scrollbar, Shift and the wheel, and the keyboard already
scroll the wrapper natively, so `TB-09` became proof only.
`e2e/renderer-table-scroll.spec.ts` opens `?wide` in the Renderer tab at a
500px window and checks the table scrolls inside its box without widening the
page, and that a sideways wheel, Shift and the wheel, and `ArrowRight` on the
focused region each move it. `touch.spec.ts` swipes it with raw CDP touch
events on the emulated Pixel 7, because `Input.synthesizeScrollGesture` with a
touch source did not scroll there. All five fail with the wrapper's
`overflow-x` and `contain` removed.

Three rows touch the schema, and they land in **one** bump with the migration
in the same PR under `SG-04`. `TB-04` adds `tone` on `tableCell` and
`tableHeader`, the token shape `callout` stores and `PA-23` extends to every
block. `TB-05` adds a vertical alignment token on the same two nodes, while
horizontal alignment is `PA-06`'s paragraph attribute applied to every
paragraph in the selected cells. `TB-08` adds the table's named width.

Rows for the requirements not yet decided are added once they are written
down; the ids from `TB-10` are reserved for them.

`UX-05` stays where it is. That is the design pass over the table's grips,
selection and menus, and this block gives it more to design.

## OP — Optional packages (ongoing)

**Exit:** each is additive — removing it changes nothing in the base bundle.

| Id    | Task                                                                               | Status      | Commit | Completed |
| ----- | ---------------------------------------------------------------------------------- | ----------- | ------ | --------- |
| OP-01 | `@blockleaf/collab` — Yjs plus a provider adapter                                  | Not started | —      | —         |
| OP-02 | `@blockleaf/ai` — streaming adapter, no bundled provider                           | Not started | —      | —         |
| OP-03 | `@blockleaf/convert` — markdown import; export is `PA-18`                          | Not started | —      | —         |
| OP-04 | Comments — the mark plus a `ThreadStore` the host implements; mentions are `PA-02` | Not started | —      | —         |

## UX — Design and motion (2–3 weeks)

**Exit:** the refreshed surfaces are still axe-clean, every animation stops
under `prefers-reduced-motion`, nothing gained an `!important` or a hardcoded
colour, and a screenshot suite fails if any of it silently changes.

Runs after `OP` on purpose. Refining blocks that do not exist yet is work
thrown away, and a motion language is easier to set once across every surface
than to retrofit onto each of them.

Motion is CSS, not a library — see `F19`. An animation package costs tens of
kilobytes against a budget with twelve to spare, which is the same trade
§11 refuses everywhere else.

`UX-01` comes first and is not a formality. Every animation in this block
needs a path that does not run, and writing that rule once at the start is
cheaper than auditing twelve surfaces for it at the end.

| Id    | Task                                                                                        | Status      | Commit | Completed |
| ----- | ------------------------------------------------------------------------------------------- | ----------- | ------ | --------- |
| UX-01 | Motion tokens (`--bl-duration-*`, `--bl-ease-*`) and a global `prefers-reduced-motion` rule | Not started | —      | —         |
| UX-02 | Slash menu, bubble menu and block menu — open, close, selection                             | Not started | —      | —         |
| UX-03 | Drag handle, drop indicator, and the dragged block's own feedback                           | Not started | —      | —         |
| UX-04 | Callout, toggle, code block and task list designs                                           | Not started | —      | —         |
| UX-05 | Table — grips, cell selection, row and column menus                                         | Not started | —      | —         |
| UX-06 | Media — selection, resize, upload progress, failed upload                                   | Not started | —      | —         |
| UX-07 | Empty, loading and placeholder states, the `FC-03` unknown block included                   | Not started | —      | —         |
| UX-08 | Focus and selection treatment, consistent across every block                                | Not started | —      | —         |
| UX-09 | `@blockleaf/renderer` read view, and the `PA-19` print stylesheet with it                   | Not started | —      | —         |
| UX-10 | Dark mode and contrast pass over everything the block touched                               | Not started | —      | —         |
| UX-11 | Playwright screenshot tests, so a refresh cannot regress silently                           | Not started | —      | —         |
| UX-12 | Re-run the twelve-surface axe suite from `HD-01`                                            | Not started | —      | —         |

`UX-09` is the one most easily skipped and the hardest to justify skipping.
Content is read far more often than it is written, and the read view has had
no design attention at all.

## EX — Conversion and export (ongoing)

**Exit:** a document survives a round trip through each supported format
without losing a node the format can represent.

Planned, and coming after `UX`. The cheap half of conversion ships in
`PA-18` and `PA-19`, and what is left is the expensive half.

| Id    | Task                 | Ships as                     | Status      | Commit | Completed |
| ----- | -------------------- | ---------------------------- | ----------- | ------ | --------- |
| EX-01 | Word export          | `@blockleaf/convert`         | Not started | —      | —         |
| EX-02 | Word import          | `@blockleaf/convert`         | Not started | —      | —         |
| EX-03 | PDF at full fidelity | a docs recipe, not a package | Not started | —      | —         |
| EX-04 | Version history      | `@blockleaf/collab`          | Not started | —      | —         |

`EX-03` ships no code. A headless browser over `@blockleaf/renderer`'s HTML
output is a page in the docs; `PA-19` covers the common case with a print
stylesheet and no dependency at all.

## V1 — 1.0

| Id    | Task                                          | Status      | Commit | Completed |
| ----- | --------------------------------------------- | ----------- | ------ | --------- |
| V1-01 | Schema frozen with a written stability policy | Not started | —      | —         |
| V1-02 | Migration path documented                     | Not started | —      | —         |
| V1-03 | Two or more real apps in production on it     | Not started | —      | —         |

---

## SG — Standing guards

Not block work — these hold across every phase.

| Id    | Guard                                                           | Status | Commit    | Completed  |
| ----- | --------------------------------------------------------------- | ------ | --------- | ---------- |
| SG-01 | `size-limit` enforced in CI — 160 kB editor, 2 kB schema (F10)  | Done   | `b96a94f` | 2026-10-09 |
| SG-02 | Tiptap pinned to exact `3.31.4`                                 | Done   | `b96a94f` | 2026-10-09 |
| SG-03 | Scheduled CI job building against Tiptap `@latest` (§11, F8)    | Done   | —         | 2026-10-10 |
| SG-04 | A migration shipped in the same PR as any `SCHEMA_VERSION` bump | Done   | `4fac212` | 2026-11-20 |
| SG-05 | Live docs site builds only on a release commit                  | Done   | `c4c8d83` | 2026-11-19 |

`SG-05` exists because `apps/docs` builds against the workspace packages, not
npm, so that docs can ship in the same PR as the feature and the site catches
a breaking change first. The cost was that `blockleaf.dev` went live on every
push to `main` and could document a feature nobody could install yet.
`apps/docs/vercel.json` now runs `scripts/vercel-ignore-build.sh` as Vercel's
ignored build step: previews always build, and production builds only on a
commit that changes a package `CHANGELOG.md` — the merge of the Changesets
release PR. A docs-only fix waits for the next release unless it is
redeployed by hand from the Vercel dashboard.
