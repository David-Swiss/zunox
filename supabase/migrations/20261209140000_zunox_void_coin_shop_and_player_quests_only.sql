-- ZUNOX coin economy for Void Survivors.
create table if not exists public.zunox_void_upgrades (
  user_id uuid primary key references auth.users(id) on delete cascade,
  hull_level smallint not null default 0 check (hull_level between 0 and 10),
  regen_level smallint not null default 0 check (regen_level between 0 and 5),
  xp_level smallint not null default 0 check (xp_level between 0 and 10),
  magnet_level smallint not null default 0 check (magnet_level between 0 and 8),
  updated_at timestamptz not null default now()
);

create table if not exists public.zunox_void_revives (
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid not null,
  purchased_at timestamptz not null default now(),
  coin_cost integer not null default 600 check (coin_cost >= 0),
  primary key (user_id, run_id)
);

alter table public.zunox_void_upgrades enable row level security;
alter table public.zunox_void_revives enable row level security;
revoke all on public.zunox_void_upgrades, public.zunox_void_revives from anon, authenticated;
grant all on public.zunox_void_upgrades, public.zunox_void_revives to service_role;

alter table public.rank_transactions drop constraint if exists rank_transactions_transaction_type_check;
alter table public.rank_transactions add constraint rank_transactions_transaction_type_check
  check (transaction_type = any (array[
    'daily_reward','rank_purchase','admin_adjustment','shop_purchase',
    'fish_sale','game_reward','quest','game_purchase'
  ]::text[]));

-- Team quests are retired. The team workspace remains for tickets and chat only.
update public.zunox_quests set active = false where audience = 'team';

create or replace function public.zunox_void_shop_purchase(
  p_user_id uuid,
  p_item_id text,
  p_run_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_coins bigint;
  v_new_coins bigint;
  v_level integer := 0;
  v_max_level integer := 0;
  v_base_price integer := 0;
  v_price integer := 0;
  v_label text := '';
  v_unlimited boolean := false;
  v_inserted integer := 0;
  v_rank text;
begin
  if p_user_id is null then raise exception 'Bitte anmelden.'; end if;

  insert into public.player_rank_economy(user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select coins, free_rank_code into v_coins, v_rank
  from public.player_rank_economy
  where user_id = p_user_id
  for update;

  v_unlimited := p_user_id = '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid;

  if p_item_id = 'revive' then
    if p_run_id is null then raise exception 'Run-ID fehlt.'; end if;
    v_base_price := 600;
    v_label := 'Void Survivors: Notfall-Revive';
  else
    insert into public.zunox_void_upgrades(user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;

    if p_item_id = 'hull' then
      select hull_level into v_level from public.zunox_void_upgrades where user_id = p_user_id for update;
      v_max_level := 10; v_base_price := 300; v_label := 'Void Survivors: Verstärkte Hülle';
    elsif p_item_id = 'regen' then
      select regen_level into v_level from public.zunox_void_upgrades where user_id = p_user_id for update;
      v_max_level := 5; v_base_price := 500; v_label := 'Void Survivors: Nano-Regeneration';
    elsif p_item_id = 'xp' then
      select xp_level into v_level from public.zunox_void_upgrades where user_id = p_user_id for update;
      v_max_level := 10; v_base_price := 350; v_label := 'Void Survivors: XP-Verstärker';
    elsif p_item_id = 'magnet' then
      select magnet_level into v_level from public.zunox_void_upgrades where user_id = p_user_id for update;
      v_max_level := 8; v_base_price := 250; v_label := 'Void Survivors: Gravitations-Sammler';
    else
      raise exception 'Dieses Upgrade gibt es nicht.';
    end if;
    if v_level >= v_max_level then raise exception 'Maximale Upgrade-Stufe bereits erreicht.'; end if;
  end if;

  v_price := case when v_unlimited then 0 else v_base_price * (v_level + 1) end;
  if not v_unlimited and v_coins < v_price then
    raise exception 'Nicht genug Coins. Benötigt: %', v_price;
  end if;

  if p_item_id = 'revive' then
    insert into public.zunox_void_revives(user_id, run_id, coin_cost)
    values (p_user_id, p_run_id, v_price)
    on conflict (user_id, run_id) do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted = 0 then raise exception 'In diesem Run wurde bereits ein Revive verwendet.'; end if;
  elsif p_item_id = 'hull' then
    update public.zunox_void_upgrades set hull_level = hull_level + 1, updated_at = now() where user_id = p_user_id;
    v_level := v_level + 1;
  elsif p_item_id = 'regen' then
    update public.zunox_void_upgrades set regen_level = regen_level + 1, updated_at = now() where user_id = p_user_id;
    v_level := v_level + 1;
  elsif p_item_id = 'xp' then
    update public.zunox_void_upgrades set xp_level = xp_level + 1, updated_at = now() where user_id = p_user_id;
    v_level := v_level + 1;
  elsif p_item_id = 'magnet' then
    update public.zunox_void_upgrades set magnet_level = magnet_level + 1, updated_at = now() where user_id = p_user_id;
    v_level := v_level + 1;
  end if;

  if not v_unlimited then
    update public.player_rank_economy
    set coins = coins - v_price, updated_at = now()
    where user_id = p_user_id
    returning coins into v_new_coins;
    insert into public.rank_transactions(user_id, transaction_type, coin_delta, rank_code, note)
    values (p_user_id, 'game_purchase', -v_price, v_rank, v_label);
  else
    v_new_coins := v_coins;
  end if;

  return jsonb_build_object(
    'ok', true,
    'itemId', p_item_id,
    'level', v_level,
    'price', v_price,
    'coins', case when v_unlimited then 9007199254740991 else v_new_coins end,
    'unlimitedCoins', v_unlimited
  );
end;
$function$;

revoke all on function public.zunox_void_shop_purchase(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.zunox_void_shop_purchase(uuid, text, uuid) to service_role;
