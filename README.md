# Photo Guide (proof)

A phone web app for test photos. Pick a photo guide, type a test ID, and the camera
walks you through each shot. Every photo is named and grouped by the test ID.

`T-1042_03_Before-back.jpg` = test ID, shot number, shot name.

**State:** v0.10.0 (12 Dec 2026): samples and stages, a Defect photo button, a progress grid, an open tests list, redesigned screens and guides shared as a file, added to proof v0.2.0. Built to answer two questions on a real phone:
is the photo quality good enough, and can photos be saved straight into a named folder?
The full app is parked. See `docs/next-steps.md`.

## What it does

- Photo guides: your own shot lists, one shot per line, made and edited under Setup. A live preview shows each stage, its code, the numbered shots and the first file name as you type. One generic starter list is included.
- Share guides: **Share this guide** (in the editor) or **Share all guides** (Setup) makes a small plain text file and opens the phone's share sheet (email, chat, Drive), or saves it to Downloads. **Add guides from a file** on another phone shows every guide in the file, with its stages and shots, before anything is added. A guide you already have is not added twice; a different guide with the same name is added as "Name (2)" and yours is never changed. A plain list of shots typed in Notepad also works.
- Samples and stages: set how many samples a test has; split a guide into stages with lines like `# DRP After drops`, and mark optional shots with `*`. Files are named `TEST-01042-002_DRP_03_Front.jpg`, and each sample gets its own folder on export. One sample with no stages is named as before.
- Defect button: a big red button beside the shutter. During a guided test, take as many defect photos as needed. One tap on a name (Crush, Tear, Scuff...) saves it and goes back to the camera; you can also type a name, add an optional note, and add more photos of the same defect (`_2`, `_3`). Files are named `TEST-01042-002_DRP_D04_Crush.jpg`. The names you use most move to the top; edit the list under Setup.
- Home screen: open tests on top as white tags with their progress (Keep shooting, Review, Finish), finished tests below, and one **New test** button at the bottom that opens the start form. Tests that wait days for conditioning are easy to pick up; starting a new test keeps the others open. Camera choice, photo guides and defect names are on the **Setup** screen (top right).
- Progress grid: tap the tag at the top of the shooting screen to see every sample and stage, with shots done out of shots needed. Tap any shot to go straight to it, or use Next missing shot. Finishing a test with needed shots missing asks first (it never blocks).
- No guide: take a photo, then name it and add an optional note. For inspections that follow no set order. Files are numbered `X01`, `X02` in the order taken: `T-1042_X01_Corner-crush.jpg`.
- Two camera modes: **Live view** (shot name stays on screen) and **Phone camera** (opens the normal camera app). Switch under Setup on the home screen, or under More on the shooting screen.
- Automatic file names. An extra photo of the same shot gets `_2`, `_3`.
- Review screen: thumbnails grouped by sample and stage, defects marked with a red D number; tap one for its file name, details, note, Name and note, and Delete. Missing shots are listed with a **Take them** button. Save to a folder and Zip stay at the bottom; Keep shooting, Finish and Delete these photos are under More.
- Save to a folder (makes a folder named after the test ID) or download one zip per test ID.
- A photo log (`TESTID_photo-log.csv`) is saved with the photos. Notes go in the log, never onto the photo.
- Works with no signal after the first visit, and can be added to the home screen.

## Privacy

- Photos stay on the phone, in the browser's own storage, until you save them to a folder or zip.
- The app makes no network calls except loading its own files. Nothing is uploaded.
- Photos are never changed. Phone camera photos are stored byte for byte, so they keep whatever
  the camera app writes into them, including GPS location if location tags are switched on.
- No real photos, test IDs or work data belong in this repo. Test output is git-ignored.

## Not verified yet (needs the phone)

- Photo quality of Live view on a real phone camera.
- Saving into a folder on Android. Tested here only against a browser-private folder.
- Phone camera mode on a real phone, and home-screen install.
- Typing photo names with the phone keyboard.

## For IT (short)

One web page plus a small offline helper file. No install, no accounts, no server, no uploads.
It asks for the camera, stores photos in the browser on that device, and writes files only where
the user chooses (a picked folder, a zip download, or a guides text file it shares or downloads).
A guides file holds only guide names and shot lists.

## Files

- `index.html`: the whole app.
- `sw.js`, `manifest.webmanifest`, `icon*`: offline use and the home-screen icon.
- `tests/`: automated browser test with a fake camera. Test tooling only.

## Run the tests

`node tests/e2e.mjs` (needs Node, Playwright and Chrome; set `PG_NODE_MODULES` and `PG_CHROME` if they are not in the default places).
Expected values in the tests are written by hand or come from an independent tool. Never change one to make a test pass.

Created by Brent.
