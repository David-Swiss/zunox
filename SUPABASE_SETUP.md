# ZUNOX account + leaderboard setup

## 1. Create the Supabase project
1. Create a project at https://supabase.com/dashboard
2. Open Project Settings -> API.
3. Copy the Project URL and the anon/public key.
4. Paste both into `assets/supabase-config.js`.
   Never use the service_role key in the website.

## 2. Create the database
1. Open SQL Editor in the Supabase dashboard.
2. Open `supabase/schema.sql` from this repository.
3. Run the complete SQL script.

## 3. Configure passwordless instant accounts
In the Supabase Dashboard:
1. Open Authentication -> Sign In / Providers (or Auth Providers).
2. Enable **Anonymous Sign-Ins**.
3. No email confirmation or password is used by this signup flow.

The ZUNOX form asks for a player name and an email address, then creates an anonymous Supabase session immediately. The email is saved only as unverified user metadata; it is NOT used to authenticate the player.

**Important limitations:** the account is tied to the current browser/device session. If the player clears site data, changes device, or loses the session, they cannot recover the account using the email address. Anyone can enter someone else's email because it is not verified. Do not use this as proof of identity or for valuable rewards. A real email-based passwordless login would require a one-time link/code sent to that email.

## Current implementation boundary
- Instant anonymous account creation uses Supabase Auth; no password, email confirmation, or login link.
- Player profiles and public global leaderboard views are created by the SQL script.
- The portal can read overall and per-game leaderboards.
- Score rows are currently user-owned, but client-submitted scores are NOT cheat-proof. Do not treat them as an official competitive ranking until score submission is moved behind server-side validation (for example, Supabase Edge Functions) and each game has a validated scoring flow.
- No password or service-role secret is stored in this repository.
