# Start here

**Current state (12 Dec 2026):** v0.8.0 (redesign step 2: home and review screens) is in a pull request waiting
for Brent's OK. v0.7.0 (step 1: shooting screen and one-tap defect names) was merged 12 Dec and is live. On 12 Dec
Brent pivoted to look, flow and usability: the redesign (steps R1 to R3 in `next-steps.md`) comes before build
items 6 to 8. Next: R3, progress grid, guide editor and Setup screen. The full-app plan is in `full-app-plan.md`.

## What this is

Photo Guide (working name): a phone web app for packaging test photos. Pick a guide, type a test ID, and
the camera walks you through the shots. Every photo is named and filed by test ID as you take it, so
nothing is renamed or sorted by hand afterwards. A free mode names each photo as you go, with an optional
note. Runs in Chrome on Brent's own Pixel 8. Created by Brent.

## Every build chat

1. Get the code: clone `brentzukowski/photo-guide`, make a branch for the item.
2. Read `rules.md` and `next-steps.md`. Read other docs only when the doc map says so.
3. Baseline tests: `node tests/e2e.mjs`. All must pass before you change anything.
4. Build **one** item from the build order. Add tests with hand-worked expected values.
5. Finish with the dev-session-wrap-up skill: tests, version bump, changelog, docs, pull request for Brent's OK,
   hand-test rows in the Sheet.

## Working with Brent

- Packaging engineer and lab manager, not a software engineer. Plain language, short, explain terms once.
- Decisions are his. Say so clearly and put your recommendation first.
- New goal, pivot or planning request: restate, recommend, then ask the 3 to 5 questions that matter most.
- If he says "run it" without answering, use your recommendations and list the calls you made.
- Hand-test Sheet: see the link in `next-steps.md` (Hand tests section).

## Doc map

| Doc | What it holds | Read when |
|-----|---------------|-----------|
| `rules.md` | Default and project rules | Every build chat |
| `next-steps.md` | Build order, waiting on Brent, parked, done | Every build chat |
| `full-app-plan.md` | Goal, design, Brent's answers, build order reasons | Building items 2 to 8, or any design question |
| `decisions.md` | Dated decisions D1+, with Brent's OK | Before changing names, files, numbering or anything a decision covers |
| `later.md` | Unscheduled ideas | Planning chats, or when Brent asks "what else" |
| `../CHANGELOG.md` | What each version changed | Wrap-up, or when checking past behaviour |
| `../README.md` | User-facing summary and privacy | When a change affects what users see |
