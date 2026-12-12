# Next steps

**Current state (11 Dec 2026):** web app v0.2.0 is live and Brent has used it on real tests. Project set up
(rules, plan, decisions, hand-test Sheet). Next build: item 2.

## Build order

One item per chat. Sizes: S = small, M = medium, L = large.

| # | Item | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| 1 | Project setup: docs, plan, hand-test Sheet | S | Opus, medium | Done 11 Dec |
| 2 | Test structure: samples and stages; guide editor `#` stage lines and `*` optional shots; new names and sample subfolders; old tests and guides still open | L | Opus, high | Yes: OK D16 and plan questions 1 and 2 first (D19 OKed) |
| 3 | Defect button with editable quick-pick names and optional note, filed under current sample and stage | M | Opus, medium | Yes: plan question 3 (starter names) |
| 4 | Progress grid: samples × stages, jump to any shot, warning before finishing with required shots missing | M | Opus, medium | No |
| 5 | Open tests list on the home screen with progress | S | Opus, medium | No |
| 6 | Share guides as a file (export and import, shown before it is added) | S | Opus, medium | No |
| 7 | Tidy: README for the new features, remove the IT section, shooting-screen polish from Brent's notes | S | Sonnet, medium | Yes: his notes from real use |
| 8 | Next feature from `later.md`, chosen by Brent (repeat blocks, PDF photo sheet or label scan are the likely ones) | M | Opus, medium | Yes: his pick |

## Waiting on Brent

1. OK or change the plan's design and open questions in `full-app-plan.md` (D16, D17).
2. Hand tests H1 to H5 in the hand-test Sheet, for anything he has not checked yet on real use.
3. Note anything that annoyed him in real use; it feeds items 2 and 7.

## Hand tests

Sheet: [Photo Guide hand test](https://claude.ai/artifact/PpzP5jtMAKraA6fSkdJfuM). Each build adds its rows there.

## Parked

- Native Android app: only if the web app falls short on photo quality or saving. Public default: web app.

## Done (newest first)

- 2026-12-11: project setup (docs, plan, hand-test Sheet).
- 2026-12-03: v0.2.0, name-each-photo mode with optional note.
- 2026-12-03: proof v0.1.0 built, tested and uploaded.
