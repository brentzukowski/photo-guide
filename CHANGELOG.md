# Changelog

## 0.2.0 (2026-12-03): name each photo

Asked for by Brent the same evening, for post-test inspections that follow no set order.

- New choice in the guide list: "No guide: name each photo". Take the photo, then a sheet asks for a name and an optional note.
- These files are numbered in the order taken and carry the name: `T-1042_X01_Corner-crush.jpg`. X numbers sort after guided shots.
- The photo is stored the moment it is taken, as `..._X01_Photo.jpg`, so nothing is lost if the phone closes the page before it is named. Leaving the name empty keeps "Photo"; the sheet shows the file name before you save.
- Name and note can be changed later from the review screen. Renaming never touches the photo itself.
- Photo log: new `note` column, placed before `tool`. Header before: `...,"bytes","tool"`. After: `...,"bytes","note","tool"`. Named photos show `X01` in `shot_no`.
- 52 automated checks pass (10 new).

## 0.1.0 (2026-12-03): proof

First build. One sitting, to test the idea on a real phone before the full app is planned.

- Guided shooting: pick a guide, type a test ID, the app shows each shot name and moves on by itself.
- File names: `TESTID_NN_Shot-name.jpg`; extras get `_2`, `_3`. The cleaned test ID is shown before you start.
- Two camera modes to compare: Live view and Phone camera.
- Photos are stored untouched. Live view saves the browser's full photo when it can, and a video frame (JPEG quality 0.92) only when it cannot. The review screen says which one you got.
- Review screen with missing shots, delete (always asks first), save to a folder, download zip.
- Photo log CSV saved with every export.
- Guide editor: name plus one shot per line, up to 99 shots.
- Reopens a test at the same shot after a reload. Works offline after the first visit.
- Look: green cutting mat, white sample tag, yellow for the main action. System fonts only.
- Sizes are shown as 1 MB = 1,000,000 bytes.
- 42 automated checks pass (names, zip integrity with Python zipfile and unzip, byte-for-byte photo storage, folder save, offline).
