-- Randomize every new fishing booster duration (1–30 minutes), validate legacy inventory values,
-- and normalize expired active boosters. Existing inventories and coin balances are preserved.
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
  v_rng bytea;
  v_legendary_chance numeric;
  v_epic_chance numeric;
  v_rare_chance numeric;
  v_value_factor numeric;
  v_fish_size text;
  v_boost_minutes integer;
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

  if v_profile.active_boost_expires_at is not null and v_profile.active_boost_expires_at <= v_now then
    v_profile.active_boost_multiplier := 1;
    v_profile.active_boost_expires_at := null;
  end if;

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
    -- Cryptographically strong server-side rolls; never trust client randomness.
    v_rng := extensions.gen_random_bytes(4);
    v_roll := (
      get_byte(v_rng,0)::numeric * 16777216 +
      get_byte(v_rng,1)::numeric * 65536 +
      get_byte(v_rng,2)::numeric * 256 +
      get_byte(v_rng,3)::numeric
    ) / 4294967296;

    if v_roll < 0.045 then
      -- Booster tier distribution: ×2 72%, ×3 23%, ×5 5%.
      v_rng := extensions.gen_random_bytes(4);
      v_roll := (
        get_byte(v_rng,0)::numeric * 16777216 +
        get_byte(v_rng,1)::numeric * 65536 +
        get_byte(v_rng,2)::numeric * 256 +
        get_byte(v_rng,3)::numeric
      ) / 4294967296;
      v_multiplier := case when v_roll < 0.05 then 5 when v_roll < 0.28 then 3 else 2 end;
      -- Independent secure roll: every booster lasts a uniformly random 1–30 minutes.
      v_rng := extensions.gen_random_bytes(4);
      v_roll := (
        get_byte(v_rng,0)::numeric * 16777216 +
        get_byte(v_rng,1)::numeric * 65536 +
        get_byte(v_rng,2)::numeric * 256 +
        get_byte(v_rng,3)::numeric
      ) / 4294967296;
      v_boost_minutes := floor(v_roll * 30)::integer + 1;
      v_boost := jsonb_build_object('id',gen_random_uuid()::text,'multiplier',v_multiplier,'minutes',v_boost_minutes);
      v_profile.boost_inventory := coalesce(v_profile.boost_inventory,'[]'::jsonb) || jsonb_build_array(v_boost);
      v_state := jsonb_build_object('kind','booster','booster',v_boost);
    else
      -- Bait bonus is distributed across premium rarities, not independently rolled.
      v_legendary_chance := 0.012 + (v_bait_bonus * 0.10);
      v_epic_chance := 0.075 + (v_bait_bonus * 0.25);
      v_rare_chance := 0.28 + (v_bait_bonus * 0.65);
      v_rng := extensions.gen_random_bytes(4);
      v_roll := (
        get_byte(v_rng,0)::numeric * 16777216 +
        get_byte(v_rng,1)::numeric * 65536 +
        get_byte(v_rng,2)::numeric * 256 +
        get_byte(v_rng,3)::numeric
      ) / 4294967296;
      v_rarity := case
        when v_roll < v_legendary_chance then 'legendary'
        when v_roll < v_legendary_chance + v_epic_chance then 'epic'
        when v_roll < v_legendary_chance + v_epic_chance + v_rare_chance then 'rare'
        else 'common' end;

      v_pool := case v_area
        when 'lake' then '[{"name":"Rotfeder","base":75},{"name":"Barsch","base":110},{"name":"Karpfen","base":170},{"name":"Goldforelle","base":420}]'::jsonb
        when 'river' then '[{"name":"Silberlachs","base":240},{"name":"Flusshecht","base":330},{"name":"Stör","base":520},{"name":"Mondforelle","base":850}]'::jsonb
        when 'deep' then '[{"name":"Laternenfisch","base":520},{"name":"Tiefseeaal","base":760},{"name":"Geisterqualle","base":1100},{"name":"Kristallrochen","base":1800}]'::jsonb
        when 'reef' then '[{"name":"Papageifisch","base":420},{"name":"Perlenmuschel","base":700},{"name":"Korallenbarsch","base":950},{"name":"Sonnenrochen","base":1600}]'::jsonb
        else '[{"name":"Schattenaal","base":1200},{"name":"Abgrundhai","base":1900},{"name":"Uralter Krakenfisch","base":2800},{"name":"Leviathan-Schuppe","base":4500}]'::jsonb end;

      v_rng := extensions.gen_random_bytes(4);
      v_roll := (
        get_byte(v_rng,0)::numeric * 16777216 +
        get_byte(v_rng,1)::numeric * 65536 +
        get_byte(v_rng,2)::numeric * 256 +
        get_byte(v_rng,3)::numeric
      ) / 4294967296;
      v_name := v_pool->(floor(v_roll*jsonb_array_length(v_pool))::integer)->>'name';

      -- Each fish gets a random size/value factor from 0.85× to just under 1.25×.
      v_rng := extensions.gen_random_bytes(4);
      v_roll := (
        get_byte(v_rng,0)::numeric * 16777216 +
        get_byte(v_rng,1)::numeric * 65536 +
        get_byte(v_rng,2)::numeric * 256 +
        get_byte(v_rng,3)::numeric
      ) / 4294967296;
      v_value_factor := 0.85 + (v_roll * 0.40);
      v_fish_size := case
        when v_value_factor >= 1.18 then 'Riesig'
        when v_value_factor >= 1.08 then 'Gross'
        when v_value_factor <= 0.92 then 'Klein'
        when v_value_factor <= 1.00 then 'Mittel'
        else 'Normal' end;

      v_value := case v_rarity when 'legendary' then 1200 when 'epic' then 500 when 'rare' then 180 else 0 end
        + coalesce((select (x->>'base')::bigint from jsonb_array_elements(v_pool) x where x->>'name'=v_name),75);
      v_value := round(v_value * v_value_factor
        * case when 'king'=any(v_profile.owned_rods) then 1.6 when 'crystal'=any(v_profile.owned_rods) then 1.35 when 'pro'=any(v_profile.owned_rods) then 1.15 else 1 end)::bigint;
      v_fish := jsonb_build_object('id',gen_random_uuid()::text,'name',v_name,'rarity',v_rarity,'area',v_area,'size',v_fish_size,'valueMultiplier',round(v_value_factor,2),'value',v_value,'caughtAt',v_now);
      v_profile.fish_inventory := coalesce(v_profile.fish_inventory,'[]'::jsonb) || jsonb_build_array(v_fish);
      v_state := jsonb_build_object('kind','fish','fish',v_fish);
    end if;
  elsif p_action = 'fishing-sell-fish' then
    v_inventory := coalesce(v_profile.fish_inventory,'[]'::jsonb);
    if jsonb_array_length(v_inventory)=0 then raise exception 'Du hast keine Fische zum Verkaufen.'; end if;
    select coalesce(sum((x->>'value')::bigint),0) into v_earned from jsonb_array_elements(v_inventory) x;
    v_earned := floor(v_earned * 0.5); -- Fishing balance: 50% lower fish sale value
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
    v_boost_minutes := greatest(1, least(30, coalesce((v_boost->>'minutes')::integer, 1)));
    v_boost := v_boost || jsonb_build_object('minutes',v_boost_minutes);
    v_profile.active_boost_multiplier := case when (v_boost->>'multiplier')::integer in (2,3,5) then (v_boost->>'multiplier')::integer else 2 end;
    v_profile.active_boost_expires_at := v_now + (v_boost_minutes * interval '1 minute');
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
