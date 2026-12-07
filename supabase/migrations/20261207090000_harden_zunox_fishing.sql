-- ZUNOX Fishing hardening: server-side cast cooldown, bounded inventories and accurate sale ledger.
alter table public.zunox_fishing_profiles
  add column if not exists last_cast_at timestamptz;

alter table public.rank_transactions
  drop constraint if exists rank_transactions_transaction_type_check;

alter table public.rank_transactions
  add constraint rank_transactions_transaction_type_check
  check (transaction_type = any (array['daily_reward','rank_purchase','admin_adjustment','shop_purchase','fish_sale']::text[]));

CREATE OR REPLACE FUNCTION public.zunox_fishing_action(p_user_id uuid, p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_profile public.zunox_fishing_profiles%rowtype;
  v_coins bigint := 0;
  v_admin boolean := p_user_id = '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid;
  v_bait text;
  v_area text;
  v_rod text;
  v_roll double precision;
  v_chance double precision;
  v_multiplier numeric := 1;
  v_fish_name text;
  v_rarity text;
  v_value integer;
  v_fish_id text;
  v_boost_id text;
  v_boost_multiplier integer;
  v_boost_minutes integer;
  v_rod_price integer;
  v_total bigint;
  v_fish_count integer;
  v_new_baits jsonb;
  v_boost_roll double precision;
begin
  if p_user_id is null then raise exception 'Spieler nicht gefunden.'; end if;
  insert into public.player_rank_economy(user_id) values (p_user_id)
    on conflict (user_id) do nothing;
  insert into public.zunox_fishing_profiles(user_id) values (p_user_id)
    on conflict (user_id) do nothing;

  select * into v_profile from public.zunox_fishing_profiles
    where user_id = p_user_id for update;

  if v_profile.daily_baits_date < current_date then
    update public.zunox_fishing_profiles
      set bait_inventory = '{"worm":4,"shrimp":2,"glitter":1,"lucky":1,"star":1}'::jsonb,
          daily_baits_date = current_date, updated_at = now()
      where user_id = p_user_id
      returning * into v_profile;
  end if;

  if v_profile.active_boost_expires_at is not null and v_profile.active_boost_expires_at <= now() then
    update public.zunox_fishing_profiles
      set active_boost_multiplier = 1, active_boost_expires_at = null, updated_at = now()
      where user_id = p_user_id returning * into v_profile;
  end if;

  select coins into v_coins from public.player_rank_economy where user_id = p_user_id;
  if v_admin then v_coins := 9007199254740991; end if;

  if p_action = 'state' then
    return jsonb_build_object(
      'ok', true, 'coins', v_coins, 'unlimitedCoins', v_admin,
      'ownedRods', to_jsonb(v_profile.owned_rods),
      'baitInventory', v_profile.bait_inventory,
      'fishInventory', v_profile.fish_inventory,
      'boostInventory', v_profile.boost_inventory,
      'activeBoostMultiplier', v_profile.active_boost_multiplier,
      'activeBoostExpiresAt', v_profile.active_boost_expires_at,
      'totalCatches', v_profile.total_catches
    );
  elsif p_action = 'cast' then
    v_bait := coalesce(nullif(p_payload->>'bait',''), 'none');
    v_area := coalesce(nullif(p_payload->>'area',''), 'lake');
    if v_bait not in ('none','worm','shrimp','glitter','lucky','star') then raise exception 'Ungültiger Köder.'; end if;
    if v_area not in ('lake','river','deep') then raise exception 'Ungültiges Angelgebiet.'; end if;
    v_rod := case
      when 'king' = any(v_profile.owned_rods) then 'king'
      when 'crystal' = any(v_profile.owned_rods) then 'crystal'
      when 'pro' = any(v_profile.owned_rods) then 'pro'
      else 'wood' end;
    if v_area = 'river' and not ('pro' = any(v_profile.owned_rods) or 'crystal' = any(v_profile.owned_rods) or 'king' = any(v_profile.owned_rods)) then
      raise exception 'Der Fluss ist erst mit der Pro-Angel erreichbar.';
    end if;
    if v_area = 'deep' and not ('crystal' = any(v_profile.owned_rods) or 'king' = any(v_profile.owned_rods)) then
      raise exception 'Die Tiefsee ist erst mit der Kristall-Angel erreichbar.';
    end if;
    if v_profile.last_cast_at is not null and v_profile.last_cast_at > now() - interval '2 seconds' then
      raise exception 'Bitte warte kurz, bevor du erneut angelst.';
    end if;
    if jsonb_array_length(v_profile.fish_inventory) >= 250 then
      raise exception 'Dein Fischinventar ist voll. Verkaufe zuerst deine Fische.';
    end if;
    update public.zunox_fishing_profiles set last_cast_at=now(), updated_at=now()
      where user_id=p_user_id returning * into v_profile;
    if v_bait <> 'none' then
      if coalesce((v_profile.bait_inventory->>v_bait)::integer,0) < 1 then raise exception 'Dieser Köder ist aufgebraucht.'; end if;
      v_new_baits := jsonb_set(v_profile.bait_inventory, array[v_bait], to_jsonb((v_profile.bait_inventory->>v_bait)::integer - 1), true);
      update public.zunox_fishing_profiles set bait_inventory=v_new_baits, updated_at=now()
        where user_id=p_user_id returning * into v_profile;
    end if;

    v_chance := case when v_bait='lucky' then 0.16 when v_bait='glitter' then 0.07 when v_bait='star' then 0.015 else 0.03 end;
    v_boost_roll := random();
    if v_boost_roll < v_chance and jsonb_array_length(v_profile.boost_inventory) < 30 then
      v_boost_roll := random();
      v_boost_multiplier := case when v_boost_roll < 0.58 then 2 when v_boost_roll < 0.82 then 3 else 5 end;
      v_boost_minutes := 1 + floor(random()*60)::integer;
      v_boost_id := gen_random_uuid()::text;
      update public.zunox_fishing_profiles
        set boost_inventory = boost_inventory || jsonb_build_array(jsonb_build_object(
          'id',v_boost_id,'multiplier',v_boost_multiplier,'minutes',v_boost_minutes,
          'caught_at',now(),'name',v_boost_multiplier::text||'x Coin-Booster'
        )), total_catches=total_catches+1, updated_at=now()
        where user_id=p_user_id returning * into v_profile;
      return jsonb_build_object('ok',true,'kind','booster','booster',jsonb_build_object(
        'id',v_boost_id,'multiplier',v_boost_multiplier,'minutes',v_boost_minutes
      ),'coins',v_coins,'unlimitedCoins',v_admin,'ownedRods',to_jsonb(v_profile.owned_rods),
      'baitInventory',v_profile.bait_inventory,'fishInventory',v_profile.fish_inventory,
      'boostInventory',v_profile.boost_inventory,'activeBoostMultiplier',v_profile.active_boost_multiplier,
      'activeBoostExpiresAt',v_profile.active_boost_expires_at,'totalCatches',v_profile.total_catches);
    end if;

    v_roll := random();
    if v_bait='star' then
      if v_roll < 0.45 then v_fish_name:='Sternenforelle'; v_rarity:='legendary'; v_value:=240;
      elsif v_roll < 0.80 then v_fish_name:='Mondrochen'; v_rarity:='legendary'; v_value:=320;
      else v_fish_name:='Urzeitstör'; v_rarity:='legendary'; v_value:=420; end if;
    elsif v_bait='glitter' then
      if v_roll < 0.55 then v_fish_name:='Kristallkarpfen'; v_rarity:='epic'; v_value:=180;
      else v_fish_name:='Prismakoi'; v_rarity:='legendary'; v_value:=260; end if;
    elsif v_bait='shrimp' then
      if v_roll < 0.45 then v_fish_name:='Silberbarsch'; v_rarity:='rare'; v_value:=85;
      elsif v_roll < 0.82 then v_fish_name:='Silberlachs'; v_rarity:='rare'; v_value:=115;
      else v_fish_name:='Nebelhecht'; v_rarity:='epic'; v_value:=170; end if;
    else
      if v_area='deep' then
        if v_roll < 0.42 then v_fish_name:='Tiefseelachs'; v_rarity:='rare'; v_value:=105;
        elsif v_roll < 0.82 then v_fish_name:='Kristall-Aal'; v_rarity:='epic'; v_value:=175;
        else v_fish_name:='Mondrochen'; v_rarity:='legendary'; v_value:=300; end if;
      elsif v_area='river' then
        if v_roll < 0.38 then v_fish_name:='Bachforelle'; v_rarity:='common'; v_value:=35;
        elsif v_roll < 0.72 then v_fish_name:='Flussbarsch'; v_rarity:='common'; v_value:=45;
        else v_fish_name:='Silberlachs'; v_rarity:='rare'; v_value:=95; end if;
      else
        if v_roll < 0.48 then v_fish_name:='Karpfen'; v_rarity:='common'; v_value:=25;
        elsif v_roll < 0.82 then v_fish_name:='Regenbogenforelle'; v_rarity:='common'; v_value:=35;
        else v_fish_name:='Hecht'; v_rarity:='rare'; v_value:=65; end if;
      end if;
    end if;
    v_multiplier := case v_rod when 'king' then 1.6 when 'crystal' then 1.35 when 'pro' then 1.15 else 1 end;
    v_fish_id := gen_random_uuid()::text;
    update public.zunox_fishing_profiles
      set fish_inventory = fish_inventory || jsonb_build_array(jsonb_build_object(
        'id',v_fish_id,'name',v_fish_name,'rarity',v_rarity,'value',round(v_value*v_multiplier)::integer,
        'baseValue',v_value,'area',v_area,'caught_at',now()
      )), total_catches=total_catches+1, updated_at=now()
      where user_id=p_user_id returning * into v_profile;
    return jsonb_build_object('ok',true,'kind','fish','fish',jsonb_build_object(
      'id',v_fish_id,'name',v_fish_name,'rarity',v_rarity,'value',round(v_value*v_multiplier)::integer,'area',v_area
    ),'coins',v_coins,'unlimitedCoins',v_admin,'ownedRods',to_jsonb(v_profile.owned_rods),
    'baitInventory',v_profile.bait_inventory,'fishInventory',v_profile.fish_inventory,
    'boostInventory',v_profile.boost_inventory,'activeBoostMultiplier',v_profile.active_boost_multiplier,
    'activeBoostExpiresAt',v_profile.active_boost_expires_at,'totalCatches',v_profile.total_catches);
  elsif p_action = 'buy-rod' then
    v_rod := coalesce(p_payload->>'rodId','');
    v_rod_price := case v_rod when 'pro' then 2500 when 'crystal' then 8000 when 'king' then 25000 else null end;
    if v_rod_price is null then raise exception 'Ungültige Angelrute.'; end if;
    if v_rod = any(v_profile.owned_rods) then raise exception 'Diese Angel besitzt du bereits.'; end if;
    if not v_admin then
      update public.player_rank_economy set coins=coins-v_rod_price, updated_at=now()
        where user_id=p_user_id and coins>=v_rod_price returning coins into v_coins;
      if not found then raise exception 'Du hast nicht genug Coins.'; end if;
      insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
        values(p_user_id,'shop_purchase',-v_rod_price,'ZUNOX Angeln: Angelrute '||v_rod||' gekauft');
    end if;
    update public.zunox_fishing_profiles set owned_rods=array_append(owned_rods,v_rod),updated_at=now()
      where user_id=p_user_id returning * into v_profile;
    if v_admin then v_coins:=9007199254740991; end if;
    return jsonb_build_object('ok',true,'coins',v_coins,'unlimitedCoins',v_admin,'ownedRods',to_jsonb(v_profile.owned_rods),
      'baitInventory',v_profile.bait_inventory,'fishInventory',v_profile.fish_inventory,'boostInventory',v_profile.boost_inventory,
      'activeBoostMultiplier',v_profile.active_boost_multiplier,'activeBoostExpiresAt',v_profile.active_boost_expires_at,'totalCatches',v_profile.total_catches);
  elsif p_action = 'sell-fish' then
    v_fish_count := jsonb_array_length(v_profile.fish_inventory);
    select coalesce(sum((x->>'value')::bigint),0) into v_total from jsonb_array_elements(v_profile.fish_inventory) x;
    if v_fish_count=0 then raise exception 'Du hast noch keine Fische zum Verkaufen.'; end if;
    v_total := floor(v_total * v_profile.active_boost_multiplier)::bigint;
    if not v_admin then
      update public.player_rank_economy set coins=coins+v_total,updated_at=now()
        where user_id=p_user_id returning coins into v_coins;
      insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
        values(p_user_id,'fish_sale',v_total,'ZUNOX Angeln: '||v_fish_count||' Fische verkauft');
    else v_coins:=9007199254740991; end if;
    update public.zunox_fishing_profiles set fish_inventory='[]'::jsonb,updated_at=now()
      where user_id=p_user_id returning * into v_profile;
    return jsonb_build_object('ok',true,'soldCount',v_fish_count,'earnedCoins',v_total,'coins',v_coins,
      'unlimitedCoins',v_admin,'ownedRods',to_jsonb(v_profile.owned_rods),'baitInventory',v_profile.bait_inventory,
      'fishInventory',v_profile.fish_inventory,'boostInventory',v_profile.boost_inventory,
      'activeBoostMultiplier',v_profile.active_boost_multiplier,'activeBoostExpiresAt',v_profile.active_boost_expires_at,
      'totalCatches',v_profile.total_catches);
  elsif p_action = 'activate-boost' then
    v_boost_id := coalesce(p_payload->>'boostId','');
    select (x->>'multiplier')::integer,(x->>'minutes')::integer into v_boost_multiplier,v_boost_minutes
      from jsonb_array_elements(v_profile.boost_inventory) x where x->>'id'=v_boost_id limit 1;
    if v_boost_multiplier is null then raise exception 'Booster nicht gefunden.'; end if;
    if v_profile.active_boost_expires_at is not null and v_profile.active_boost_expires_at>now() then
      raise exception 'Es ist bereits ein Coin-Booster aktiv.';
    end if;
    update public.zunox_fishing_profiles
      set boost_inventory = (select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(boost_inventory) x where x->>'id'<>v_boost_id),
          active_boost_multiplier=v_boost_multiplier,
          active_boost_expires_at=now()+make_interval(mins=>v_boost_minutes),
          updated_at=now()
      where user_id=p_user_id returning * into v_profile;
    return jsonb_build_object('ok',true,'activatedBoost',jsonb_build_object('multiplier',v_boost_multiplier,'minutes',v_boost_minutes),
      'coins',v_coins,'unlimitedCoins',v_admin,'ownedRods',to_jsonb(v_profile.owned_rods),'baitInventory',v_profile.bait_inventory,
      'fishInventory',v_profile.fish_inventory,'boostInventory',v_profile.boost_inventory,
      'activeBoostMultiplier',v_profile.active_boost_multiplier,'activeBoostExpiresAt',v_profile.active_boost_expires_at,
      'totalCatches',v_profile.total_catches);
  end if;
  raise exception 'Unbekannte Angel-Aktion.';
end;
$function$
;
