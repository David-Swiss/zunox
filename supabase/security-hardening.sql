-- ZUNOX security hardening for moderation lookup helpers.
-- These SECURITY DEFINER functions are used by RLS policies, but must not
-- disclose another player's restriction state through direct RPC calls.

create or replace function public.zunox_is_banned(check_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when check_user is distinct from auth.uid() then false
    else exists (
      select 1
      from public.user_restrictions r
      where r.user_id = check_user
        and r.restriction_type = 'ban'
        and (r.expires_at is null or r.expires_at > now())
    )
  end;
$$;

create or replace function public.zunox_is_muted(check_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when check_user is distinct from auth.uid() then false
    else exists (
      select 1
      from public.user_restrictions r
      where r.user_id = check_user
        and r.restriction_type = 'mute'
        and (r.expires_at is null or r.expires_at > now())
    )
  end;
$$;
