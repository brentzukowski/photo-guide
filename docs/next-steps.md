# Next steps

**Current state (12 Dec 2026):** v0.11.0 is the latest version: build items 1 to 6, the redesign (R1 to R3) and the audit's safety fixes (F2) are done. Next: F3 (one small flow change, needs Brent's yes), then item 7.

This is the only place the current state is kept (rule 15). The latest version number is the top entry of `CHANGELOG.md`.

## Audit fixes (12 Dec 2026)

Report: [Photo Guide audit, 12 Dec 2026](https://claude.ai/artifact/BRVToBk1XqmXswjV5wrNL5). Brent chose "docs first, then safety fixes" (D36).

| # | Step | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| F1 | Docs tidy: one place for the current state, rule 15, open decisions list, README and plan brought up to date, test setup written down | S | Sonnet, medium | Done 12 Dec |
| F2 | Safety build (v0.11.0): A1, A3, A4, A6, A9, A10, A11, S3, S4, plus A2 and A5 built as recommended after Brent's "Proceed" (D37, to confirm) | M | Opus, medium | Done 12 Dec |
| F3 | Warning on the New test screen for test IDs that differ only by capitals (A7) | S | Sonnet, medium | Yes: his yes or no |

## Build order

One item per chat. Sizes: S = small, M = medium, L = large. Items 1 to 6 and redesign steps R1 to R3 are done; the changelog has the detail.

| # | Item | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| 7 | Tidy: shooting-screen polish from Brent's notes; drop "Proof" from the home screen and README title if he agrees | S | Sonnet, medium | Yes: his notes from real use |
| 8 | Next feature from `later.md`, chosen by Brent (repeat blocks, PDF photo sheet or label scan are the likely ones) | M | Opus, medium | Yes: his pick |

## Waiting on Brent

1. Two GitHub settings only he can change: a rule that `main` only takes pull requests (audit S1), and "Keep my email addresses private" so merges stop showing his email (S2). Optional: "Automatically delete head branches" (S5).
2. Confirm D37 (A2 and A5, built in v0.11.0 on the audit's recommendation), and yes or no on A7 (step F3 above).
3. Decisions with no clear yes yet: see "Open decisions" at the top of `decisions.md`. The 11 older ones can be confirmed in one go; D28, D30 extras, D32 to D35 after trying v0.7.0 to v0.10.0 on the phone.
4. Hand tests in the hand-test Sheet, including the v0.7.0 to v0.11.0 rows.
5. Note anything that annoyed him in real use; it feeds item 7.

## Hand tests

Sheet: [Photo Guide hand test](https://claude.ai/artifact/PpzP5jtMAKraA6fSkdJfuM). Each build adds its rows there.

## Parked

- Native Android app: only if the web app falls short on photo quality or saving. Public default: web app.

## Done (newest first)

- 2026-12-12: v0.11.0, safety fixes from the audit (F2).
- 2026-12-12: docs tidy after the audit (F1), no app change.
- 2026-12-12: v0.10.0, share guides as a file (item 6).
- 2026-12-12: v0.9.0, redesign step R3: progress grid, guide editor with live preview, Setup screen.
- 2026-12-12: v0.8.0, redesign step R2: home and review screens.
- 2026-12-12: v0.7.0, redesign step R1: shooting screen and one-tap defect sheet.
