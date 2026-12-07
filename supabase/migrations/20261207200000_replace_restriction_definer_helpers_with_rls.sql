create policy "Users read own restrictions"
on public.user_restrictions
for select
to authenticated
using ((select auth.uid()) = user_id);

grant select on public.user_restrictions to authenticated;

create or replace function public.zunox_is_banned(check_user uuid)
returns boolean language sql stable security invoker set search_path = public
as $function$
  select case when check_user is distinct from auth.uid() then false else exists (
    select 1 from public.user_restrictions r where r.user_id = check_user and r.restriction_type = 'ban' and (r.expires_at is null or r.expires_at > now())
  ) end;
$function$;

create or replace function public.zunox_is_muted(check_user uuid)
returns boolean language sql stable security invoker set search_path = public
as $function$
  select case when check_user is distinct from auth.uid() then false else exists (
    select 1 from public.user_restrictions r where r.user_id = check_user and r.restriction_type = 'mute' and (r.expires_at is null or r.expires_at > now())
  ) end;
$function$;

revoke all on function public.zunox_is_banned(uuid) from public, anon;
revoke all on function public.zunox_is_muted(uuid) from public, anon;
grant execute on function public.zunox_is_banned(uuid) to authenticated;
grant execute on function public.zunox_is_muted(uuid) to authenticated;