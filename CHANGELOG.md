# Changelog

## 0.18.0 (2026-12-13): copy a test's setup

Start a similar test without setting it up again (D47). No photo, file name, number or stored data changed.

- **On the New test screen,** a box "Copy the setup of an earlier test" lists your open tests and up to 20 finished ones (latest first), each with its guide and sample count, for example `Z-9: Guide A, 2 samples`. Pick one and the guide and the number of samples are filled in. The test ID stays empty: type the new one, and every file name starts with that ID as usual. The box is hidden until you have an earlier test.
- **In Review, More > Copy this setup to a new test** opens New test with that test already picked.
- **What is copied:** the guide and the number of samples (or "no guide"). Not copied: photos, notes, defect names, shot position. A finished test remembers only its guide's name, so if that guide was renamed or deleted since, the samples are copied and the guide is left to pick, with a message.

## 0.17.0 (2026-12-13): photo stamp

Text such as the test ID, shot and time drawn on a copy of a photo, for reports (D46). Brent asked for the look to be adjustable and for the stamp to be on or off for each photo; the rest are Claude's recommendations, OKed with "run it". No photo, file name, number or photo-log column changed, and the photo database is unchanged (still version 1); everything saved by older versions opens as before, with the stamp off.

- **The photo never changes (D6).** The stamp goes on a new copy at the photo's full size (JPEG, quality 92%), named after the photo plus `_stamped`: `TEST-01042-002_DRP_03_Front_stamped.jpg`. It goes right after its photo in Zip, Save to a folder, the backup folder and Send to Drive, with its own photo-log row ("stamped copy of <photo>"). A photo that is also marked up has one copy with both the marks and the stamp, still named `_marked` (its log row says "marked and stamped copy of").
- **On or off for each photo.** In Review, tap a photo and tick **Stamp this photo**. The picture then shows the stamped copy. Review's More menu has **Stamp every photo** and **Take the stamp off every photo** (asks first). A **Stamp** tag shows on stamped thumbnails. Taking the stamp off removes the copy, from the backup folder too.
- **The look, in Setup > Photo stamp,** with a live preview on a sample picture: **Stamp new photos** (off at first); what it shows (Test ID, Stage and shot, Date and time ticked; Sample number, the photo's note and your own text can be added); **text size** 2% to 8% of the photo's shorter side (3% at first: 91 px on a 4032 x 3024 photo); **background** 0% to 100% (60% at first; under 50% the text also gets a thin edge); **where**: any corner, or a bar along the top or bottom; **colour**: white text on black, black on white, or yellow on black. **Starter look** puts it back.
- **Sizes, for checking:** text size fs = size% of the shorter side; padding 0.5 fs; line height 1.3 fs; gap from the edge 2% of the shorter side (none for a bar); a corner box is at most 70% of the photo's width, long lines wrap (at most 3 rows each).
- **Kept up to date by itself.** A stamped copy is made again when what it shows changes: a new name or note, new markup, or a new look in Setup (the next time the test is opened in Review or saved). New photos with Stamp new photos on get their copy in the background, so the camera is not slowed.
- One new stored settings key, `pg.stamp.v1`, written only once you change the look. Each stamped photo gets an optional `stamp` field and its copy (`stamped`).
- Automated checks: 404 before, 444 now (40 new, with hand-worked box sizes, colours and file lists). Changed old checks: the version (0.16.1 to 0.17.0) only.

## 0.16.1 (2026-12-13): mark up any photo

- **Mark up on every photo.** Brent asked for it on every photo, not only defects (answers that part of D45). In Review, tap any photo (a guided shot, a defect or a No guide photo), then **Mark up**. Its copy is named the same way: `TEST-01042-002_DRP_03_Front_marked.jpg`, `T-1042_X05_Corner_marked.jpg`. Everything else as in 0.16.0. No name, number, stored key or saved photo changed.
- Automated checks: 401 before, 404 now (a guided shot and a No guide photo offer Mark up, with the copy's name). Changed old checks: the version (0.16.0 to 0.16.1), and the 0.16.0 check "no Mark up button on a photo that is not a defect" now checks that the button is there, as Brent asked.

## 0.16.0 (2026-12-13): mark up defect photos

Draw on a defect photo so the defect stands out in a report (D45). No photo, file name, number or stored settings key changed, the photo log keeps its columns, and the photo database is unchanged (still version 1); everything saved by older versions opens as before.

- **Mark up.** In Review, tap a defect photo, then **Mark up**. The photo fills the screen. Tools: **Arrow** (drag from where it starts to the defect; the head is where you lift your finger), **Circle** (drag across the defect for an oval round it), **Pen** (draw with one finger), and **Undo**. A tap is not a mark. **Save marked copy** saves it; **Cancel** asks first if there are unsaved marks.
- **The photo never changes (D6).** The marks go on a new copy at the photo's full size (JPEG, quality 92%), named after the photo plus `_marked`: `TEST-01042-002_DRP_D04_Crush_marked.jpg`. It is kept in the app with the photo, with the marks, so **Edit markup** brings them back to undo or add to. **Remove marked copy** (after a question) takes it away. Renaming the defect renames its copy.
- **Look.** One bold red (#FF1F1F) with a thin white edge, so marks show on brown, white and red packaging. Line width 0.8% of the photo's longer side (32 px on a 4032 x 3024 photo); white edge 40% of that on each side. Arrow head sides 5 line widths, 28 degrees each side.
- **Where the copy goes.** Right after its photo in Zip, Save to a folder, the backup folder and Send to Drive. The photo log gives it its own row under the photo, same columns: its file name, time, size and bytes, and "marked copy of <photo>" in the camera column. Deleting the photo deletes its copy (the question says so). Review shows a red **Marked** tag on the thumbnail.
- Defect photos only for now (including a defect's `_2`, `_3` photos).
- Automated checks: 363 before, 401 now (38 new, with hand-worked pixel positions, line widths and file lists). Changed old checks: the version (0.15.0 to 0.16.0) only.

## 0.15.0 (2026-12-12): ghost overlay and before and after image with no guide

Weekend feature W4 (D43, D44). No file name, X number, stored settings key or saved photo changed, and the photo database is unchanged (still version 1); everything saved by older versions opens as before.

- **Ghost with no guide.** Once a "No guide" test has a photo, the last photo shows faintly over the live camera. The button at the top right, **Before (X03): shown ▾**, opens a strip of this test's photos (newest first, X number and name). Tap one to line up the next photo with it; after that one photo it goes back to the last photo. **Hide the ghost** and **Show the ghost** are in the strip (same setting as with a guide). In phone camera mode the picked photo shows above the round button, and the same button picks another.
- **The pair is remembered.** A new photo keeps which photo was on screen when it was taken, as one optional field on the photo (`pairWith`). Not in its name, the photo log, Zip, Save to a folder, Send to Drive or the backup folder. A photo taken with the ghost hidden has none.
- **Before and after image with no guide.** In Review, a named photo's sheet has **Before and after image** when the test has another photo. With a remembered pair it goes straight to the image; without one (older photos, or the pair was deleted) the strip asks first, marking the photo taken just before it. **Other before photo** in the image sheet picks again; the choice is remembered on the after photo. Captions are X number and name (`X01: Corner`). Name: `<after name>_vs_<before X number>.jpg`, for example `NG-1_X04_Corner_vs_X01.jpg`, so renaming the before photo never changes it. Layout and size as in 0.14.0.
- Automated checks: 336 before, 363 now (27 new, with hand-worked names, colours and image width). Changed old checks: the version (0.14.1 to 0.15.0) only.

## 0.14.1 (2026-12-12): small polish after the weekend features

Polish pass (item 7, from the code and screenshots, before Brent's phone notes). Look only: no wording, file name, number, stored key or saved photo changed, and the photo database is unchanged.

- **Setup, Backup folder:** the empty gap at the bottom of the card is gone (the status line is hidden until it has something to say).
- **Review:** the three notes under the photos (Save to a folder, Backup folder, Send to Drive) now sit with the same small gap between them instead of one big and two tiny ones.
- **Photo sheet:** the size line and the "Sample, stage" line sit closer together.
- Automated checks: 336 before, 336 now. Changed old checks: the version (0.14.0 to 0.14.1) only.

## 0.14.0 (2026-12-12): before and after image for reports

Weekend feature W3. No file name, shot or defect number, stored key or saved photo changed, and the photo database is unchanged; everything saved by older versions opens as before.

- **Before and after image (D42).** In Review, tap an "after" photo (stage 2 or later, for example DRP Front), then **Before and after image**. It makes one new picture: the before photo on the left, the after photo on the right, each with a caption strip under it giving the stage and shot name ("PRE Before: Front", "DRP After drops: Front"). **Save to Downloads** or **Share** (pick Drive, Docs or email); then paste it into the report as one picture.
  - The before photo is the same one the ghost overlay uses (D41): same test and sample, same shot name, earliest earlier stage, first photo (not an extra `_2`), never a defect.
  - Name: the after photo's name plus `_vs_` and the before stage code, so it sorts next to the after photo: `TEST-01042-002_DRP_03_Front_vs_PRE.jpg`.
  - Size: both photos scaled to the same height, the smaller of the two and at most 2000 px (never enlarged). White margins and gap 2% of that height, caption strip 8%, caption text 4.5%. JPEG, quality 92%.
  - The two photos are only read, never changed. The new image is not kept in the app, not in the photo log, and not in Save to a folder, Zip, Send to Drive or the backup folder: make it again any time.
  - No button on first-stage photos, defects, named photos, or when there is no matching before photo.
- Automated checks: 322 before, 336 now (14 new; the expected image size is worked by hand from the rule above and the photos' own sizes read by sharp). Changed old checks: the version (0.13.0 to 0.14.0) in the title, page, offline worker, home screen, photo log maker line and guides file heading. Every other expected file name, count and log value is as it was.

## 0.13.0 (2026-12-12): ghost overlay for after photos

Weekend feature W2. No file name, shot or defect number, or saved photo changed, and the photo database is unchanged. One new stored key, `pg.ghost.v1`, which exists only while the ghost is hidden; everything saved by older versions opens as before.

- **Ghost overlay (D41).** On a shot in stage 2 or later (for example DRP Front), the same sample's photo of the same shot from the earliest earlier stage (PRE Front) shows faintly (40%) over the live camera, so the after photo can be lined up with the before one. It is cropped from the centre to the live picture's shape, so a 4:3 photo lines up with a 16:9 live view.
  - Which photo: same test and sample, same shot name (capitals ignored), first photo of that shot (not an extra `_2`), never a defect photo. A sample never borrows another sample's photo. No ghost on first-stage shots, when adding another photo of a defect, or with no guide.
  - A small button at the top right of the camera view, **Before (PRE): shown**, hides it with one tap and says **hidden**; tap again to bring it back. Hidden stays hidden for every test until shown again.
  - With **Phone camera** (no live view), the before photo shows in the camera panel instead, with "Above: the PRE photo of this shot, to match its angle."
  - On screen only: the shutter takes the camera's own picture, so the ghost is never in a saved photo. An automated check takes a photo with a magenta ghost showing and confirms the saved photo has none of it.
- Automated checks: 305 before, 322 now (17 new). Changed old checks: the version (0.12.0 to 0.13.0) in the title, page, offline worker, home screen, photo log maker line and guides file heading. Every other expected file name, count and log value is as it was.

## 0.12.0 (2026-12-12): backup folder and Send to Drive

Weekend feature W1. No file name, shot or defect number, stored key or saved photo changed. The photo database is unchanged; the backup folder is remembered in a new, separate small database (`photo-guide-backup`), so everything saved by older versions opens as before.

- **Backup folder (D39).** Setup has a new **Backup folder** section. Pick a folder once (on Android, make one in the picker, for example in Documents) and every photo is copied into it as soon as it is stored in the app: `Backup/TEST-01042/TEST-01042-002/TEST-01042-002_DRP_03_Front.jpg`, the same layout as Save to a folder, with the photo log kept up to date beside it. Photos already in the app are copied when the folder is picked. If the browser's storage is ever cleared, or the app is removed, the copies stay on the phone.
  - The photo is always stored in the app first; the copy follows (rule 10). The saved bar on the shooting screen says "Copied to Backup", and Review says "Backup folder: 12 of 12 photos copied".
  - Naming a defect after it is stored (D04_Defect to D04_Crush) leaves one copy, under the new name.
  - Deleting one photo asks first, and the question now adds "Its copy in the backup folder goes too." Deleting a whole test from the app leaves its copies in the folder: that is what the backup is for.
  - A different file with the same name already in the folder is never overwritten; the photo is listed as "not copied" and Save to a folder asks before replacing it.
  - If the phone drops the folder permission, photos are still stored in the app, the home screen says the backup is paused, and **Turn back on** copies what was missed. Stop (in Setup) asks first and leaves the copies.
  - With no backup folder, home shows a one-line tip pointing to Setup.
- **Send to Drive (D40).** A new button in Review opens the phone's share menu with the test's photos and photo log; pick Drive and a folder. Chrome on Android sends at most 10 files at a time (and no zip files), so a bigger test goes in parts of 10, photo log first: the button then says "Send part 2 of 4". File names already carry the test ID and sample, so one Drive folder keeps them in order. Nothing leaves the phone until you pick Drive in the share menu.
- Automated checks: 275 before, 305 now (30 new). Changed old checks: the version (0.11.0 to 0.12.0) in the title, page, offline worker, home screen, photo log maker line and guides file heading. Every other expected file name, count and log value is as it was.

## 0.11.0 (2026-12-12): safety fixes from the audit

Audit step F2 ([report](https://claude.ai/artifact/BRVToBk1XqmXswjV5wrNL5)). No file name, shot or defect number, or saved photo changed. One new stored key (`pg.guides.aside.v1`, below); everything saved by older versions opens as before.

- **A damaged saved guide no longer hides the others (A1).** Before: if one saved guide could not be read, the app showed only the starter guide, and saving any guide then wrote over all the others. Now every readable guide stays in the list. The damaged one is copied, exactly as it was, to a separate set-aside list on the phone (`pg.guides.aside.v1`), and only then left out of the guide list. Home and Setup say "1 saved guide could not be read, so it was set aside on this phone (not deleted)." If the phone has no room to make that copy, guide changes are not saved over the old list.
- **Asks before starting an open test again with another guide or sample count (A2, D37).** Before: it restarted at shot 1 with no question. Now: "Test R-1 is already open with the guide "Guide A", at shot 2 of 3. Start it again at the first shot with the guide "Guide B"? Its photos stay saved." Cancel changes nothing. Same guide and samples still carries on with no question (D28).
- **Photo log: formula-like text gets an apostrophe (A5, D37).** Text in the log that starts with `=`, `+`, `-` or `@` is read as a formula by Excel. Such text now gets an apostrophe in front, so Excel shows it as typed: `=SUM(A1)` was written as `=SUM(A1)` and is now `'=SUM(A1)`; a guide named `+Guide F` is now `'+Guide F`. Numbers, test IDs and file names never start with these characters, so they are unchanged. Photo files are not touched.
- **Weak signal (A3).** The offline helper now waits at most 3 seconds for the network, then opens the saved copy of the app. Before, it waited for the network with no limit. The network answer still refreshes the saved copy for next time.
- **Leaving the camera while a photo is being stored (A4).** The photo is stored under the test it was taken for, numbered against that test's own photos, and the home screen says "Saved R-1_PRE_01_Front.jpg to test R-1 while leaving the camera." Before, a raw error could show, and a photo taken just before switching to another open test could be filed against the new test's shot.
- **Deleting a whole test lowers the "most used" defect counts (A6),** as deleting a defect's last photo already did, so the quick-pick order no longer drifts.
- **Previews released (A9).** The saved bar, camera-app thumbnail, naming sheet and photo sheet each keep one preview and release the old one. Before, a long session piled them up in memory. This also stops the saved-bar picture going blank after a visit to Review.
- **Save to a folder after a rename (A10).** Saving again after renaming a defect now says "1 older photo file in that folder is not in this save, for example a photo saved before it was renamed. It was left as it is." Saved files are still never renamed or deleted (rule 13).
- **Content security policy (S4).** The page tells the browser to block any call to another site, so the "no network calls" promise no longer rests on the code alone.
- **Tests on every pull request (S3).** A GitHub Actions workflow (`.github/workflows/tests.yml`) runs the automated checks on each pull request and on `main`.
- **2,000 photos (A11).** A new check stores 2,000 synthetic photos (20 tests of 100) and times the home screen and a 100-photo review. The time is printed in the test output.
- Automated checks: 253 before, 275 now (22 new). Changed old checks: the version (0.10.0 to 0.11.0) in the title, page, offline worker, home screen, photo log maker line and guides file heading. Every other expected file name, count and log value is as it was.

## Docs tidy (2026-12-12): no app change, still v0.10.0

After the 12 Dec audit ([report](https://claude.ai/artifact/BRVToBk1XqmXswjV5wrNL5)). No code, test, file name, number or stored data changed.

- **One place for the current state:** the top of `docs/next-steps.md`. START-HERE and the README now point to it, and the README no longer carries a version number.
- **Rule 15 (new):** docs are written as they will read once merged. The "waiting for OK" line had gone stale after every merge (v0.7.0 to v0.10.0).
- **decisions.md:** an "Open decisions" list at the top (17 decisions with no clear yes yet); D18 marked as replaced by D31; D36 added (audit fix order).
- **next-steps.md:** audit fix steps F1 to F3; done items 1 to 6 and R1 to R3 folded into one line; "Waiting on Brent" brought up to date.
- **README:** no longer says the full app is parked; the "For IT" section is removed (D14: no IT brief needed); the test setup is written down.
- **full-app-plan.md:** says the design is built; defect names match D21.

## 0.10.0 (2026-12-12): share guides as a file

Build item 6. No file name, number or stored data changed; guides from older versions are read as before.

- **Share this guide** (guide editor) and **Share all guides** (Setup) make a plain text guides file: `guide_Drop-test.txt` for one guide, `guides_2026-12-12.txt` for all. On the phone it opens the share sheet (email, chat, Drive); where there is none, it is saved to Downloads. Only saved guides are shared: with unsaved changes the editor asks you to save first.
- **The file is readable anywhere** (D35): a short heading, then `=== GUIDE: name` and the guide's lines exactly as typed in the editor. A guide saved before v0.3.0 is marked `=== GUIDE, OLD:` so its lines keep reading as plain shots (D24). Text, not JSON, because Android Chrome's share sheet accepts .txt files but not .json.
- **Add guides from a file** (Setup) shows a new Add guides screen with every guide in the file, its stage codes, numbered shots and first file name, before anything is added. Then one button: Add 2 guides.
  - A guide you already have, with the same shots, is not added again.
  - A different guide with a name you already use is added as "Name (2)". Your guide is never changed or replaced.
  - A guide with problems (no name, a stage with no shots) is shown with the reason and not added.
  - A text file with no `=== GUIDE` line (a shot list typed in Notepad) is read as one guide named after the file.
  - Files that are not text, empty, or over 256 KB are refused with a reason. File text is only ever shown as text (rule 5).
- **Fixed:** START-HERE and next-steps still said v0.9.0 was waiting for OK; it was merged 12 Dec.
- 253 automated checks pass (23 new, with hand-written expected file text, counts and messages). Changed old checks: the version (0.9.0 to 0.10.0) in the title, page, offline worker, home screen and photo log maker line. Every expected file name, count and log value is as it was.

## 0.9.0 (2026-12-12): progress grid, guide editor and Setup screen in the new look

Redesign step 3 of 3 (Brent's pivot to look, flow and usability, 12 Dec). No file name, number or stored data changed.

- **Setup is now its own screen** (it was a small sheet): Camera (Live view / Phone camera), **Photo guides** listed one per row with their stages and shot count ("2 stages, 4 shots: PRE, AD"), a **New guide** button, and **Defect names** (moved here from the guide screen). Tap a guide to edit it. Edit guides on the New test screen opens Setup, and Back returns to New test.
- **Guide editor** in the same look: name and shot lines on a white tag, Save guide fixed at the bottom, Delete this guide as a small link (asks first, as before). The guide picker on the editor is gone; pick a guide from the Setup list.
- **Live preview** under the editor: as you type, each stage shows its code chip, name, numbered shots, an "optional" mark and its first file name. Problems are outlined in red in place (a shot above the first stage, a stage with no shots, a repeated code). Typed text is shown as plain text only (rule 5).
- **Leaving the editor with unsaved changes asks first** (D34). After saving, Back asks nothing.
- **Progress grid** in the same look: back arrow and test ID header, a key (All done, Started, Not started, You are here), the chosen box's shots on a white tag with Missing in red and the current shot outlined, and **Next missing shot** fixed at the bottom.
- **Fixed:** START-HERE and next-steps still said v0.8.0 was waiting for OK; it was merged 12 Dec.
- 230 automated checks pass (12 new, with hand-worked preview text and stage codes). Changed old checks: the version (0.8.0 to 0.9.0); test steps open the Setup screen (not a sheet) to set the camera, reach the guide editor and defect names through Setup, and open an old guide from the Setup list; the Setup check now looks for the guide list and defect names instead of the old "Guides and defect names" button. Every expected file name, count, editor message and log value is as it was.

## 0.8.0 (2026-12-12): new home and review screens

Redesign step 2 of 3 (Brent's pivot to look, flow and usability, 12 Dec). No file name, number or stored data changed.

- **Home is now a short list** (D33): open tests on top as white sample tags, finished tests below, and one big **New test** button fixed at the bottom. The start form (test ID, samples, guide) moved to its own **New test** screen; the phone Back button returns home.
- **Open test tags** show the test ID large, the guide, the progress line and bar, where it is, and **Keep shooting** (yellow), plus small **Review** and **Finish**.
- **Finished tests** lists only tests that are not open (it was "Saved tests", which listed open tests twice). Tapping one opens its review as before.
- **Setup** button (top right of home): the Live view / Phone camera choice and a **Guides and defect names** button. The camera choice is no longer on the start form; the New test screen says which camera is set. Edit guides is still next to the guide list, and Back from the guide editor returns to the New test screen.
- **Review shows thumbnails** in groups by sample and stage ("Sample 1, Before", with "PRE · 5 photos, 4 defects"), three across. Defects carry a red D number, photos with a note a "Note" tag. **Tap a thumbnail** for a bigger view with the file name, details, note, **Name and note** (defects and named photos) and **Delete** (asks first, as before).
- **Missing shots box with Take them** on the review of an open test: goes to the camera at the first missing needed shot from where the test is.
- **Save to a folder, Zip and More stay fixed at the bottom** of the review. Keep shooting, Finish test and Delete these photos moved into More. "Download zip" is now "Zip" (same file).
- **Fixed:** START-HERE and next-steps still said v0.7.0 was waiting for OK; it was merged 12 Dec. Sheet titles (More, Setup) now show in the large heading size; a later rule had shrunk them.
- 218 automated checks pass (11 new, with hand-worked counts and captions). Changed old checks: the version (0.7.0 to 0.8.0); test steps now open New test before typing an ID, use Setup to set the camera, tap a thumbnail before Name and note or Delete, and open More before Keep shooting or Finish; the "Cancel keeps the test open" check reads Keep shooting as still offered in More instead of on screen; "samples: 0 is refused" checks the New test screen stays (was the home screen); the finish message says "Finished tests" (was "Saved tests"); the open-test hint says "With the same guide and samples, Start shooting carries on where you left off" (it said "tap Keep shooting on it above", which is not on the New test screen). Every expected file name, count and log value is as it was.

## 0.7.0 (2026-12-12): new shooting screen and one-tap defect names

Redesign step 1 of 3 (Brent's pivot to look, flow and usability, 12 Dec). No file name, number or stored data changed.

- **Defect is now a big red button beside the shutter** (it was a small button in the second row). Most photos in a test are defects, so it sits in thumb reach: Defect, shutter, Skip in one row.
- **One tap names a defect** (D30). A new defect photo opens a sheet that slides up from the bottom with the quick-pick names. Tapping a name saves it and goes back to the camera. "Other (type a name)" and "Add a note first" open the full form (name box, note, Save) as before. "Skip the name" keeps the photo as `..._D03_Defect.jpg`. Stored first, named second, as before (rule 10).
- **Saved bar** above the buttons: the last photo saved, with its thumbnail and file name. It stays until the next photo (it used to flash for 1.6 seconds). For a defect it has **Edit** (change the name, add a note, delete) and **+ Photo** (another photo of the same defect, `_2`, `_3`).
- **Another photo of a defect no longer opens a sheet**, because its name is already known. It shows in the saved bar; Edit adds a note.
- **More menu** (D31): the Live view / Phone camera switch moved off the shooting screen into More, with a new **All tests** button to go back to the home screen. The small row is now Back a shot, Review, More.
- **Tap the tag for the grid:** the whole white tag opens the progress grid. The progress bar and Grid label moved onto the tag.
- **A short buzz** when a photo is stored, on phones that support it.
- **Unchanged:** "No guide" mode still names each photo on the full form. The home, review, grid and guide screens are redesign steps 2 and 3.
- 207 automated checks pass (18 new, with hand-worked names and one size taken from the styles). Changed old checks: the version (0.6.0 to 0.7.0); test steps now open More to switch camera, and tap a name once where they used to tap a name and then Save; the "Defect D02, photo 2 saved." sheet title is gone (no sheet opens), replaced by checks on the saved bar. Every expected file name, count and log value is as it was.

## 0.6.0 (2026-12-12): open tests list

Build item 5. Several tests can stay open at once, since conditioning can keep a test open for days.

- **Open tests** at the top of the home screen: one card per unfinished test, latest activity first. Each shows the test ID, guide and sample count, needed shots done ("3 of 6 needed shots done, 3 missing. 1 defect photo.", the same line as the grid), a bar for the share done (rounded to whole %), where it is ("At sample 2 of 2, stage PRE, shot 2 of 2") and the last photo time (or when it started). "No guide" tests show how many named photos they have.
- **Keep shooting** on any card goes back to that test at the shot it was on. **Finish** on any card finishes that test, with the v0.5.0 warning (now naming the test) when needed shots are missing.
- **Starting another test no longer finishes the open one** (D28): it stays in the list, no question asked. Starting a test that is already open, with the same guide and sample count, carries on where it was; typing its ID says it is open.
- The old single "Test ... is open" box on the home screen is replaced by the list. Review screen Keep shooting and Finish test work for any open test.
- **Stored data** (rule 12): the test on the shooting screen is saved as before (`pg.session.v1`); the other open tests are in a new `pg.open.v1` list. Data from v0.5.0 and older opens unchanged. A damaged entry, or a second entry for the same test ID, is left out of the list; its photos are untouched and stay under Saved tests.
- **Fixed:** START-HERE and next-steps still said v0.5.0 was waiting for OK and D27 was not OKed; both were OKed and merged 12 Dec.
- 189 automated checks pass (17 new, with hand-worked counts, percentages and times). Changed old expected values: the version (0.5.0 to 0.6.0); the finish warning now names the test ("Finish test GRID-1 anyway?"); the two old-data checks read the open test from the new list instead of the old box (same shot, same facts); the "starting another test warns" check is replaced by "starting another test keeps the first open" (D28).

## 0.5.0 (2026-12-12): progress grid

Build item 4. See what is done and missing across every sample and stage, and jump to any shot.

- **Grid button** on the shooting screen: the progress bar row is now a button with a small "Grid" label. No new big button (rule 11). Not shown in "No guide" mode.
- **Progress grid screen:** samples down, stage codes across. Each box shows shots done out of shots needed for that sample and stage (`1/2`), filled when all are done, with a yellow dot where you are and "1 D" when it has defect photos. Optional `*` shots are not counted as needed. A line on top sums it up: "2 of 6 needed shots done, 4 missing. 1 defect photo." Wide or long grids scroll, with the headings kept in view.
- **Jump to any shot:** tap a box to list its shots (Done, Missing or Optional), then tap a shot to go straight to it. **Next missing shot** goes to the first needed shot with no photo after where you are, then from the start. After a jumped shot, the guide carries on in its normal order.
- **Warning before finishing** with needed shots missing, from the review screen, the home screen, or when starting another test. It names up to 6 missing shots; "Finish anyway" or Cancel. Never a block.
- **Old data still opens** (rule 12): no stored data changed. Tests from v0.2.0 (one box) and v0.3.0 open in the grid.
- **Fixed:** START-HERE and next-steps still said v0.4.0 was waiting for OK; it was merged 12 Dec.
- 172 automated checks pass (23 new, with hand-worked counts). Old flows that finish a test with shots missing now answer the new warning with OK; old expected values changed only for the version (0.4.0 to 0.5.0).

## 0.4.0 (2026-12-12): Defect photo button

Build item 3. Defect photos can be taken at any time during a guided test, as many as needed (D17, D21).

- **Defect button** on the shooting screen, next to Review (yellow outline). In Live view it takes the photo at once; in Phone camera mode it opens the camera app. The guide stays on the same shot.
- **Stored first, named second** (rule 10): the photo is saved straight away as `..._D04_Defect.jpg`, then a sheet asks what it is. If the page closes before you pick, the photo is kept under that name.
- **Quick-pick names** (D21): Crush, Deformation, Puncture, Tear, Scuff, Opening, Shift, Product damage, then Other (type a name). A typed name is added to the list for next time; names you use most move to the top. Typing a listed name in any case uses the listed spelling (crush = Crush). Leaving it blank keeps "Defect".
- **Optional note**, typed or spoken through the phone keyboard's microphone. It goes in the photo log, never on the photo.
- **File names** (D19): `TEST-01042-002_DRP_D04_Crush.jpg`. Numbered D01, D02... within each sample and stage (D25). One sample with no stages: `T-1042_D01_Crush.jpg`.
- **Review:** defects are listed after their sample and stage shots ("Sample 1, PRE Before, Defect D01: Crush"), with a Name and note button to change them later. They never count as missing shots.
- **Export:** defects go in their sample folder. Photo log columns are unchanged; a defect row has `D04` in shot_no, its name in shot_name and the note in note.
- **Defect names editor** on the Photo guides screen: one name per line, Save names, and Starter list to go back to D21's list. Changing the list never renames photos already taken.
- **Another photo of the same defect** (Brent, 12 Dec): "Save, then another photo of this defect" on the defect sheet. The tag shows "D02 Tear" and the next photo, from any button, is saved as `..._D02_Tear_2.jpg`, then `_3`. Cancel goes back to the guided shot. Renaming any photo of a defect renames all its photos; each photo keeps its own note. A defect counts once toward "most used", however many photos it has.
- **"No guide" mode** has no Defect button, because every photo is named anyway (D26). Its naming sheet now offers the same quick-pick names (Brent, 12 Dec). A picked name counts as a use; a name typed there is not added to the defect list.
- **Old data still opens** (rule 12): tests, photos and guides from v0.2.0 and v0.3.0. A damaged or missing defect list falls back to the starter list.
- 149 automated checks pass (53 new, including one that loads v0.3.0 data). Old expected values changed only for the version (0.3.0 to 0.4.0).

## 0.3.0 (2026-12-12): samples and stages

Build item 2. Photos are now organized test, then sample, then stage, then shot (D16).

- **Samples.** New "Samples" box on the start screen (1 to 999, default 1). With more than one, the sample number is a 3-digit suffix on the test ID: `TEST-01042-002` (D20). With one sample it is left off.
- **Stages in guides.** In the guide editor a line like `# DRP After drops` starts a stage: `#`, a code in capitals (up to 5 letters or numbers), then the stage name. A `*` in front of a shot makes it optional.
- **Stage line with no code** (`# After drops`): a code is made from the name (D22, Brent's pick): one word gives its first 3 letters (Before = BEF), several words give the first letter of each with numbers kept (After drops = AD, Drop 12 = D12); a repeat gets a 2 (AD2). The editor and the start screen show every code before you shoot.
- **File names** (D19): `TEST-01042-002_DRP_03_Front.jpg`. With stages, the shot number counts from 01 in each stage (D23). One sample with no stages is named exactly as before: `T-1042_03_Front.jpg`.
- **Shooting order:** stage by stage; in each stage, sample 1's shots, then sample 2's, and so on. The tag shows "Sample 2 of 6 · DRP After drops", and the bar shows that sample's shots in that stage.
- **Optional shots** say "optional" on the tag and are never listed as missing.
- **Export:** with more than one sample, one subfolder per sample inside the test folder (`TEST-01042/TEST-01042-002/...`), in the zip and in Save to a folder. The photo log stays at the top.
- **Photo log:** three new columns. Header before: `"test_id","guide","shot_no",...`. After: `"test_id","sample_id","guide","stage_code","stage_name","shot_no",...`. They are empty for one-sample tests with no stages. All other columns are unchanged.
- **Guide editor** checks the lines before saving: shots above the first stage, a stage with no shots, two stages with one code, over 99 shots in a stage or 99 stages. Nothing is saved until it is fixed.
- **Old data still opens** (rule 12): tests left open in v0.2.0, saved photos and saved guides. A guide saved before v0.3.0 keeps reading every line as a shot, even one starting with `#` or `*`, until you save it again in the editor, which warns you first.
- 96 automated checks pass (44 new, including one that loads v0.2.0 data). Four old expected values changed by design: the version (0.2.0 to 0.3.0) and the three photo-log rows (new empty columns).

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
