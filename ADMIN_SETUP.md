# ZUNOX Admin & Moderation Setup

The GitHub Pages files are only the frontend. Moderation decisions and the rotating admin code are enforced by the Supabase Edge Function.

## 1. Run the database SQL

In Supabase Dashboard → SQL Editor, run these files in order:

1. `supabase/schema.sql` (if it has not already been run)
2. `supabase/moderation-schema.sql`

The second file creates private restriction and audit tables, prevents muted users from submitting feedback, and blocks banned users from submitting scores through the REST API.

## 2. Create private rotating-code storage

Run `supabase/admin-code-schema.sql` in Supabase SQL Editor. It creates a private server-only secret store used by the 3-hour code and manual rotation.

## 3. Set the server-side secrets

In Supabase Dashboard → Project Settings → API, copy the **service_role secret key**. Never put it in GitHub, browser JavaScript, or a public message.

Find your own ZUNOX user UUID on the Account page after signing in. Set the following secrets for this Supabase project:

- `SUPABASE_URL`: `https://rwiujtykfjcbzxmiucds.supabase.co`
- `SUPABASE_ANON_KEY`: the project's publishable/anon key
- `SUPABASE_SERVICE_ROLE_KEY`: the private service_role key from Supabase
- `ADMIN_USER_ID`: your own ZUNOX Account UUID

Do not commit any of these values. Do not share the service_role key.

## 4. Deploy the Edge Function

From the repository root with Supabase CLI logged in:

```sh
supabase link --project-ref rwiujtykfjcbzxmiucds
supabase secrets set SUPABASE_URL="https://rwiujtykfjcbzxmiucds.supabase.co" SUPABASE_ANON_KEY="YOUR_PUBLISHABLE_KEY" SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_SECRET" ADMIN_USER_ID="YOUR_ACCOUNT_UUID"
supabase functions deploy admin-api --project-ref rwiujtykfjcbzxmiucds
```

The Edge Function checks the signed-in user against `ADMIN_USER_ID`. The service role key is used only inside the server function. The six-digit HMAC code changes every three hours and is required for moderation actions. The **Code neu würfeln** button immediately rotates the private secret and invalidates the old code; entering the current code is required to rotate it.

## 5. Open the dashboard

Sign in to ZUNOX with the admin account, then open:

`https://david-swiss.github.io/zunox/admin.html`

The dashboard supports player search, permanent/temporary bans, unbans, mutes/unmutes, feedback status updates, and moderation audit history.

## Important limitations

- Bans are tied to a Supabase account UUID. The current anonymous-account setup cannot reliably stop someone from creating a completely new account. Verified identity / account linking and additional abuse controls are needed to prevent alternate accounts.
- A mute currently blocks feedback submissions. There is no site-wide chat system to mute.
- A static GitHub Pages game can be visually blocked on direct entry, but truly authoritative enforcement of game state and scores requires each game to validate server-side score writes too.
- GitHub Pages cannot deploy Supabase Edge Functions. The database SQL and function deployment in steps 1–3 are required before the dashboard becomes live.
