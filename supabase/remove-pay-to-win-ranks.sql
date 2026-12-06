-- Applied migration: remove_pay_to_win_ranks
-- See Supabase migration history for the live applied migration.
-- This file is kept in GitHub as the source record of the Free-to-Play conversion.

update public.player_rank_economy
set premium_rank_code = null, updated_at = now()
where premium_rank_code is not null;

drop function if exists public.zunox_purchase_rank(uuid, text);

create or replace function public.zunox_rank_heartbeat(p_user_id uuid)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare r public.player_rank_economy%rowtype; elapsed bigint := 0; daily_bonus bigint := 0;
begin
  if p_user_id is null then raise exception 'Invalid player'; end if;
  insert into public.player_rank_economy(user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into r from public.player_rank_economy where user_id = p_user_id for update;
  if r.last_heartbeat_at is not null and r.last_heartbeat_at > now() - interval '2 minutes' then
    elapsed := least(90::bigint, greatest(0::bigint, floor(extract(epoch from (now() - r.last_heartbeat_at)))::bigint));
  end if;
  update public.player_rank_economy
  set playtime_seconds = playtime_seconds + elapsed, last_heartbeat_at = now(), premium_rank_code = null,
      free_rank_code = case
        when playtime_seconds + elapsed >= 360000 then 'legend'
        when playtime_seconds + elapsed >= 144000 then 'elite'
        when playtime_seconds + elapsed >= 54000 then 'pro'
        when playtime_seconds + elapsed >= 18000 then 'member'
        when playtime_seconds + elapsed >= 3600 then 'rookie'
        else 'unranked' end,
      updated_at = now()
  where user_id = p_user_id returning * into r;
  if r.last_daily_reward_at is distinct from current_date then
    daily_bonus := 100;
    update public.player_rank_economy set coins = coins + daily_bonus, last_daily_reward_at = current_date, updated_at = now()
    where user_id = p_user_id returning * into r;
    insert into public.rank_transactions(user_id, transaction_type, coin_delta, rank_code, note)
    values (p_user_id, 'daily_reward', daily_bonus, r.free_rank_code, 'Tägliche kostenlose ZUNOX-Coins');
  end if;
  return jsonb_build_object('coins',r.coins,'playtimeSeconds',r.playtime_seconds,'freeRank',r.free_rank_code,'premiumRank',null,'dailyBonus',daily_bonus,'lastDailyRewardAt',r.last_daily_reward_at);
end; $$;

create or replace function public.zunox_admin_set_rank(p_user_id uuid, p_rank_code text)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare r public.player_rank_economy%rowtype;
begin
  if p_user_id is null then raise exception 'Ungültiger Spieler'; end if;
  if p_rank_code is not null then raise exception 'Premium-Ränge sind deaktiviert. Spieler-Ränge werden erspielt.'; end if;
  insert into public.player_rank_economy(user_id,premium_rank_code) values (p_user_id,null)
  on conflict (user_id) do update set premium_rank_code=null,updated_at=now() returning * into r;
  insert into public.rank_transactions(user_id,transaction_type,coin_delta,rank_code,note)
  values (p_user_id,'admin_adjustment',0,null,'Premium-Rang entfernt – ZUNOX Free-to-Play');
  return jsonb_build_object('user_id',r.user_id,'premium_rank_code',null);
end; $$;

revoke all on function public.zunox_rank_heartbeat(uuid) from public, anon, authenticated;
grant execute on function public.zunox_rank_heartbeat(uuid) to service_role;
revoke all on function public.zunox_admin_set_rank(uuid,text) from public, anon, authenticated;
grant execute on function public.zunox_admin_set_rank(uuid,text) to service_role;
