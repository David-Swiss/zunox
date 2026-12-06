-- ZUNOX rank economy. Apply with Supabase migration; keep these tables server-only.
create table if not exists public.player_rank_economy (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins bigint not null default 0 check (coins >= 0),
  playtime_seconds bigint not null default 0 check (playtime_seconds >= 0),
  free_rank_code text not null default 'unranked',
  premium_rank_code text,
  last_heartbeat_at timestamptz,
  last_daily_reward_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint player_rank_economy_free_rank_check check (free_rank_code in ('unranked','rookie','member','pro','elite','legend')),
  constraint player_rank_economy_premium_rank_check check (premium_rank_code is null or premium_rank_code in ('vip','vip_plus','mvp','mvp_plus'))
);
create table if not exists public.rank_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('daily_reward','rank_purchase','admin_adjustment')),
  coin_delta bigint not null,
  rank_code text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists rank_transactions_user_created_idx on public.rank_transactions(user_id, created_at desc);
alter table public.player_rank_economy enable row level security;
alter table public.rank_transactions enable row level security;
revoke all on public.player_rank_economy from anon, authenticated;
revoke all on public.rank_transactions from anon, authenticated;
grant all on public.player_rank_economy to service_role;
grant all on public.rank_transactions to service_role;

create or replace function public.zunox_rank_heartbeat(p_user_id uuid)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare r public.player_rank_economy%rowtype; daily_bonus bigint := 0;
begin
  if p_user_id is null then raise exception 'Invalid player'; end if;
  insert into public.player_rank_economy(user_id) values (p_user_id) on conflict (user_id) do nothing;
  update public.player_rank_economy
  set playtime_seconds = playtime_seconds + case
        when last_heartbeat_at is not null and last_heartbeat_at > now() - interval '2 minutes'
        then least(90::bigint, greatest(0::bigint, floor(extract(epoch from (now() - last_heartbeat_at)))::bigint))
        else 0 end,
      last_heartbeat_at = now(),
      free_rank_code = case
        when playtime_seconds + case when last_heartbeat_at is not null and last_heartbeat_at > now() - interval '2 minutes' then least(90::bigint, greatest(0::bigint, floor(extract(epoch from (now() - last_heartbeat_at)))::bigint)) else 0 end >= 360000 then 'legend'
        when playtime_seconds + case when last_heartbeat_at is not null and last_heartbeat_at > now() - interval '2 minutes' then least(90::bigint, greatest(0::bigint, floor(extract(epoch from (now() - last_heartbeat_at)))::bigint)) else 0 end >= 144000 then 'elite'
        when playtime_seconds + case when last_heartbeat_at is not null and last_heartbeat_at > now() - interval '2 minutes' then least(90::bigint, greatest(0::bigint, floor(extract(epoch from (now() - last_heartbeat_at)))::bigint)) else 0 end >= 54000 then 'pro'
        when playtime_seconds + case when last_heartbeat_at is not null and last_heartbeat_at > now() - interval '2 minutes' then least(90::bigint, greatest(0::bigint, floor(extract(epoch from (now() - last_heartbeat_at)))::bigint)) else 0 end >= 18000 then 'member'
        when playtime_seconds + case when last_heartbeat_at is not null and last_heartbeat_at > now() - interval '2 minutes' then least(90::bigint, greatest(0::bigint, floor(extract(epoch from (now() - last_heartbeat_at)))::bigint)) else 0 end >= 3600 then 'rookie'
        else 'unranked' end,
      updated_at = now()
  where user_id = p_user_id returning * into r;
  if r.last_daily_reward_at is distinct from current_date then
    daily_bonus := case r.premium_rank_code when 'vip' then 200 when 'vip_plus' then 300 when 'mvp' then 500 when 'mvp_plus' then 750 else 100 end;
    update public.player_rank_economy set coins = coins + daily_bonus, last_daily_reward_at = current_date, updated_at = now()
      where user_id = p_user_id returning * into r;
    insert into public.rank_transactions(user_id, transaction_type, coin_delta, rank_code, note)
      values (p_user_id, 'daily_reward', daily_bonus, r.premium_rank_code, 'Tägliche ZUNOX-Coins');
  end if;
  return jsonb_build_object('coins',r.coins,'playtimeSeconds',r.playtime_seconds,'freeRank',r.free_rank_code,'premiumRank',r.premium_rank_code,'dailyBonus',daily_bonus,'lastDailyRewardAt',r.last_daily_reward_at);
