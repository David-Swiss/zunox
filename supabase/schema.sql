-- ZUNOX Supabase setup
-- Run this whole file in Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.game_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  game_slug text not null,
  score bigint not null check (score >= 0),
  created_at timestamptz not null default now()
);
create index if not exists game_scores_game_score_idx on public.game_scores(game_slug, score desc);
create index if not exists game_scores_user_game_idx on public.game_scores(user_id, game_slug);

alter table public.profiles enable row level security;
alter table public.game_scores enable row level security;

drop policy if exists "Profiles are public" on public.profiles;
create policy "Profiles are public" on public.profiles for select using (true);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "Scores are public" on public.game_scores;
create policy "Scores are public" on public.game_scores for select using (true);
drop policy if exists "Users submit own scores" on public.game_scores;
create policy "Users submit own scores" on public.game_scores for insert with check (auth.uid() = user_id);

create or replace function public.create_profile_for_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  requested_name text;
begin
  requested_name := coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), 'Player-' || substr(new.id::text, 1, 8));
  insert into public.profiles(id, username)
  values (new.id, requested_name)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_zunox on auth.users;
create trigger on_auth_user_created_zunox
after insert on auth.users
for each row execute procedure public.create_profile_for_user();

create or replace view public.leaderboard_by_game with (security_invoker = true) as
select distinct on (s.game_slug, s.user_id)
  s.game_slug, s.user_id, p.username, s.score, s.created_at
from public.game_scores s
join public.profiles p on p.id = s.user_id
order by s.game_slug, s.user_id, s.score desc, s.created_at asc;

create or replace view public.leaderboard_overall with (security_invoker = true) as
select user_id, username, sum(score)::bigint as total_score, count(*)::int as games_played
from public.leaderboard_by_game
group by user_id, username;

grant select on public.profiles, public.game_scores to anon;
grant select on public.leaderboard_by_game to anon, authenticated;
grant select on public.leaderboard_overall to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert on public.game_scores to authenticated;

-- Community feedback reports submitted from the ZUNOX Feedback page.
create table if not exists public.feedback_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  report_type text not null check (report_type in ('bug', 'improvement', 'game')),
  game_name text,
  title text not null check (char_length(title) between 1 and 100),
  description text not null check (char_length(description) between 1 and 3000),
  status text not null default 'new' check (status in ('new', 'reviewing', 'done', 'closed')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_reports_created_idx on public.feedback_reports(created_at desc);
alter table public.feedback_reports enable row level security;
drop policy if exists "Users submit own feedback" on public.feedback_reports;
create policy "Users submit own feedback" on public.feedback_reports
  for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "Users read own feedback" on public.feedback_reports;
create policy "Users read own feedback" on public.feedback_reports
  for select to authenticated
  using (auth.uid() = user_id);
grant insert, select on public.feedback_reports to authenticated;

-- Ask PostgREST to refresh its schema cache so leaderboard views are visible.
notify pgrst, 'reload schema';
