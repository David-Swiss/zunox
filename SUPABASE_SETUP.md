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

## 3. Configure authentication
In Authentication -> URL Configuration:
- Site URL: https://david-swiss.github.io
- Add Redirect URL: https://david-swiss.github.io/zunox/
- For a first test, email confirmation can remain enabled. Signup will then ask the player to confirm their email.

## Current implementation boundary
- Email/password signup and login use Supabase Auth.
- Player profiles and public global leaderboard views are created by the SQL script.
- The portal can read overall and per-game leaderboards.
- Score rows are currently user-owned, but client-submitted scores are NOT cheat-proof. Do not treat them as an official competitive ranking until score submission is moved behind server-side validation (for example, Supabase Edge Functions) and each game has a validated scoring flow.
- No password or service-role secret is stored in this repository.
