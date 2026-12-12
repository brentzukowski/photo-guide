# Next steps

**Current state (12 Dec 2026):** v0.5.0 (progress grid, item 4) is built and waiting for Brent's OK in a pull request. v0.4.0 was merged 12 Dec. Next build: item 5, the open tests list.

## Build order

One item per chat. Sizes: S = small, M = medium, L = large.

| # | Item | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| 1 | Project setup: docs, plan, hand-test Sheet | S | Opus, medium | Done 11 Dec |
| 2 | Test structure: samples and stages; guide editor `#` stage lines and `*` optional shots; new names and sample subfolders; old tests and guides still open | L | Opus, high | Done 12 Dec (v0.3.0) |
| 3 | Defect button with editable quick-pick names (remembered typed names, most used on top) and optional note, filed under current sample and stage | M | Opus, medium | Done 12 Dec (v0.4.0) |
| 4 | Progress grid: samples × stages, jump to any shot, warning before finishing with required shots missing | M | Opus, medium | Done 12 Dec (v0.5.0) |
| 5 | Open tests list on the home screen with progress | S | Opus, medium | No |
| 6 | Share guides as a file (export and import, shown before it is added) | S | Opus, medium | No |
| 7 | Tidy: README for the new features, remove the IT section, shooting-screen polish from Brent's notes | S | Sonnet, medium | Yes: his notes from real use |
| 8 | Next feature from `later.md`, chosen by Brent (repeat blocks, PDF photo sheet or label scan are the likely ones) | M | Opus, medium | Yes: his pick |

## Waiting on Brent

1. OK (or changes) for the v0.5.0 pull request.
2. Hand tests in the hand-test Sheet, including the new v0.5.0 rows.
3. Confirm D27 (Claude's calls on the grid): optional shots are not "needed", and after a jumped shot the guide carries on in its normal order.
4. Note anything that annoyed him in real use; it feeds item 7.

## Hand tests

Sheet: [Photo Guide hand test](https://claude.ai/artifact/PpzP5jtMAKraA6fSkdJfuM). Each build adds its rows there.

## Parked

- Native Android app: only if the web app falls short on photo quality or saving. Public default: web app.

## Done (newest first)

- 2026-12-12: v0.5.0, progress grid (item 4).
- 2026-12-12: v0.4.0, Defect button with quick-pick names (item 3).
- 2026-12-12: v0.3.0, samples and stages (item 2).
- 2026-12-11: project setup (docs, plan, hand-test Sheet).
- 2026-12-03: v0.2.0, name-each-photo mode with optional note.
