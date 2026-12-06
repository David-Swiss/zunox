# ZUNOX – General Quality Update
Stand: 6. Dezember 2026
Branch: `main`

## Umgesetzt
- Added `scripts/qa-games.mjs`, a dependency-free static QA runner for all game folders and legacy root-level game folders.
- Added `.github/workflows/game-qa.yml`; the QA runner executes on pushes to `main`, pull requests targeting `main`, and manual workflow dispatches.
- The runner parses inline JavaScript and every tracked game `.js`/`.mjs`/`.cjs` file with Node.js, then checks local script/style targets and relative JavaScript imports.
- Existing GitHub Pages deployment remains unchanged.

## Verifikation
- GitHub Actions run **ZUNOX Game QA #2** completed successfully.
- Result: **20 HTML pages and 147 JavaScript files checked**.
- Result: **no syntax errors and no missing local script, stylesheet, or relative import targets**.
- GitHub Pages deployment run **#841** completed successfully.

## Offene Risiken
- Static QA does not prove that a game is playable, balanced, visually correct, or free of runtime errors.
- No real desktop/iPad Safari gameplay session was run during this update.
- Open PR #2 (Drift Arena) and PR #16 (Lumen Realm) currently report merge conflicts / are not mergeable. They were not merged blindly.
- The next game-specific pass should prioritise the actual playtest blockers and Pizza Panic Rush's core gameplay, not add features without validating the current loop.

## Commits
- `be13f62` Add automated static QA for all ZUNOX games
- `4daefc1` Run game QA on pushes and pull requests
- `f038fc2` Handle browser ES modules in game QA
