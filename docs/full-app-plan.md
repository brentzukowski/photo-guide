# Full app plan

Everything under Design is built (v0.3.0 to v0.10.0) unless it says otherwise. What is next is in `next-steps.md`.

## Goal

Keep a LOT of test photos organized in real time, so nothing is renamed or sorted by hand after a test.
User friendly, customizable per test, and never overwhelming on the shooting screen.

## Brent's answers (11 Dec 2026)

- Main priority: many photos, organized as they are taken. Super organized, user friendly, customizable,
  because tests differ a lot in number and type of photos.
- IT is not a concern: work photos are taken on his personal phone, with permission (work provides none).
- Phone: Android, Pixel 8.
- No typical photo count: most photos are of defects, and how many depends on the test, the damage and how
  detailed the report must be.
- He has used v0.2.0 on real tests: "pretty darn good". Wants it streamlined, with more functions, but not
  overwhelming.

## Design

**Structure:** test → sample → stage → shot. A test can have several samples (units) and stages (for example
Before, After conditioning, After drops, After vibration). A test with one sample and no stages works and is
named exactly as today.

**A guide is a short skeleton.** It lists the stages and the few shots always taken. Defect photos come on top,
as many as needed, so the guide never has to predict the damage.

**Guide editor stays plain text.** One shot per line as now. A line starting with `#` starts a stage: a short code, then the full name. An
optional `*` marks a shot optional. Example:

```
# PRE Before
Front
Back
Top
# DRP After drops
Front
Back
Top
* Bottom
```

**Defect button.** On the shooting screen at any time. Shoot, then tap a name from an editable quick-pick list
(Crush, Puncture, Tear, Shift... see the starter list below) or type one, plus an optional typed or spoken note. Filed under
the current sample and stage, numbered D01, D02... within each sample and stage (D25). Built in v0.4.0.

**Names** (D19, Brent OKed 11 Dec: test ID kept in every name, short stage codes, aim under about 40 characters):

| Case | Example |
|------|---------|
| One sample, no stages (today) | `T-1042_03_Front.jpg` (unchanged) |
| Samples and stages | `TEST-01042-002_DRP_03_Front.jpg` (shot number counts from 01 in each stage, D23) |
| Defect | `TEST-01042-002_DRP_D04_Crushed-corner.jpg` |
| Free mode | `T-1042_X01_Corner-crush.jpg` (unchanged) |

**Folders on export:** `TEST-01042/` with a subfolder per sample (`TEST-01042-002/`) when there is more than one, plus the photo log CSV.

**Progress grid:** samples × stages, showing done and missing shots. Tap any cell to jump there. A warning
before finishing with required shots missing (never a block).

**Open tests list:** the home screen lists every unfinished test with its progress, since conditioning can keep a
test open for days.

**Shooting screen budget** (D31, v0.7.0): Defect, shutter, Skip in one row; Back a shot, Review, More below; the tag
opens the grid. Nothing else without Brent's OK (rule 11).

**Ghost overlay** (D41, v0.13.0): on a shot in stage 2 or later, the same sample's photo of the same shot from the
earliest earlier stage shows at 40% over the live view, to line up the after photo with the before one. A small
"Before (PRE): shown" button on the camera view hides it (to confirm with Brent, rule 11). On screen only; the saved
photo is the camera's picture alone.

**Before and after image** (D42, v0.14.0): from an after photo's sheet in Review, one new JPEG with the D41 before
photo on the left and the after photo on the right, a caption strip (stage and shot name) under each, named
`<after photo name>_vs_<before stage code>.jpg`. Saved or shared on demand; not stored in the app or in exports.

**Markup** (D45, v0.16.0; every photo from v0.16.1): from any photo's sheet in Review, arrow, oval and pen in one red with a white
edge, and Undo. Saved as a copy at full size, `<photo name>_marked.jpg`, kept with the photo (field `marked`, with
the marks so they can be edited) and exported, backed up and logged right after it. The photo itself never changes.

**Photo stamp** (D46, v0.17.0): a switch on each photo's sheet in Review, plus a default for new photos and the look in
Setup (items, size, background, position, colour, with a live preview). The stamp goes on a copy, `<photo name>_stamped.jpg`
(field `stamped`, remade when its text or the look changes), exported, backed up and logged after the photo. A marked photo
has one copy with marks and stamp, `_marked`.

**With no guide** (D43, D44, v0.15.0): the ghost is this test's last photo, or one picked from a strip on the camera
view for the next photo only. The new photo keeps that pair (one optional field, `pairWith`). In Review the image
uses the pair, or the strip asks; named `<after name>_vs_<before X number>.jpg`.

**Defect quick-pick starter list** (D21, revised 11 Dec: broad categories, the photo shows the detail):
Crush, Deformation (bulge, buckle, dent), Puncture, Tear, Scuff, Opening (seam, tape, flap), Shift (product or load),
Product damage, then Other to type a name. Typed names are remembered and offered next time; the most used
names move to the top. Where the damage is (corner, edge, face) goes in the optional note, or a location tag later.

## Build order

See `next-steps.md`. Structure comes first because names, folders, defects and the grid all hang off it.

## Open questions

1. ~~D19 naming~~: decided 11 Dec, short codes with test ID kept. Stage line with no code: built 12 Dec as D22
   (code made from the name: BEF, AD, D12), Brent's pick. Brent's test IDs look like `TEST-#####`.
2. ~~Sample numbering~~: decided 11 Dec (D20), suffix on the test ID, 3 digits: `TEST-01042-002`.
3. ~~Quick-pick starter list~~: decided 11 Dec (D21), see the starter list above.
4. Repeat blocks (for example one stage per drop, 17 drops): needed, or can stages be typed out? Still open; it is
   one of the likely picks for item 8 (`later.md`).
