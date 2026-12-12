# Decisions

| ID | Date | Decision | Why | Brent OK? |
|----|------|----------|-----|-----------|
| D1 | 2026-12-03 | Build a one-sitting proof first; the full app is parked on the Now Board. | All three Now slots were full; the open risks are technical and need his phone. | Yes |
| D2 | 2026-12-03 | Proof has both camera modes: Live view and Phone camera. | So he can compare quality on his own phone. | Yes |
| D3 | 2026-12-03 | File name = test ID, shot number, shot name: `T1042_03_Front-pre.jpg`. | Sorts in shot order and reads at a glance. | Yes |
| D4 | 2026-12-03 | Test ID is typed. Scanning a label is for later. | Smallest first version. | Yes |
| D5 | 2026-12-03 | Working name "Photo Guide". | Plain placeholder; naming is his call. | Not yet |
| D6 | 2026-12-03 | Photos are never changed: no stamps, no re-saving. Test ID and shot name live in the file name and the log. | Results must not change silently. | Not yet |
| D7 | 2026-12-03 | Test ID cleaning: spaces become `-`, symbols are dropped, 40 characters max, and the cleaned ID is shown before starting. | File names cannot hold every character; nothing is renamed out of sight. | Not yet |
| D8 | 2026-12-03 | A second photo of the same shot is kept as `_2`. Retake deletes the last one only after a question. | Never lose or overwrite a photo silently. | Not yet |
| D9 | 2026-12-03 | Every export includes a photo log CSV. | Traceability for reports. | Not yet |
| D10 | 2026-12-03 | The starter guide is a generic before/after list written for this tool, not taken from any test standard. | Standards are paid documents; his own shot lists go in the guide editor. | Not yet |
| D11 | 2026-12-03 | Repo is public. | Free GitHub hosting needs a public repo; code only, photos never leave the phone. Brent created it as Public himself. | Yes |
| D12 | 2026-12-03 | Photos with no guide are named after they are taken, numbered `X01`, `X02` in the order taken; an empty name stays "Photo"; notes live in the photo log, never on the photo. | Brent asked for a name-and-note prompt for inspections with no set order. Stored first, named second, so no photo is lost. | Feature: yes. Details: not yet |
| D13 | 2026-12-03 | v0.1.0 and v0.2.0 went straight to `main`. From here on, changes go through a pull request for his OK. | Nothing was live yet, and he asked for the feature during the first upload. | Not yet |
| D14 | 2026-12-11 | The app runs on Brent's own Pixel 8 in Chrome. No IT brief; rule 2 rewritten for this. | He takes work photos on his personal phone with permission; work provides no phone. | Yes |
| D15 | 2026-12-11 | Stay a web app. Native Android only if the web app falls short (parked). | v0.2.0 works well in real use; native is cheap on Android if ever needed. | Yes (said it is "pretty darn good") |
| D16 | 2026-12-11 | Photos are organized test → sample → stage → shot. One sample with no stages works and is named as today. | Many photos must be filed as they are taken; tests have several samples and stages. | Not yet |
| D17 | 2026-12-11 | A guide is a short skeleton of stages and always-taken shots; defect photos are unlimited, added at any time and numbered D01, D02. | Photo count varies with damage and report detail, so guides cannot predict it. | Not yet |
| D18 | 2026-12-11 | Simple first: the shooting screen keeps a few big buttons; extra options live in the guide editor or a menu (rule 11). | Brent wants more functions without it becoming overwhelming. | Yes (his ask) |
| D19 | 2026-12-11 | Names keep the test ID and use short stage codes: `TEST-01042-002_DRP_03_Front.jpg`, defects `TEST-01042-002_DRP_D04_Crushed-corner.jpg`. Stage codes (for example PRE, CON, DRP, VIB, POST) are set in the guide; full stage names live in the photo log. Today's names unchanged for one sample with no stages. | Every photo stays traceable outside its folder (reports, email); short codes keep names near 30 to 40 characters. | Yes (picked short codes, test ID kept) |
| D20 | 2026-12-11 | Sample number is a suffix on the test ID, always 3 digits: `TEST-01042-002`. Left off when a test has one sample. | Matches lab practice (test number plus specimen number) and what is written on the box; some tests have over 100 samples, and fixed padding keeps sorting right. | Yes |
| D21 | 2026-12-11 | Defect quick-pick: 8 broad categories (Crush, Deformation, Puncture, Tear, Scuff, Opening, Shift, Product damage) plus Other. Typed names are remembered; most used move to the top. Editable. | Brent: the photo shows the detail, so names stay broad; fewer choices are faster one-handed and group cleanly for counts and reports. First list of 18 replaced the same day. | Yes |
| D22 | 2026-12-12 | A `#` stage line with no code gets one made from the name: one word, first 3 letters (BEF); several words, first letter of each with numbers kept (AD, D12); a repeat gets 2 (AD2). Shown in the editor and on the start screen. | Readable, and stays unique for "After ..." stage names, where first-3-letters would give AFT, AFT2, AFT3. | Yes (picked 12 Dec) |
| D23 | 2026-12-12 | With stages, the shot number in the file name counts from 01 within each stage; samples are shot stage by stage, sample by sample within a stage. | Matches how a lab works (all units before, then all after drops) and keeps numbers short. | Yes (merged PR 3, 12 Dec) |
| D24 | 2026-12-12 | Guides saved before v0.3.0 keep reading every line as a shot until saved again; the editor warns first. | Rule 5: a saved guide is never reinterpreted silently. | Not yet |
