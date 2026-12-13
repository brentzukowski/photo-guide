# Next steps

**Current state (13 Dec 2026):** v0.18.0 is the latest version: build items 1 to 6, the redesign (R1 to R3), the audit's safety fixes (F2), weekend features W1 to W4 (backup folder, Send to Drive, ghost overlay, before/after image, both in "No guide" mode) W5 (photo markup, on every photo from v0.16.1) W6 (photo stamp, v0.17.0) and copy a test's setup (v0.18.0) are done. Next: item 7 (the rest of the polish, including dropping "Proof" from the home screen if he agrees) from Brent's notes after trying the weekend features, then F3 and item 8 when he has answered them.

This is the only place the current state is kept (rule 15). The latest version number is the top entry of `CHANGELOG.md`.

## Audit fixes (12 Dec 2026)

Report: [Photo Guide audit, 12 Dec 2026](https://claude.ai/artifact/BRVToBk1XqmXswjV5wrNL5). Brent chose "docs first, then safety fixes" (D36).

| # | Step | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| F1 | Docs tidy: one place for the current state, rule 15, open decisions list, README and plan brought up to date, test setup written down | S | Sonnet, medium | Done 12 Dec |
| F2 | Safety build (v0.11.0): A1, A3, A4, A6, A9, A10, A11, S3, S4, plus A2 and A5 built as recommended after Brent's "Proceed" (D37, to confirm) | M | Opus, medium | Done 12 Dec |
| F3 | Warning on the New test screen for test IDs that differ only by capitals (A7) | S | Sonnet, medium | Yes: his yes or no |

## Weekend features (12 Dec 2026)

From the 12 Dec brainstorm. Brent's answers: photos end up in his personal Google Drive; reports place photos one by one; before/after pairs are used. One item per chat, polish passes between.

| # | Item | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| W1 | Backup folder (each photo copied to a phone folder as it is taken) and Send to Drive through the share menu (v0.12.0) | M | Opus, medium | Done 12 Dec |
| W2 | Ghost overlay: faded "before" photo over the live camera to line up the "after" shot (v0.13.0) | M | Opus, medium | Done 12 Dec |
| W3 | Before/after side-by-side image for reports, made from an after photo in Review (v0.14.0) | M | Opus, medium | Done 12 Dec |
| W4 | Ghost overlay and before/after image in "No guide" mode (v0.15.0, D43, D44) | M | Opus, medium | Done 12 Dec |
| W5 | Defect photo markup: arrow, oval, pen and Undo on a `_marked` copy (v0.16.0, D45) | M | Opus, medium | Done 13 Dec |
| W6 | Photo stamp: test ID, shot and time on a `_stamped` copy, adjustable look in Setup, on or off per photo (v0.17.0, D46) | M | Opus, medium | Done 13 Dec |

## Build order

One item per chat. Sizes: S = small, M = medium, L = large. Items 1 to 6 and redesign steps R1 to R3 are done; the changelog has the detail.

| # | Item | Size | Model + effort | Waits on Brent? |
|---|------|------|----------------|-----------------|
| 7 | Tidy: shooting-screen polish from Brent's notes; drop "Proof" from the home screen and README title if he agrees | S | Sonnet, medium | Yes: his notes from real use |
| 8 | Next feature from `later.md`, chosen by Brent (repeat blocks, PDF photo sheet or label scan are the likely ones) | M | Opus, medium | Yes: his pick |

## Waiting on Brent

1. Two GitHub settings only he can change: a rule that `main` only takes pull requests (audit S1), and "Keep my email addresses private" so merges stop showing his email (S2). Optional: "Automatically delete head branches" (S5).
2. Confirm D37 (A2 and A5, built in v0.11.0 on the audit's recommendation), and yes or no on A7 (step F3 above).
3. Try the backup folder and Send to Drive on the phone (hand tests H32 to H35), then confirm D39 and D40. Try the ghost overlay (hand tests H36 to H38) and confirm D41, including the small show/hide button on the camera view (rule 11). Try the before/after image (hand tests H39 to H41) and confirm D42: the `_vs_PRE` name, and that it is made on demand in Review and not added to exports. Say if tapping once per 10 photos is too many: a Google sign-in route would send a whole test in one tap and keep sample folders, but needs a free Google Cloud project set up by Brent.
4. Try the ghost and before/after image in "No guide" mode (hand tests H42 to H44) and confirm D44 (no pair kept when the ghost is hidden; a pick in Review is kept).
5. Try defect markup on the phone (hand tests H45 to H47) and confirm D45: the marked copy also in Zip and as its own photo-log row.
6. Try the photo stamp on the phone (hand tests H48 to H50): is 3% text readable in a report, and is the 60% box right? Confirm D46.
7. Try Copy setup on the phone (hand tests H51 and H52) and confirm D47.
8. Decisions with no clear yes yet: see "Open decisions" at the top of `decisions.md`. The 11 older ones can be confirmed in one go; D28, D30 extras, D32 to D35 after trying v0.7.0 to v0.10.0 on the phone.
9. Hand tests in the hand-test Sheet, including the v0.7.0 to v0.18.0 rows.
10. Note anything that annoyed him in real use; it feeds item 7.

## Hand tests

Sheet: [Photo Guide hand test](https://claude.ai/artifact/PpzP5jtMAKraA6fSkdJfuM). Each build adds its rows there.

## Parked

- Native Android app: only if the web app falls short on photo quality or saving. Public default: web app.

## Done (newest first)

- 2026-12-13: v0.18.0, copy a test's setup (guide and samples) from New test or Review.
- 2026-12-13: v0.17.0, photo stamp on a `_stamped` copy, adjustable, on or off per photo (W6).
- 2026-12-13: v0.16.1, Mark up on every photo, not only defects.
- 2026-12-13: v0.16.0, defect photo markup (W5).
- 2026-12-12: v0.15.0, ghost overlay and before/after image in "No guide" mode (W4).
- 2026-12-12: v0.14.1, small look-only polish (spacing in Setup, Review and the photo sheet).
