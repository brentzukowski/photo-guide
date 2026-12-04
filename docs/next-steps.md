# Next steps

**Current state (3 Dec 2026):** proof v0.2.0 is in the public repo `brentzukowski/photo-guide` and passes
52 automated checks. Hosting is not switched on yet. The full app is parked on the Now Board
(Work-adjacent). Project setup docs and a hand-test Sheet are not made yet; they belong to the setup
chat if the project is swapped in.

## Waiting on Brent

1. **Switch hosting on.** Repo Settings, Pages, Source: Deploy from a branch, Branch: main and / (root), Save.
   Claude could not do this: the setting is blocked from its side.
2. **Hand tests on the phone** (below), once the page is live.

## Hand tests (only Brent can do these)

| # | Steps | Expected |
|---|-------|----------|
| H1 | Take the same shot in Live view and in Phone camera, a few in a row. Open Review. Compare the pixel size listed and zoom into both. | You can say which mode is sharp and quick enough. Live view says "live view, full photo", not "video frame". |
| H2 | Start a test with "No guide: name each photo". Take 3 photos, name two, add a note to one. | Naming with the phone keyboard is quick enough to use during an inspection. Names and note show in Review. |
| H3 | Review, Save to a folder. Pick or make a folder such as Pictures/Photo Guide. | A folder named after the test ID appears there with the named photos and the log. |
| H4 | Review, Download zip. Open it from Downloads. | One zip named after the test ID, photos inside with the right names. |
| H5 | In Phone camera mode take 3 shots, lock the phone for a minute, reopen. Then try airplane mode and the home-screen icon. | The test reopens at the same shot with the earlier photos. The app opens with no signal. |

## If the project is swapped in

1. Setup chat (dev-project-setup): rules, decisions, hand-test Sheet. Size S. Sonnet, medium.
2. Fix whatever the hand tests show. Size S to M. Opus, medium.

## Later (ideas, not scheduled)

- Scan the test ID from a barcode or QR label.
- Named photos in the middle of a guided test, without leaving the guide.
- Notes on guided shots too.
- Guide editor: reorder, copy, share guides as a file.
- Report-ready photo sheet (PDF) per test, with the notes.
- Optional stamp of test ID and shot name on a copy of the photo (originals stay untouched).
- A native Android app, only if the web version cannot reach the photo quality or folder saving needed.

## Done

- 2026-12-03: v0.2.0, name-each-photo mode with optional note.
- 2026-12-03: proof v0.1.0 built, tested and uploaded.
