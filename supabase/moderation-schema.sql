-- ZUNOX moderation and admin audit schema
-- Run this entire file in Supabase SQL Editor.
create table if not exists public.user_restrictions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  restriction_type text not null check (restriction_type in ('ban','mute')),
  reason text not null check (char_length(reason) between 1 and 500),
  expires_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(user_id, restriction_type)
);
create index if not exists user_restrictions_user_idx on public.user_restrictions(user_id);
create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null references auth.users(id),
  target_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  reason text,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_created_idx on public.admin_audit_log(created_at desc);
alter table public.user_restrictions enable row level security;
alter table public.admin_audit_log enable row level security;
revoke all on public.user_restrictions from anon, authenticated;
revoke all on public.admin_audit_log from anon, authenticated;
grant all on public.user_restrictions to service_role;
grant all on public.admin_audit_log to service_role;

-- Muted accounts cannot submit new community feedback.
create or replace function public.zunox_is_muted(check_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_restrictions r
    where r.user_id = check_user
      and r.restriction_type = 'mute'
      and (r.expires_at is null or r.expires_at > now())
  );
$$;
revoke all on function public.zunox_is_muted(uuid) from public, anon;
grant execute on function public.zunox_is_muted(uuid) to authenticated;
drop policy if exists "Users submit own feedback" on public.feedback_reports;
create policy "Users submit own feedback" on public.feedback_reports
  for insert to authenticated
  with check (auth.uid() = user_id and not public.zunox_is_muted(auth.uid()));

-- Banned accounts cannot submit game scores even by calling the REST API directly.
create or replace function public.zunox_is_banned(check_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_restrictions r
    where r.user_id = check_user
      and r.restriction_type = 'ban'
      and (r.expires_at is null or r.expires_at > now())
  );
$$;
revoke all on function public.zunox_is_banned(uuid) from public, anon;
grant execute on function public.zunox_is_banned(uuid) to authenticated;
drop policy if exists "Users submit own scores" on public.game_scores;
create policy "Unbanned users submit own scores" on public.game_scores
  for insert to authenticated
  with check (auth.uid() = user_id and not public.zunox_is_banned(auth.uid()));
