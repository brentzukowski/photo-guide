# Next steps

**Current state (12 Dec 2026):** v0.14.1 is the latest version (a small look-only polish after v0.14.0): build items 1 to 6, the redesign (R1 to R3), the audit's safety fixes (F2) and weekend features W1 (backup folder and Send to Drive), W2 (ghost overlay) and W3 (before/after image) are done. Next: W4 (ghost overlay and before/after image in "No guide" mode, planned 12 Dec, waits on his OK of D43), then item 7 (the rest of the polish, including dropping "Proof" from the home screen if he agrees) from Brent's notes after trying the weekend features, then F3 and item 8 when he has answered them.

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
| W4 | Ghost overlay and before/after image in "No guide" mode (plan below) | M | Opus, medium | Yes: OK of D43 and the calls below |

**W4 plan (12 Dec 2026).** Brent uses "No guide" to line up before and after photos, so W2 and W3 should work there too. Today both need a guide with stages, because they find the before photo by matching stage and shot name; in "No guide" he names each photo himself, so there is nothing to match. He picked the strip (D43). Build, one item, no change to saved names or numbers:

1. **Choosing the ghost.** On the camera view, once the test has one named photo, the ghost button opens a small strip of this test's photos (thumbnail, X number, name; newest first). Tap one to ghost it. The default is the last photo. A pick lasts for the next shot only, then it goes back to the last photo (so shooting a set of afters means picking each before in turn). Hide and show stay as in D41. Phone camera mode shows the picked photo above the button, as in W2.
2. **Remembering the pair.** The new photo records which photo it was lined up with, as one optional new field on the photo (an older photo without it opens as before; rule 12 test with old data). Not in the photo log or exports.
3. **Before/after image.** In Review, a named photo that has a recorded partner gets the same "Before and after image" button; with no partner (taken before this update, or its partner was deleted) the button first shows the same strip to pick the before photo, defaulting to the photo just before it. Layout, size and "not stored" as D42. Caption = X number and name, for example `X02: Corner`.
4. **Name.** `<after name>_vs_X02.jpg`, the before photo's X number, so renaming the before photo later never changes it.
5. **Tests** with hand-worked expected values: default ghost = last photo; a pick applies once; the strip lists only this test; partner saved on the photo; pair name; old photo without the field still opens; ghost never in a saved photo.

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
4. Confirm D43 (ghost and before/after image in "No guide" mode: the strip, the pick lasting one shot, the `_vs_X02` name) before W4 is built.
5. Decisions with no clear yes yet: see "Open decisions" at the top of `decisions.md`. The 11 older ones can be confirmed in one go; D28, D30 extras, D32 to D35 after trying v0.7.0 to v0.10.0 on the phone.
6. Hand tests in the hand-test Sheet, including the v0.7.0 to v0.14.1 rows.
7. Note anything that annoyed him in real use; it feeds item 7.

## Hand tests

Sheet: [Photo Guide hand test](https://claude.ai/artifact/PpzP5jtMAKraA6fSkdJfuM). Each build adds its rows there.

## Parked

- Native Android app: only if the web app falls short on photo quality or saving. Public default: web app.

## Done (newest first)

- 2026-12-12: v0.14.1, small look-only polish (spacing in Setup, Review and the photo sheet).
- 2026-12-12: v0.14.0, before and after image for reports (W3).
- 2026-12-12: v0.13.0, ghost overlay for after photos (W2).
- 2026-12-12: v0.12.0, backup folder and Send to Drive (W1).
- 2026-12-12: v0.11.0, safety fixes from the audit (F2).
- 2026-12-12: docs tidy after the audit (F1), no app change.
