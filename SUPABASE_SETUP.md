# ZUNOX – Supabase Setup

ZUNOX uses a public Supabase publishable key in `assets/supabase-config.js`. Never place a `service_role` or secret key in GitHub Pages or browser JavaScript.

## Current account flow
- Players register and sign in with a ZUNOX username and password through the `admin-api` Edge Function.
- The function maps usernames to internal synthetic email addresses. Players do not need to enter an email address.
- Sessions are stored in the browser so the player stays signed in on that device.
- A player can change or upgrade their password from the Account page.

## Database
1. Open the Supabase SQL Editor.
2. Run `supabase/schema.sql` for the initial profiles, scores and leaderboard objects.
3. Run `supabase/rank-system.sql` to create the server-only rank economy, coin ledger and rank RPCs.
4. The later moderation/inbox tables are managed separately and should not be dropped or recreated by rerunning the base schema. After the moderation tables and helper functions exist, run `supabase/security-hardening.sql` to limit ban/mute lookup helpers to the caller's own account.
5. Keep RLS enabled on all exposed tables.

## Leaderboard access model
- `profiles` and `game_scores` have public SELECT policies; only public profile fields and score rows are exposed.
- Anonymous visitors receive SELECT only on those tables and the leaderboard views.
- Authenticated players may insert scores only for their own `auth.uid()`.
- The leaderboard views use `security_invoker = true`, so the underlying table grants and RLS policies remain in force.
- Score submission is not cheat-proof while clients can submit arbitrary score values. Do not treat scores as prize-bearing or competitive until each game submits validated results through a server-side scoring flow.

## Rangsystem
- `player_rank_economy` und `rank_transactions` sind serverseitig geschützt; Browser-Clients erhalten keinen direkten Lese- oder Schreibzugriff. Die RPC-Funktionen laufen als `SECURITY INVOKER` und sind nur für `service_role` ausführbar.
- F2P-Ränge werden über aktive Spielzeit vergeben: Rookie 1 h, Member 5 h, Pro 15 h, Elite 40 h, Legend 100 h.
- Premium-Ränge VIP, VIP+, MVP und MVP+ sind dauerhaft und können mit ZUNOX-Coins freigeschaltet werden. Upgrades berechnen nur die Preisdifferenz.
- Tägliche Coin-Boni: F2P 100, VIP 200, VIP+ 300, MVP 500, MVP+ 750.
- CHF-Preise sind im Shop sichtbar, aber ein echter Checkout ist noch nicht verbunden. Es werden keine Zahlungsdaten im Browser gesammelt.

## Edge Functions
- `admin-api` is configured with `verify_jwt=false` because it validates the bearer token itself against Supabase Auth and checks the fixed admin UUID for privileged actions.
- The service-role key belongs only in Edge Function secrets. It must never be committed to this repository.
- Inbox messages, moderation, reports and admin audit records are accessed through the Edge Function, not direct client table grants.

## Security checks
After schema or policy changes:
- Verify RLS is enabled.
- Check that anonymous users can read the leaderboard but cannot insert scores.
- Check that authenticated users can insert only rows whose `user_id` matches their own account.
- Run Supabase Security and Performance Advisors and review any new findings.
