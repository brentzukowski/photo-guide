# Start here

**Current state:** kept in one place only, the top of `next-steps.md`. Do not repeat it here or in the README.

## What this is

Photo Guide (working name): a phone web app for packaging test photos. Pick a guide, type a test ID, and
the camera walks you through the shots. Every photo is named and filed by test ID as you take it, so
nothing is renamed or sorted by hand afterwards. A free mode names each photo as you go, with an optional
note. Runs in Chrome on Brent's own Pixel 8. Created by Brent.

## Every build chat

1. Get the code: clone `brentzukowski/photo-guide`, make a branch for the item.
2. Read `rules.md` and `next-steps.md`. Read other docs only when the doc map says so.
3. Check that no other chat is changing the same files (`index.html`, `next-steps.md`). If one is, wait for its
   pull request to merge and start from the new `main`.
4. Baseline tests: `node tests/e2e.mjs` (setup is in the README, "Run the tests"). All must pass before you
   change anything.
5. Build **one** item from the build order. Add tests with hand-worked expected values.
6. Finish with the dev-session-wrap-up skill: tests, version bump, changelog, docs, pull request for Brent's OK,
   hand-test rows in the Sheet. Write the docs as they will read once the pull request is merged (rule 15).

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
| `next-steps.md` | Current state, build order, audit fixes, waiting on Brent, parked, done | Every build chat |
| `decisions.md` | Dated decisions D1+, with Brent's OK; open decisions listed at the top | Before changing names, files, numbering or anything a decision covers |
| `full-app-plan.md` | Goal, Brent's answers, the design as built, open questions | Any design question, or planning the next feature |
| `later.md` | Unscheduled ideas | Planning chats, or when Brent asks "what else" |
| `../CHANGELOG.md` | What each version changed | Wrap-up, or when checking past behaviour |
| `../README.md` | User-facing summary, privacy, how to run the tests | When a change affects what users see, or to set up the tests |