end; $$;

create or replace function public.zunox_purchase_rank(p_user_id uuid,p_rank_code text)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare r public.player_rank_economy%rowtype; new_cost bigint; old_cost bigint := 0; charge bigint; new_order int; old_order int := 0;
begin
  if p_rank_code not in ('vip','vip_plus','mvp','mvp_plus') then raise exception 'Ungültiger Premium-Rang'; end if;
  new_order := case p_rank_code when 'vip' then 1 when 'vip_plus' then 2 when 'mvp' then 3 else 4 end;
  new_cost := case p_rank_code when 'vip' then 1000 when 'vip_plus' then 2500 when 'mvp' then 5000 else 10000 end;
  insert into public.player_rank_economy(user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into r from public.player_rank_economy where user_id = p_user_id for update;
  old_order := case r.premium_rank_code when 'vip' then 1 when 'vip_plus' then 2 when 'mvp' then 3 when 'mvp_plus' then 4 else 0 end;
  old_cost := case r.premium_rank_code when 'vip' then 1000 when 'vip_plus' then 2500 when 'mvp' then 5000 when 'mvp_plus' then 10000 else 0 end;
  if new_order <= old_order then raise exception 'Du hast diesen Rang bereits oder einen höheren Rang'; end if;
  charge := new_cost - old_cost;
  if r.coins < charge then raise exception 'Nicht genügend ZUNOX-Coins'; end if;
  update public.player_rank_economy set coins = coins - charge,premium_rank_code = p_rank_code,updated_at = now() where user_id = p_user_id returning * into r;
  insert into public.rank_transactions(user_id,transaction_type,coin_delta,rank_code,note)
    values (p_user_id,'rank_purchase',-charge,p_rank_code,'Premium-Rang mit ZUNOX-Coins freigeschaltet');
  return jsonb_build_object('coins',r.coins,'premiumRank',r.premium_rank_code,'charged',charge);
end; $$;

revoke all on function public.zunox_rank_heartbeat(uuid) from public,anon,authenticated;
revoke all on function public.zunox_purchase_rank(uuid,text) from public,anon,authenticated;
grant execute on function public.zunox_rank_heartbeat(uuid) to service_role;
grant execute on function public.zunox_purchase_rank(uuid,text) to service_role;

-- Admin-only RPCs: keep the underlying tables out of the public Data API.
create or replace function public.zunox_admin_rank_data()
returns jsonb language sql security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', user_id, 'coins', coins, 'playtime_seconds', playtime_seconds,
    'free_rank_code', free_rank_code, 'premium_rank_code', premium_rank_code
  ) order by updated_at desc), '[]'::jsonb)
  from public.player_rank_economy;
$$;

create or replace function public.zunox_admin_set_rank(p_user_id uuid, p_rank_code text)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare r public.player_rank_economy%rowtype;
begin
  if p_user_id is null then raise exception 'Ungültiger Spieler'; end if;
  if p_rank_code is not null and p_rank_code not in ('vip','vip_plus','mvp','mvp_plus') then raise exception 'Ungültiger Premium-Rang'; end if;
  insert into public.player_rank_economy(user_id,premium_rank_code)
    values (p_user_id,p_rank_code)
    on conflict (user_id) do update set premium_rank_code=excluded.premium_rank_code,updated_at=now()
    returning * into r;
  insert into public.rank_transactions(user_id,transaction_type,coin_delta,rank_code,note)
    values (p_user_id,'admin_adjustment',0,p_rank_code,'Premium-Rang durch Admin gesetzt');
  return jsonb_build_object('user_id',r.user_id,'premium_rank_code',r.premium_rank_code);
end; $$;

revoke all on function public.zunox_admin_rank_data() from public,anon,authenticated;
revoke all on function public.zunox_admin_set_rank(uuid,text) from public,anon,authenticated;
grant execute on function public.zunox_admin_rank_data() to service_role;
grant execute on function public.zunox_admin_set_rank(uuid,text) to service_role;
