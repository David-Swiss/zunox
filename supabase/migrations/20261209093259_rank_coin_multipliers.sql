CREATE OR REPLACE FUNCTION public.zunox_coin_multiplier(p_user_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case
    when p_user_id = '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid then 2.5::numeric
    when exists (select 1 from public.staff_roles sr where sr.user_id = p_user_id and sr.role = 'owner') then 2.5::numeric
    when exists (select 1 from public.staff_roles sr where sr.user_id = p_user_id and sr.role = 'mod') then 2.25::numeric
    else coalesce((select case e.free_rank_code
      when 'rookie' then 1.1::numeric when 'member' then 1.2::numeric
      when 'pro' then 1.4::numeric when 'elite' then 1.6::numeric
      when 'legend' then 2.0::numeric else 1.0::numeric end
      from public.player_rank_economy e where e.user_id = p_user_id), 1.0::numeric)
  end;
$function$
;

CREATE OR REPLACE FUNCTION public.zunox_fishing_action(p_user_id uuid, p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_admin_id constant uuid := '882282c8-df8a-4015-b901-f5ac3f3353b1';
  v_is_admin boolean := p_user_id = v_admin_id;
  v_profile public.zunox_fishing_profiles%rowtype;
  v_coins bigint;
  v_unlimited boolean := p_user_id = v_admin_id;
  v_now timestamptz := clock_timestamp();
  v_bait text;
  v_quantity integer;
  v_cost bigint;
  v_rod text;
  v_area text;
  v_fish jsonb;
  v_boost jsonb;
  v_inventory jsonb;
  v_boosts jsonb;
  v_earned bigint;
  v_multiplier integer;
  v_boost_id text;
  v_name text;
  v_rarity text;
  v_value bigint;
  v_pool jsonb;
  v_roll numeric;
  v_bait_bonus numeric := 0;
  v_state jsonb;
begin
  if p_user_id is null then raise exception 'Ungültiger Spieler.'; end if;
  if p_action not in ('fishing-state','fishing-cast','fishing-buy-bait','fishing-buy-rod','fishing-sell-fish','fishing-activate-boost') then
    raise exception 'Unbekannte Fishing-Aktion.';
  end if;

  insert into public.player_rank_economy(user_id, coins)
  values (p_user_id, 0) on conflict (user_id) do nothing;

  insert into public.zunox_fishing_profiles(user_id)
  values (p_user_id) on conflict (user_id) do nothing;

  select * into v_profile
  from public.zunox_fishing_profiles
  where user_id = p_user_id
  for update;

  select coins into v_coins
  from public.player_rank_economy
  where user_id = p_user_id
  for update;

  if p_action = 'fishing-buy-bait' then
    v_bait := coalesce(p_payload->>'baitId','');
    v_quantity := greatest(1, least(100, coalesce((p_payload->>'quantity')::integer, 1)));
    v_cost := case v_bait
      when 'worm' then 80 when 'shrimp' then 180 when 'glitter' then 350
      when 'lucky' then 500 when 'star' then 900 when 'pearl' then 1400
      when 'abyss' then 2200 when 'ancient' then 3500 else null end;
    if v_cost is null then raise exception 'Ungültiger Köder.'; end if;
    v_cost := v_cost * v_quantity;
    if not v_unlimited and v_coins < v_cost then raise exception 'Nicht genügend Coins.'; end if;
    v_profile.bait_inventory := coalesce(v_profile.bait_inventory,'{}'::jsonb)
      || jsonb_build_object(v_bait, coalesce((v_profile.bait_inventory->>v_bait)::integer,0) + v_quantity);
    if not v_unlimited then
      update public.player_rank_economy set coins = coins - v_cost, updated_at = v_now where user_id = p_user_id;
      insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
      values (p_user_id,'shop_purchase',-v_cost,'Fishing: Köder gekauft ('||v_quantity||'× '||v_bait||')');
    end if;
  elsif p_action = 'fishing-buy-rod' then
    v_rod := coalesce(p_payload->>'rodId','');
    v_cost := case v_rod when 'pro' then 2500 when 'crystal' then 8000 when 'king' then 25000 else null end;
    if v_cost is null then raise exception 'Ungültige Angelrute.'; end if;
    if v_rod = 'pro' and not (v_profile.owned_rods && array['pro','crystal','king']) then null;
    elsif v_rod = 'crystal' and not (v_profile.owned_rods && array['crystal','king']) then
      if not (v_profile.owned_rods && array['pro','king']) then raise exception 'Du benötigst zuerst die Pro-Angel.'; end if;
    elsif v_rod = 'king' and not (v_profile.owned_rods && array['crystal']) then
      raise exception 'Du benötigst zuerst die Kristall-Angel.';
    end if;
    if v_rod = any(v_profile.owned_rods) then raise exception 'Diese Angelrute besitzt du bereits.'; end if;
    if not v_unlimited and v_coins < v_cost then raise exception 'Nicht genügend Coins.'; end if;
    v_profile.owned_rods := array_append(v_profile.owned_rods, v_rod);
    if not v_unlimited then
      update public.player_rank_economy set coins = coins - v_cost, updated_at = v_now where user_id = p_user_id;
      insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
      values (p_user_id,'shop_purchase',-v_cost,'Fishing: Angelrute gekauft ('||v_rod||')');
    end if;
  elsif p_action = 'fishing-cast' then
    if not v_unlimited and v_coins < 1000 then raise exception 'Du benötigst mindestens 1.000 Coins für einen Angelwurf.'; end if;
    v_area := coalesce(p_payload->>'area','lake');
    if v_area not in ('lake','river','deep','reef','abyss') then raise exception 'Ungültiges Gewässer.'; end if;
    if v_area = 'river' and not (v_profile.owned_rods && array['pro','crystal','king']) then raise exception 'Du benötigst die Pro-Angel.'; end if;
    if v_area in ('deep','reef') and not (v_profile.owned_rods && array['crystal','king']) then raise exception 'Du benötigst die Kristall-Angel.'; end if;
    if v_area = 'abyss' and not ('king' = any(v_profile.owned_rods)) then raise exception 'Du benötigst die Königsangel.'; end if;
    v_bait := coalesce(p_payload->>'bait','none');
    if v_bait <> 'none' then
      if v_bait not in ('worm','shrimp','glitter','lucky','star','pearl','abyss','ancient') then raise exception 'Ungültiger Köder.'; end if;
      if coalesce((v_profile.bait_inventory->>v_bait)::integer,0) < 1 then raise exception 'Dieser Köder ist nicht mehr vorhanden.'; end if;
      v_profile.bait_inventory := jsonb_set(v_profile.bait_inventory,array[v_bait],to_jsonb(coalesce((v_profile.bait_inventory->>v_bait)::integer,0)-1),true);
      v_bait_bonus := case v_bait when 'worm' then 0.02 when 'shrimp' then 0.04 when 'glitter' then 0.06 when 'lucky' then 0.08 when 'star' then 0.10 when 'pearl' then 0.12 when 'abyss' then 0.14 when 'ancient' then 0.16 else 0 end;
    end if;
    if not v_unlimited then
      update public.player_rank_economy set coins = coins - 1000, updated_at = v_now where user_id = p_user_id;
      insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
      values (p_user_id,'shop_purchase',-1000,'Fishing: Angelwurf');
    end if;
    v_profile.last_cast_at := v_now;
    v_profile.total_catches := v_profile.total_catches + 1;
    v_roll := random();
    if v_roll < 0.045 then
      v_multiplier := case when random() < 0.08 then 5 when random() < 0.30 then 3 else 2 end;
      v_boost := jsonb_build_object('id',gen_random_uuid()::text,'multiplier',v_multiplier,'minutes',case v_multiplier when 5 then 5 when 3 then 10 else 15 end);
      v_profile.boost_inventory := coalesce(v_profile.boost_inventory,'[]'::jsonb) || jsonb_build_array(v_boost);
      v_state := jsonb_build_object('kind','booster','booster',v_boost);
    else
      v_rarity := case
        when random() < (0.012 + v_bait_bonus) then 'legendary'
        when random() < (0.075 + v_bait_bonus) then 'epic'
        when random() < (0.28 + v_bait_bonus) then 'rare'
        else 'common' end;
      v_pool := case v_area
        when 'lake' then '[{"name":"Rotfeder","base":75},{"name":"Barsch","base":110},{"name":"Karpfen","base":170},{"name":"Goldforelle","base":420}]'::jsonb
        when 'river' then '[{"name":"Silberlachs","base":240},{"name":"Flusshecht","base":330},{"name":"Stör","base":520},{"name":"Mondforelle","base":850}]'::jsonb
        when 'deep' then '[{"name":"Laternenfisch","base":520},{"name":"Tiefseeaal","base":760},{"name":"Geisterqualle","base":1100},{"name":"Kristallrochen","base":1800}]'::jsonb
        when 'reef' then '[{"name":"Papageifisch","base":420},{"name":"Perlenmuschel","base":700},{"name":"Korallenbarsch","base":950},{"name":"Sonnenrochen","base":1600}]'::jsonb
        else '[{"name":"Schattenaal","base":1200},{"name":"Abgrundhai","base":1900},{"name":"Uralter Krakenfisch","base":2800},{"name":"Leviathan-Schuppe","base":4500}]'::jsonb end;
      v_name := v_pool->(floor(random()*jsonb_array_length(v_pool))::integer)->>'name';
      v_value := case v_rarity when 'legendary' then 1200 when 'epic' then 500 when 'rare' then 180 else 0 end
        + coalesce((select (x->>'base')::bigint from jsonb_array_elements(v_pool) x where x->>'name'=v_name),75);
      v_value := round(v_value * case v_profile.owned_rods when array['wood'] then 1.0 else 1.0 end
        * case when 'king'=any(v_profile.owned_rods) then 1.6 when 'crystal'=any(v_profile.owned_rods) then 1.35 when 'pro'=any(v_profile.owned_rods) then 1.15 else 1 end)::bigint;
      v_fish := jsonb_build_object('id',gen_random_uuid()::text,'name',v_name,'rarity',v_rarity,'area',v_area,'value',v_value,'caughtAt',v_now);
      v_profile.fish_inventory := coalesce(v_profile.fish_inventory,'[]'::jsonb) || jsonb_build_array(v_fish);
      v_state := jsonb_build_object('kind','fish','fish',v_fish);
    end if;
  elsif p_action = 'fishing-sell-fish' then
    v_inventory := coalesce(v_profile.fish_inventory,'[]'::jsonb);
    if jsonb_array_length(v_inventory)=0 then raise exception 'Du hast keine Fische zum Verkaufen.'; end if;
    select coalesce(sum((x->>'value')::bigint),0) into v_earned from jsonb_array_elements(v_inventory) x;
    v_multiplier := case when v_profile.active_boost_expires_at > v_now then greatest(1,v_profile.active_boost_multiplier) else 1 end;
    v_earned := v_earned * v_multiplier;
    v_earned := round(v_earned * public.zunox_coin_multiplier(p_user_id))::bigint;
    v_profile.fish_inventory := '[]'::jsonb;
    if not v_unlimited then
      update public.player_rank_economy set coins = coins + v_earned, updated_at = v_now where user_id = p_user_id;
      insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
      values (p_user_id,'fish_sale',v_earned,'Fishing: '||jsonb_array_length(v_inventory)||' Fische verkauft (Boost ×'||v_multiplier||')');
    end if;
    v_state := jsonb_build_object('soldCount',jsonb_array_length(v_inventory),'earnedCoins',v_earned);
  elsif p_action = 'fishing-activate-boost' then
    v_boost_id := coalesce(p_payload->>'boostId','');
    if v_profile.active_boost_expires_at is not null and v_profile.active_boost_expires_at > v_now then
      raise exception 'Es ist bereits ein Booster aktiv.';
    end if;
    select x into v_boost from jsonb_array_elements(coalesce(v_profile.boost_inventory,'[]'::jsonb)) x where x->>'id'=v_boost_id limit 1;
    if v_boost is null then raise exception 'Booster nicht gefunden.'; end if;
    v_profile.boost_inventory := coalesce((select jsonb_agg(x) from jsonb_array_elements(v_profile.boost_inventory) x where x->>'id'<>v_boost_id),'[]'::jsonb);
    v_profile.active_boost_multiplier := (v_boost->>'multiplier')::integer;
    v_profile.active_boost_expires_at := v_now + ((v_boost->>'minutes')::integer * interval '1 minute');
    v_state := jsonb_build_object('activatedBoost',v_boost);
  end if;

  update public.zunox_fishing_profiles set
    owned_rods=v_profile.owned_rods,
    bait_inventory=v_profile.bait_inventory,
    fish_inventory=v_profile.fish_inventory,
    boost_inventory=v_profile.boost_inventory,
    active_boost_multiplier=v_profile.active_boost_multiplier,
    active_boost_expires_at=v_profile.active_boost_expires_at,
    total_catches=v_profile.total_catches,
    last_cast_at=v_profile.last_cast_at,
    updated_at=v_now
  where user_id=p_user_id;

  select coins into v_coins from public.player_rank_economy where user_id=p_user_id;
  return jsonb_build_object(
    'coins',case when v_unlimited then 9007199254740991 else coalesce(v_coins,0) end,
    'unlimitedCoins',v_unlimited,
    'coinMultiplier',public.zunox_coin_multiplier(p_user_id),
    'ownedRods',to_jsonb(v_profile.owned_rods),
    'baitInventory',v_profile.bait_inventory,
    'fishInventory',v_profile.fish_inventory,
    'boostInventory',v_profile.boost_inventory,
    'activeBoostMultiplier',v_profile.active_boost_multiplier,
    'activeBoostExpiresAt',v_profile.active_boost_expires_at,
    'totalCatches',v_profile.total_catches
  ) || coalesce(v_state,'{}'::jsonb);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.zunox_game_play_reward(p_user_id uuid, p_game_slug text, p_active_seconds integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_admin_id constant uuid := '882282c8-df8a-4015-b901-f5ac3f3353b1';
  v_allowed constant text[] := array[
    'chain-blast','drift-arena','farm','abyss-diver','aetherfall-rebuild',
    'ballstorm','chess','courtside-3pt','crystal-duel','flight-sim',
    'frontlines-1939','lumen-realm','neon-bastion','neon-swing',
    'panic-pizza','prism-relay','void-survivors','wobble-brawl',
    'neon-orbit','shooter'
  ];
  v_now timestamptz := clock_timestamp();
  v_today date := (clock_timestamp() at time zone 'utc')::date;
  v_slot bigint := floor(extract(epoch from clock_timestamp()) / 60)::bigint;
  v_coins bigint := 0;
  v_global_earned bigint := 0;
  v_game_earned bigint := 0;
  v_claim_id bigint;
  v_reward integer := 10;
  v_multiplier numeric := 1;
begin
  if p_user_id is null then raise exception 'Ungültiger Spieler.'; end if;
  if p_game_slug is null or not (p_game_slug = any(v_allowed)) then
    raise exception 'Dieses Spiel ist nicht für Coins freigeschaltet.';
  end if;
  if p_active_seconds is null or p_active_seconds < 50 or p_active_seconds > 75 then
    raise exception 'Ungültige Spielzeit-Belohnung.';
  end if;

  if p_user_id = v_admin_id then
    return jsonb_build_object('awarded', false, 'unlimitedCoins', true, 'coins', 9007199254740991, 'coinMultiplier', public.zunox_coin_multiplier(p_user_id));
  end if;

  insert into public.player_rank_economy(user_id, coins)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  select coins into v_coins
  from public.player_rank_economy
  where user_id = p_user_id
  for update;

  select coalesce(sum(coins_awarded), 0) into v_global_earned
  from public.zunox_game_reward_claims
  where user_id = p_user_id and claim_date = v_today;

  select coalesce(sum(coins_awarded), 0) into v_game_earned
  from public.zunox_game_reward_claims
  where user_id = p_user_id and claim_date = v_today and game_slug = p_game_slug;

  if v_global_earned >= 500 then
    return jsonb_build_object('awarded', false, 'capped', true, 'coins', coalesce(v_coins, 0), 'dailyLimit', 500);
  end if;
  if v_game_earned >= 100 then
    return jsonb_build_object('awarded', false, 'capped', true, 'coins', coalesce(v_coins, 0), 'gameDailyLimit', 100);
  end if;

  insert into public.zunox_game_reward_claims(user_id, game_slug, claim_slot, claim_date, coins_awarded)
  values (p_user_id, p_game_slug, v_slot, v_today, v_reward)
  on conflict (user_id, claim_slot) do nothing
  returning id into v_claim_id;

  if v_claim_id is null then
    return jsonb_build_object('awarded', false, 'duplicate', true, 'coins', coalesce(v_coins, 0));
  end if;

  v_multiplier := public.zunox_coin_multiplier(p_user_id);
  v_reward := round(10 * v_multiplier)::integer;

  update public.player_rank_economy
  set coins = coins + v_reward, updated_at = v_now
  where user_id = p_user_id
  returning coins into v_coins;

  insert into public.rank_transactions(user_id, transaction_type, coin_delta, note)
  values (p_user_id, 'game_reward', v_reward, 'ZUNOX Spielzeit: ' || p_game_slug || ' (aktive Minute)');

  return jsonb_build_object(
    'awarded', true,
    'earned', v_reward,
    'coinMultiplier', v_multiplier,
    'coins', coalesce(v_coins, 0),
    'gameSlug', p_game_slug,
    'dailyEarned', v_global_earned + v_reward,
    'gameDailyEarned', v_game_earned + v_reward
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.zunox_rank_heartbeat(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  r public.player_rank_economy%rowtype;
  elapsed bigint := 0;
  daily_bonus bigint := 0;
begin
  if p_user_id is null then raise exception 'Invalid player'; end if;

  insert into public.player_rank_economy(user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into r
  from public.player_rank_economy
  where user_id = p_user_id
  for update;

  if r.last_heartbeat_at is not null
     and r.last_heartbeat_at > now() - interval '2 minutes' then
    elapsed := least(90::bigint, greatest(0::bigint,
      floor(extract(epoch from (now() - r.last_heartbeat_at)))::bigint));
  end if;

  update public.player_rank_economy
  set playtime_seconds = playtime_seconds + elapsed,
      last_heartbeat_at = now(),
      premium_rank_code = null,
      free_rank_code = case
        when playtime_seconds + elapsed >= 360000 then 'legend'
        when playtime_seconds + elapsed >= 144000 then 'elite'
        when playtime_seconds + elapsed >= 54000 then 'pro'
        when playtime_seconds + elapsed >= 18000 then 'member'
        when playtime_seconds + elapsed >= 3600 then 'rookie'
        else 'unranked'
      end,
      updated_at = now()
  where user_id = p_user_id
  returning * into r;

  if r.last_daily_reward_at is distinct from current_date then
    daily_bonus := round(1000 * public.zunox_coin_multiplier(p_user_id))::bigint;
    update public.player_rank_economy
    set coins = coins + daily_bonus,
        last_daily_reward_at = current_date,
        updated_at = now()
    where user_id = p_user_id
    returning * into r;

    insert into public.rank_transactions(user_id, transaction_type, coin_delta, rank_code, note)
    values (p_user_id, 'daily_reward', daily_bonus, r.free_rank_code, 'Tägliche kostenlose ZUNOX-Coins');
  end if;

  return jsonb_build_object(
    'coins', r.coins,
    'playtimeSeconds', r.playtime_seconds,
    'freeRank', r.free_rank_code,
    'premiumRank', null,
    'supporterRank', r.supporter_rank_code,
    'staffRole', case when p_user_id = '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid then 'owner' else coalesce((select sr.role from public.staff_roles sr where sr.user_id = p_user_id), 'player') end,
    'coinMultiplier', public.zunox_coin_multiplier(p_user_id),
    'dailyBonus', daily_bonus,
    'lastDailyRewardAt', r.last_daily_reward_at
  );
end;
$function$
;
