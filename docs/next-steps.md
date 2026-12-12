# Next steps

**Current state (12 Dec 2026):** v0.9.0 (redesign step R3: grid, guide editor, Setup) is built and waiting for Brent's OK in a pull request. v0.7.0 (R1) and v0.8.0 (R2) were merged 12 Dec and are live. Next build: item 6, share guides as a file.

## Redesign (Brent's pivot, 12 Dec: look, flow and usability first)

Mockup of the four main screens: [Photo Guide redesign proposal](https://claude.ai/artifact/Gupqo9THbQ9ymwhaAKKoap). Brent said "run it" on the recommendations (D29 to D32). One step per chat.

| # | Step | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| R1 | Shooting screen (big Defect button, More menu, tag opens grid, saved bar) and one-tap defect sheet | M | Fable, high | Done 12 Dec (v0.7.0) |
| R2 | Home (open tests as tags on top, finished tests below, one New test button opening the start form; camera choice and guides behind a Setup button) and review (thumbnails grouped by sample and stage, export buttons fixed at the bottom, Finish and Delete in a More menu) | M | Opus, medium | Done 12 Dec (v0.8.0) |
| R3 | Progress grid and guide editor in the same look; a live preview of the guide as it is typed; Setup screen (guides, defect names, camera) | M | Opus, medium | Built 12 Dec (v0.9.0), PR waiting for OK |

## Build order (items 6 to 8 follow the redesign)

One item per chat. Sizes: S = small, M = medium, L = large.

| # | Item | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| 1 | Project setup: docs, plan, hand-test Sheet | S | Opus, medium | Done 11 Dec |
| 2 | Test structure: samples and stages; guide editor `#` stage lines and `*` optional shots; new names and sample subfolders; old tests and guides still open | L | Opus, high | Done 12 Dec (v0.3.0) |
| 3 | Defect button with editable quick-pick names (remembered typed names, most used on top) and optional note, filed under current sample and stage | M | Opus, medium | Done 12 Dec (v0.4.0) |
| 4 | Progress grid: samples × stages, jump to any shot, warning before finishing with required shots missing | M | Opus, medium | Done 12 Dec (v0.5.0) |
| 5 | Open tests list on the home screen with progress | S | Opus, medium | Done 12 Dec (v0.6.0) |
| 6 | Share guides as a file (export and import, shown before it is added) | S | Opus, medium | No |
| 7 | Tidy: README for the new features, remove the IT section, shooting-screen polish from Brent's notes | S | Sonnet, medium | Yes: his notes from real use |
| 8 | Next feature from `later.md`, chosen by Brent (repeat blocks, PDF photo sheet or label scan are the likely ones) | M | Opus, medium | Yes: his pick |

## Waiting on Brent

1. OK (or changes) for the v0.9.0 pull request (R3: grid, guide editor, Setup).
2. Hand tests in the hand-test Sheet, including the v0.7.0 to v0.9.0 rows (how the new screens feel on the phone).
3. Confirm D30 extras and D32 (R1), D33 (R2) and D34 (R3): Claude's calls.
4. Confirm D28 (Claude's call): starting a new test keeps the open one open, with no question; tests are finished from the open tests list or review.
5. Note anything that annoyed him in real use; it feeds item 7.

## Hand tests

Sheet: [Photo Guide hand test](https://claude.ai/artifact/PpzP5jtMAKraA6fSkdJfuM). Each build adds its rows there.

## Parked

- Native Android app: only if the web app falls short on photo quality or saving. Public default: web app.

## Done (newest first)

- 2026-12-12: v0.9.0, redesign step R3: progress grid, guide editor with live preview, Setup screen (PR waiting for OK).
- 2026-12-12: v0.8.0, redesign step R2: home and review screens.
- 2026-12-12: v0.7.0, redesign step R1: shooting screen and one-tap defect sheet.
- 2026-12-12: v0.6.0, open tests list (item 5).
- 2026-12-12: v0.5.0, progress grid (item 4).
- 2026-12-12: v0.4.0, Defect button with quick-pick names (item 3).
