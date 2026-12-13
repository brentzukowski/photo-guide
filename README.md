# Photo Guide (proof)

A phone web app for test photos. Pick a photo guide, type a test ID, and the camera
walks you through each shot. Every photo is named and grouped by the test ID.

`T-1042_03_Before-back.jpg` = test ID, shot number, shot name.

**State:** in real use on Brent's own phone. The latest version and what changed are in `CHANGELOG.md`; what is next is in `docs/next-steps.md`.

## What it does

- Photo guides: your own shot lists, one shot per line, made and edited under Setup. A live preview shows each stage, its code, the numbered shots and the first file name as you type. One generic starter list is included.
- Share guides: **Share this guide** (in the editor) or **Share all guides** (Setup) makes a small plain text file and opens the phone's share sheet (email, chat, Drive), or saves it to Downloads. **Add guides from a file** on another phone shows every guide in the file, with its stages and shots, before anything is added. A guide you already have is not added twice; a different guide with the same name is added as "Name (2)" and yours is never changed. A plain list of shots typed in Notepad also works.
- Samples and stages: set how many samples a test has; split a guide into stages with lines like `# DRP After drops`, and mark optional shots with `*`. Files are named `TEST-01042-002_DRP_03_Front.jpg`, and each sample gets its own folder on export. One sample with no stages is named as before.
- Defect button: a big red button beside the shutter. During a guided test, take as many defect photos as needed. One tap on a name (Crush, Tear, Scuff...) saves it and goes back to the camera; you can also type a name, add an optional note, and add more photos of the same defect (`_2`, `_3`). Files are named `TEST-01042-002_DRP_D04_Crush.jpg`. The names you use most move to the top; edit the list under Setup.
- Home screen: open tests on top as white tags with their progress (Keep shooting, Review, Finish), finished tests below, and one **New test** button at the bottom that opens the start form. Tests that wait days for conditioning are easy to pick up; starting a new test keeps the others open. The New test screen can **copy the setup** (guide and samples) of an earlier test; the test ID stays yours to type. Camera choice, photo guides and defect names are on the **Setup** screen (top right).
- Progress grid: tap the tag at the top of the shooting screen to see every sample and stage, with shots done out of shots needed. Tap any shot to go straight to it, or use Next missing shot. Finishing a test with needed shots missing asks first (it never blocks).
- No guide: take a photo, then name it and add an optional note. For inspections that follow no set order. Files are numbered `X01`, `X02` in the order taken: `T-1042_X01_Corner-crush.jpg`.
- Two camera modes: **Live view** (shot name stays on screen) and **Phone camera** (opens the normal camera app). Switch under Setup on the home screen, or under More on the shooting screen.
- Automatic file names. An extra photo of the same shot gets `_2`, `_3`.
- Review screen: thumbnails grouped by sample and stage, defects marked with a red D number; tap one for its file name, details, note, Name and note, and Delete. Missing shots are listed with a **Take them** button. Save to a folder and Zip stay at the bottom; Keep shooting, Finish and Delete these photos are under More.
- Save to a folder (makes a folder named after the test ID) or download one zip per test ID.
- Backup folder (Setup): pick a folder once and every photo is copied there as soon as it is taken, in the same folders as Save to a folder, with the photo log. A cleared browser cannot lose a test. Deleting one photo (always after a question) removes its copy too; deleting a whole test from the app leaves the copies.
- Ghost overlay: on an "after" shot (stage 2 or later), the same shot's "before" photo of the same sample shows faintly over the camera, so you can line up the same angle. One tap on **Before (PRE): shown** hides it. It is only on the screen: the saved photo is the camera's picture alone.
- Before and after image: in Review, tap an after photo, then **Before and after image**. You get one picture with the before photo on the left and the after photo on the right, captioned with stage and shot name, named like `TEST-01042-002_DRP_03_Front_vs_PRE.jpg`, to save or share into a report. Your photos are not changed.
- No guide: the ghost is your last photo; tap **Before (X03) ▾** to line up the next photo with another one from this test. In Review, **Before and after image** uses the photo it was lined up with (or asks), named like `T-1042_X05_Corner_vs_X02.jpg`.
- Mark up any photo: in Review, tap a photo, then **Mark up**. Draw an arrow, an oval or a freehand line in red, with Undo. Your photo is not changed: the marks go on a copy named like `TEST-01042-002_DRP_D04_Crush_marked.jpg`, saved, backed up and exported right after the photo.
- Photo stamp: tick **Stamp this photo** on any photo in Review (or Stamp new photos in Setup) to put the test ID, shot and time on a copy named like `TEST-01042-002_DRP_03_Front_stamped.jpg`. Size, background, position, colour and what it shows are set in Setup, with a preview. Your photo is not changed.
- Send to Drive (Review): opens the phone's share menu with the test's photos and photo log, in parts of up to 10 files (Chrome's limit), so you can save them to a Google Drive folder.
- A photo log (`TESTID_photo-log.csv`) is saved with the photos. Notes go in the log, never onto the photo. Text that Excel would read as a formula (starting with `=`, `+`, `-` or `@`) gets an apostrophe in front, so it shows as typed.
- Works with no signal after the first visit, and can be added to the home screen.

## Privacy

- Photos stay on the phone, in the browser's own storage and in the backup folder if you pick one, until you save them to a folder or zip or send them through the share menu. The app itself uploads nothing: Send to Drive hands the files to the phone's share menu, and Drive uploads them only after you pick it there.
- The app makes no network calls except loading its own files. Nothing is uploaded. The page also tells the browser
  to block any call to another site (a content security policy), so this does not rest on the code alone.
- Photos are never changed. Phone camera photos are stored byte for byte, so they keep whatever
  the camera app writes into them, including GPS location if location tags are switched on.
- No real photos, test IDs or work data belong in this repo. Test output is git-ignored.

## Checked by hand, not by the automated tests

The tests run in a desktop browser with a fake camera. These need the real phone and are tracked in the hand-test Sheet
(link in `docs/next-steps.md`):

- Photo quality of Live view on a real phone camera.
- Saving into a folder on Android, including the backup folder and whether the phone keeps its permission. The tests only use a browser-private folder.
- Send to Drive through the real share menu. The tests use a stand-in that records what it is given.
- The ghost overlay lining up with the Pixel 8's live view in portrait and landscape. The tests check its position against the test browser's fake camera only.
- Phone camera mode on a real phone, and home-screen install.
- Typing photo names with the phone keyboard.

## Files

- `index.html`: the whole app.
- `sw.js`, `manifest.webmanifest`, `icon*`: offline use and the home-screen icon.
- `tests/`: automated browser test with a fake camera. Test tooling only.

## Run the tests

`node tests/e2e.mjs` from the repo folder. It takes a few minutes and ends with "N of N checks passed".

It needs Node, Python 3, Google Chrome, and two Node packages: `playwright` and `sharp` (sharp only draws
the synthetic test photo). Nothing is installed into the repo. If the packages or Chrome are not in the default places
(`/opt/npm-tools/node_modules/` and `/usr/bin/google-chrome`), point to them:

```
mkdir /tmp/pg-deps && cd /tmp/pg-deps && npm i playwright sharp
cd <repo folder>
PG_NODE_MODULES=/tmp/pg-deps/node_modules/ PG_CHROME=<path to chrome> node tests/e2e.mjs
```

Expected values in the tests are written by hand or come from an independent tool. Never change one to make a test pass.

The same checks run on GitHub for every pull request and for `main` (`.github/workflows/tests.yml`). The result shows on the pull request page.

Created by Brent.
