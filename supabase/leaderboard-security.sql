-- ZUNOX security hardening
-- Applied to Supabase project rwiujtykfjcbzxmiucds on 2026-12-07.
--
-- The overall leaderboard must run with the caller's privileges. The underlying
-- leaderboard_by_game view is already SECURITY INVOKER and the source tables
-- expose only their intentionally public leaderboard/profile fields.
--
-- player_rank_economy is private (RLS enabled, no public SELECT grants/policies),
-- so this public view must not join it. Keep the column for API shape
-- compatibility, but return NULL rather than leaking private economy data.

create or replace view public.leaderboard_overall
with (security_invoker = true)
as
select
  l.user_id,
  l.username,
  l.total_score,
  l.games_played,
  null::text as supporter_rank_code
from (
  select
    g.user_id,
    g.username,
    sum(g.score)::bigint as total_score,
    count(*)::integer as games_played
  from public.leaderboard_by_game g
  group by g.user_id, g.username
) l;
