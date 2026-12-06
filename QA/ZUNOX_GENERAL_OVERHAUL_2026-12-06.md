# ZUNOX General Overhaul – 6 December 2026

## Changes shipped to main

### Portal and player UI
- Added game sorting: recommended order, newly tagged titles first, A–Z, Z–A and genre.
- Kept existing search, category filters and local favorites.
- Updated the root README to describe the current GitHub Pages project rather than the obsolete `/zuno/` address.

### Admin panel
- Added live overview counters for players, open reports, active bans and active mutes.
- Added player status filtering and report search/status filtering.
- Replaced browser prompt-based ban/mute input with a touch-friendly modal form.
- Improved focus visibility, responsive spacing, mobile table scrolling and dashboard hierarchy.

### Games
- Pizza Rush: added a 55-second delivery timer per order, a visible countdown, late-order damage, time-based delivery rewards and clearer menu instructions.
- Neon Swing: made the opening 260 metres more forgiving, reduced initial speed and gravity, eased rope retraction and reduced the later speed cap. Adjusted perfect-release threshold to remain achievable.
- Chess: added a second CDN source for chess.js and a readable startup error screen if both sources fail. Removed a duplicate ZUNOX access script include. Stockfish remains optional and uses the local fallback worker when unavailable.

### Supabase
- Corrected anonymous SELECT grants for `profiles` and `game_scores`.
- Restored `security_invoker = true` on both leaderboard views so underlying RLS remains effective.
- Verified an anonymous-role SELECT against `leaderboard_overall` succeeds. Current row count is zero because no game scores have been submitted yet.
- Hardened `zunox_is_banned` and `zunox_is_muted` so authenticated callers can only query their own restriction state. Added the matching SQL file under `supabase/security-hardening.sql`.
- Updated Supabase setup documentation.

## QA performed
- JavaScript syntax parsed for all 19 game-page inline script sets found on main.
- Re-parsed modified portal, admin, Pizza Rush, Neon Swing and Chess scripts after their updates.
- Parsed the updated Chess module source after removing module-only import/export declarations for syntax validation.
- Confirmed the leaderboard views use `security_invoker = true` and anonymous SELECT privileges are present.
- Supabase Security Advisor no longer reports the two leaderboard views as security-definer views.

## Not claimed as tested
- No real iPad/Safari playtest or visual screenshot comparison was available.
- No authenticated end-to-end test was run for admin moderation, player messages or game score submission.
- The leaderboard is technically readable but empty until games submit scores.
- Chess still depends on a CDN for chess.js; the fallback improves availability but is not fully offline.
- Existing open PRs for Drift Arena, Lumen Realm and Abyss Diver were not blindly merged because their branches have merge conflicts or stacked branch dependencies. They need separate conflict resolution and game QA.
- Supabase Advisors still report existing warnings about moderation helper SECURITY DEFINER functions, anonymous-access policies, password leak protection and missing foreign-key indexes. The moderation helper functions now restrict lookups to the caller's own UUID, but the advisor warning remains because they intentionally use SECURITY DEFINER to read the private restrictions table.

## Next highest-priority work
1. Resolve and test the Drift Arena and Lumen Realm branches against current main.
2. Finish the Pizza Rush redesign beyond the new timed delivery loop.
3. Replace the Chess CDN dependency with a committed local chess.js build for offline reliability.
4. Add server-validated score submission before treating the leaderboard as competitive.
5. Perform actual iPad Safari tests for touch controls, layout, save migration and admin actions.
