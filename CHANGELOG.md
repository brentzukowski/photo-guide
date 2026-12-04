# Changelog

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
