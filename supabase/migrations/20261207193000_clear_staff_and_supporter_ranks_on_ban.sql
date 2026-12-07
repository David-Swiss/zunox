create or replace function public.zunox_clear_banned_roles(p_user_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_roles_removed integer := 0;
  v_ranks_cleared integer := 0;
begin
  if p_user_id is null or p_user_id = '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid then
    raise exception 'Ungültiger Spieler für Bann-Bereinigung.';
  end if;
  delete from public.staff_roles where user_id = p_user_id;
  get diagnostics v_roles_removed = row_count;
  update public.player_rank_economy
  set supporter_rank_code = null, updated_at = now()
  where user_id = p_user_id and supporter_rank_code is not null;
  get diagnostics v_ranks_cleared = row_count;
  return jsonb_build_object('ok', true, 'roles_removed', v_roles_removed, 'supporter_ranks_cleared', v_ranks_cleared);
end;
$function$;
revoke all on function public.zunox_clear_banned_roles(uuid) from public, anon, authenticated;
grant execute on function public.zunox_clear_banned_roles(uuid) to service_role;