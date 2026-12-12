# Rules

## Default rules

1. **No work data.** Public sources, synthetic test data and Brent's knowledge only. Real test photos, test IDs,
   shot lists and reports are work data: they stay on his phone and never go into the repo, docs, tests, chat or
   screenshots. Real numbers become editable settings with public defaults, listed under Parked.
2. **Built for Brent's phone.** Runs as a web app in Chrome on his personal Android phone (Pixel 8), served from
   GitHub Pages. He takes work photos on his own phone with permission, so no IT brief is needed.
   "Created by Brent" on screen and in outputs (photo log). No work, customer or vendor logos.
3. **Accuracy.** Numbers never change silently. Ask before any choice that changes a number and show the before and
   after values. Maths is public and sourced, formulas shown and editable. Estimates are labelled.
4. **Tests.** Never change an expected value to make a test pass. Expected values come from hand maths or an
   independent tool (for example Python's zipfile), never the app's own code.
5. **Inputs.** Nothing in an imported file (a guide, a settings file) is reinterpreted silently. File text is never
   inserted as raw HTML.
6. **Versions.** One version number, bumped every build, shown on the home screen and in the photo log.
7. **One build item per chat**, plain language, say when a decision is Brent's, no session-summary docs.
8. **New goals and pivots:** restate, recommend and ask before building.
9. **Safety first.** Before building a feature, check what personal data it touches and where copies end up, and
   keep it on the phone. Nothing personal (real locations, names, emails, accounts, keys, file paths with his user
   name, real photos) in the repo, docs, tests, commits, chat or screenshots. No network calls, uploads or cloud
   services on photos without his OK. The repo is public: check each commit for personal or work details.

## Project rules

10. **Never lose a photo.** Store it first, name it second. Nothing is deleted or overwritten without a question.
11. **Simple first.** The shooting screen stays at a few big buttons. A new feature must work with sensible
    defaults and no setup; extra options live in the guide editor or a "More" menu, never on the shooting screen
    unless Brent agrees.
12. **Updates never break saved work.** Tests in progress, saved guides and settings from the previous version
    must still open after an update. Each change to stored data gets an automated test that loads old data.
13. **File names are a promise.** Any change to the naming pattern is a decision for Brent, shown with before and
    after examples, and old exports are never renamed.
14. **Pull requests.** Changes go to `main` only through a pull request Brent has OKed (D13).
15. **Docs read as merged.** Docs only reach `main` when their pull request is merged, so write them as they will
    read then: never "waiting for OK" or "in a pull request". The current state is kept in one place, the top of
    `next-steps.md`; other docs point to it. What still needs Brent's yes goes under "Waiting on Brent" and
    "Open decisions".
