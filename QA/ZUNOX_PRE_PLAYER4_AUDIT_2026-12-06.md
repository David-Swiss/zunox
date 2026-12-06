# ZUNOX Pre-Player-4 Audit
Stand: 6. Dezember 2026  
Repository: `David-Swiss/zunox`, Branch `main`

## Scope and honest test boundary
- Inspected the current repository tree: 210 tracked files and 19 game entry pages (14 under `games/`, five at the repository root).
- Inspected the portal, admin page, all 19 game entry pages, shared game access script, rank SQL, active Supabase Edge Function, and inventoried/fetched all 127 tracked JavaScript files.
- Performed static checks of page structure, navigation targets, button identifiers, script includes, and backend object availability.
- This is not a claim that every game was manually played or every UI control clicked in a real browser. No authenticated browser session or iPad Safari automation was available.

## Critical findings fixed on main
1. **Nested game access path:** `assets/zunox-access.js` used a document-relative path for `supabase-config.js`. On nested `/games/<slug>/` pages that resolved to the wrong directory and could leave the access overlay stuck. The script now resolves assets from its own absolute script URL and links back to the actual portal account page.
2. **Duplicate access script tags:** Removed duplicate `zunox-access.js` includes from Aetherfall, Ballstorm, Courtside 3PT, Crystal Duel, and Flight Sim.
3. **Daily mission navigation:** Replaced the unsupported `#library` target with the supported `#games` route.
4. **Rank visibility:** Added a live rank badge to the account profile, so the rank is visible on mobile even when the compact header hides the profile chip.
5. **Deployment-source drift:** The GitHub copy of `supabase/functions/admin-api/index.ts` was behind the active deployed Edge Function. Synced the repository source to active version 13 so future deployments do not accidentally remove username auth, inbox, rank, and moderation actions.

## Backend checks
- Supabase `admin-api`: ACTIVE, version 13.
- Confirmed handlers in the deployed function for username registration/login, password setup, rank info/heartbeat/purchase, inbox/read, report status, admin rank assignment, private messages, announcements, restrictions, and admin data.
- Confirmed rank RPCs exist: `zunox_rank_heartbeat`, `zunox_purchase_rank`, `zunox_admin_rank_data`, `zunox_admin_set_rank`.
- Rank RPCs are SECURITY INVOKER; rank economy tables have RLS enabled and are not directly readable by anon/authenticated roles.
- Confirmed RLS enabled on `game_scores`, `profiles`, `inbox_messages`, `player_rank_economy`, and `rank_transactions`. Public SELECT is granted only where expected for public profile/leaderboard reads; inbox and rank economy tables are not directly readable by player roles.
- Confirmed the auth-user-created trigger creates a profile for a newly registered player.

## Current database snapshot
- Profiles: 3
- Initialized rank economy rows: 2
- Rank transactions: 2
- Game scores: 0

The fourth player can register through the existing username flow; the auth trigger creates their profile and the first rank heartbeat initializes their rank-economy row. The leaderboard will remain empty until games actually submit scores.

## Remaining work / not certified yet
- **No end-to-end browser QA:** Need to click every portal/admin/game control on desktop and iPad Safari, including signup, login, inbox popup, rank purchase, report completion, ban/mute, game start/restart/pause/save, and return navigation.
- **Game-specific playtests:** Lumen Realm door/key/portal progression and Drift Arena handling still need real playtesting. Do not treat their older bug reports as proven fixed.
- **Chess:** still has a CDN dependency for chess.js; the fallback improves resilience but this is not a fully offline engine bundle.
- **Scores:** the database currently contains zero game scores; actual score submission and leaderboard end-to-end flow remains unverified.
- **Payments:** CHF checkout is not connected. Coin-based premium-rank purchases are implemented; real-money purchases must remain unavailable until a payment provider and proper account/guardian arrangements are set up.
- **Button wiring static scans are heuristic:** buttons controlled by external modules or generated templates cannot be certified solely from HTML identifier counts.

## Commits
- `f5938f2` Fix nested-game Supabase asset resolution
- `efe9c26`, `2a5d7e1`, `e4ffa80`, `8557361`, `8cf47b4` Remove duplicate access-script includes
- `2191994` Show rank on account profile
- `10332bc` Fix daily mission route
- `6cca0d3` Sync Admin API source with active deployed v13
