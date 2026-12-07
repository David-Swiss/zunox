-- Restore the prior fishing economy and daily coin reward settings.
-- ZUNOX Fishing expansion: paid casts, bulk bait purchases, new bait tiers and waters.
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
  v_bait_quantity integer;
  v_bait_price integer;
  v_cast_cost integer := 100;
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
      set bait_inventory = coalesce(bait_inventory,'{}'::jsonb) || jsonb_build_object(
        'worm',coalesce((bait_inventory->>'worm')::integer,0)+4,
        'shrimp',coalesce((bait_inventory->>'shrimp')::integer,0)+2,
        'glitter',coalesce((bait_inventory->>'glitter')::integer,0)+1,
        'lucky',coalesce((bait_inventory->>'lucky')::integer,0)+1,
        'star',coalesce((bait_inventory->>'star')::integer,0)+1
      ),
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
  elsif p_action = 'buy-bait' then
    v_bait := coalesce(p_payload->>'baitId','');
    v_bait_quantity := coalesce(nullif(p_payload->>'quantity','')::integer,1);
    v_bait_price := case v_bait when 'worm' then 80 when 'shrimp' then 180 when 'glitter' then 350
      when 'lucky' then 500 when 'star' then 900 when 'pearl' then 1400 when 'abyss' then 2200
      when 'ancient' then 3500 else null end;
    if v_bait_price is null then raise exception 'Ungültiger Köder.'; end if;
    if v_bait_quantity < 1 or v_bait_quantity > 100 then raise exception 'Du kannst pro Kauf 1 bis 100 Köder kaufen.'; end if;
    if coalesce((v_profile.bait_inventory->>v_bait)::integer,0)+v_bait_quantity > 500 then raise exception 'Du kannst maximal 500 Stück dieses Köders besitzen.'; end if;
    v_total := v_bait_price*v_bait_quantity;
    if not v_admin then
      update public.player_rank_economy set coins=coins-v_total,updated_at=now()
        where user_id=p_user_id and coins>=v_total returning coins into v_coins;
      if not found then raise exception 'Du hast nicht genug Coins für diesen Köderkauf.'; end if;
      insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
        values(p_user_id,'shop_purchase',-v_total,'ZUNOX Angeln: '||v_bait_quantity||'x Köder '||v_bait||' gekauft');
    end if;
    v_new_baits := jsonb_set(v_profile.bait_inventory,array[v_bait],
      to_jsonb(coalesce((v_profile.bait_inventory->>v_bait)::integer,0)+v_bait_quantity),true);
    update public.zunox_fishing_profiles set bait_inventory=v_new_baits,updated_at=now()
      where user_id=p_user_id returning * into v_profile;
    if v_admin then v_coins:=9007199254740991; end if;
    return jsonb_build_object('ok',true,'purchasedBait',v_bait,'purchasedQuantity',v_bait_quantity,
      'purchaseCost',v_total,'coins',v_coins,'unlimitedCoins',v_admin,'ownedRods',to_jsonb(v_profile.owned_rods),
      'baitInventory',v_profile.bait_inventory,'fishInventory',v_profile.fish_inventory,
      'boostInventory',v_profile.boost_inventory,'activeBoostMultiplier',v_profile.active_boost_multiplier,
      'activeBoostExpiresAt',v_profile.active_boost_expires_at,'totalCatches',v_profile.total_catches);
  elsif p_action = 'cast' then
    v_bait := coalesce(nullif(p_payload->>'bait',''), 'none');
    v_area := coalesce(nullif(p_payload->>'area',''), 'lake');
    if v_bait not in ('none','worm','shrimp','glitter','lucky','star','pearl','abyss','ancient') then raise exception 'Ungültiger Köder.'; end if;
    if v_area not in ('lake','river','deep','reef','abyss') then raise exception 'Ungültiges Angelgebiet.'; end if;
    v_rod := case when 'king'=any(v_profile.owned_rods) then 'king'
      when 'crystal'=any(v_profile.owned_rods) then 'crystal'
      when 'pro'=any(v_profile.owned_rods) then 'pro' else 'wood' end;
    if v_area='river' and not ('pro'=any(v_profile.owned_rods) or 'crystal'=any(v_profile.owned_rods) or 'king'=any(v_profile.owned_rods)) then raise exception 'Der Fluss ist erst mit der Pro-Angel erreichbar.'; end if;
    if v_area in ('deep','reef') and not ('crystal'=any(v_profile.owned_rods) or 'king'=any(v_profile.owned_rods)) then raise exception 'Dieses Gewässer ist erst mit der Kristall-Angel erreichbar.'; end if;
    if v_area='abyss' and not ('king'=any(v_profile.owned_rods)) then raise exception 'Der Abgrund ist nur mit der Königsangel erreichbar.'; end if;
    if v_bait='pearl' and v_area not in ('deep','reef','abyss') then raise exception 'Perlenköder funktionieren nur in tiefen Gewässern.'; end if;
    if v_bait='abyss' and v_area not in ('deep','abyss') then raise exception 'Abgrundköder funktionieren nur in der Tiefsee oder im Abgrund.'; end if;
    if v_profile.last_cast_at is not null and v_profile.last_cast_at>now()-interval '2 seconds' then raise exception 'Bitte warte kurz, bevor du erneut angelst.'; end if;
    if jsonb_array_length(v_profile.fish_inventory)>=250 then raise exception 'Dein Fischinventar ist voll. Verkaufe zuerst deine Fische.'; end if;
    if v_bait<>'none' and coalesce((v_profile.bait_inventory->>v_bait)::integer,0)<1 then raise exception 'Dieser Köder ist aufgebraucht.'; end if;
    if not v_admin then
      update public.player_rank_economy set coins=coins-v_cast_cost,updated_at=now()
        where user_id=p_user_id and coins>=v_cast_cost returning coins into v_coins;
      if not found then raise exception 'Du brauchst mindestens 100 Coins für einen Angelwurf.'; end if;
      insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
        values(p_user_id,'shop_purchase',-v_cast_cost,'ZUNOX Angeln: Angelwurf');
    end if;
    update public.zunox_fishing_profiles set last_cast_at=now(),updated_at=now()
      where user_id=p_user_id returning * into v_profile;
    if v_bait<>'none' then
      v_new_baits:=jsonb_set(v_profile.bait_inventory,array[v_bait],to_jsonb((v_profile.bait_inventory->>v_bait)::integer-1),true);
      update public.zunox_fishing_profiles set bait_inventory=v_new_baits,updated_at=now()
        where user_id=p_user_id returning * into v_profile;
    end if;
    v_chance:=case when v_bait='ancient' then 0.24 when v_bait='abyss' then 0.21 when v_bait='lucky' then 0.20
      when v_bait='pearl' then 0.18 when v_bait='star' then 0.16 when v_bait='glitter' then 0.12 else 0.03 end;
    v_boost_roll:=random();
    if v_boost_roll<v_chance and jsonb_array_length(v_profile.boost_inventory)<30 then
      v_boost_roll:=random();
      v_boost_multiplier:=case when v_boost_roll<0.48 then 2 when v_boost_roll<0.80 then 3 else 5 end;
      v_boost_minutes:=1+floor(random()*60)::integer;
      v_boost_id:=gen_random_uuid()::text;
      update public.zunox_fishing_profiles set boost_inventory=boost_inventory||jsonb_build_array(jsonb_build_object(
        'id',v_boost_id,'multiplier',v_boost_multiplier,'minutes',v_boost_minutes,'caught_at',now(),
        'name',v_boost_multiplier::text||'x Coin-Booster')),total_catches=total_catches+1,updated_at=now()
        where user_id=p_user_id returning * into v_profile;
      return jsonb_build_object('ok',true,'kind','booster','booster',jsonb_build_object('id',v_boost_id,
        'multiplier',v_boost_multiplier,'minutes',v_boost_minutes),'coins',v_coins,'unlimitedCoins',v_admin,
        'ownedRods',to_jsonb(v_profile.owned_rods),'baitInventory',v_profile.bait_inventory,
        'fishInventory',v_profile.fish_inventory,'boostInventory',v_profile.boost_inventory,
        'activeBoostMultiplier',v_profile.active_boost_multiplier,'activeBoostExpiresAt',v_profile.active_boost_expires_at,
        'totalCatches',v_profile.total_catches);
    end if;
    v_roll:=random();
    if v_bait='ancient' then
      if v_roll<0.40 then v_fish_name:='Runenstör';v_rarity:='epic';v_value:=900;
      elsif v_roll<0.82 then v_fish_name:='Uralter Goldkarpfen';v_rarity:='legendary';v_value:=1250;
      else v_fish_name:='Phönixfisch';v_rarity:='legendary';v_value:=1800;end if;
    elsif v_bait='abyss' then
      if v_roll<0.40 then v_fish_name:='Schattenhai';v_rarity:='epic';v_value:=650;
      elsif v_roll<0.82 then v_fish_name:='Leviathan-Aal';v_rarity:='legendary';v_value:=1050;
      else v_fish_name:='Geisterrochen';v_rarity:='legendary';v_value:=1450;end if;
    elsif v_bait='pearl' then
      if v_roll<0.45 then v_fish_name:='Perlenstör';v_rarity:='epic';v_value:=520;
      elsif v_roll<0.82 then v_fish_name:='Goldrochen';v_rarity:='legendary';v_value:=850;
      else v_fish_name:='Kronenqualle';v_rarity:='legendary';v_value:=1100;end if;
    elsif v_bait='star' then
      if v_roll<0.40 then v_fish_name:='Sternenforelle';v_rarity:='legendary';v_value:=480;
      elsif v_roll<0.80 then v_fish_name:='Mondrochen';v_rarity:='legendary';v_value:=700;
      else v_fish_name:='Urzeitstör';v_rarity:='legendary';v_value:=1000;end if;
    elsif v_bait='glitter' then
      if v_roll<0.55 then v_fish_name:='Kristallkarpfen';v_rarity:='epic';v_value:=320;
      else v_fish_name:='Prismakoi';v_rarity:='legendary';v_value:=550;end if;
    elsif v_bait='shrimp' then
      if v_roll<0.45 then v_fish_name:='Silberbarsch';v_rarity:='rare';v_value:=170;
      elsif v_roll<0.82 then v_fish_name:='Silberlachs';v_rarity:='rare';v_value:=250;
      else v_fish_name:='Nebelhecht';v_rarity:='epic';v_value:=360;end if;
    else
      if v_area='abyss' then
        if v_roll<0.30 then v_fish_name:='Tiefenschatten';v_rarity:='epic';v_value:=550;
        elsif v_roll<0.72 then v_fish_name:='Leuchtender Leviathan';v_rarity:='legendary';v_value:=900;
        else v_fish_name:='Sternenwal';v_rarity:='legendary';v_value:=1300;end if;
      elsif v_area='reef' then
        if v_roll<0.38 then v_fish_name:='Korallenbarsch';v_rarity:='rare';v_value:=240;
        elsif v_roll<0.75 then v_fish_name:='Juwelenrochen';v_rarity:='epic';v_value:=420;
        else v_fish_name:='Kaiserfisch';v_rarity:='legendary';v_value:=720;end if;
      elsif v_area='deep' then
        if v_roll<0.35 then v_fish_name:='Tiefseelachs';v_rarity:='rare';v_value:=220;
        elsif v_roll<0.78 then v_fish_name:='Kristall-Aal';v_rarity:='epic';v_value:=390;
        else v_fish_name:='Mondrochen';v_rarity:='legendary';v_value:=650;end if;
      elsif v_area='river' then
        if v_roll<0.38 then v_fish_name:='Bachforelle';v_rarity:='common';v_value:=110;
        elsif v_roll<0.72 then v_fish_name:='Flussbarsch';v_rarity:='common';v_value:=145;
        else v_fish_name:='Silberlachs';v_rarity:='rare';v_value:=240;end if;
      else
        if v_roll<0.48 then v_fish_name:='Karpfen';v_rarity:='common';v_value:=80;
        elsif v_roll<0.82 then v_fish_name:='Regenbogenforelle';v_rarity:='common';v_value:=110;
        else v_fish_name:='Hecht';v_rarity:='rare';v_value:=180;end if;
      end if;
    end if;
    v_multiplier:=case v_rod when 'king' then 1.6 when 'crystal' then 1.35 when 'pro' then 1.15 else 1 end;
    v_fish_id:=gen_random_uuid()::text;
    update public.zunox_fishing_profiles set fish_inventory=fish_inventory||jsonb_build_array(jsonb_build_object(
      'id',v_fish_id,'name',v_fish_name,'rarity',v_rarity,'value',round(v_value*v_multiplier)::integer,
      'baseValue',v_value,'area',v_area,'caught_at',now())),total_catches=total_catches+1,updated_at=now()
      where user_id=p_user_id returning * into v_profile;
    return jsonb_build_object('ok',true,'kind','fish','fish',jsonb_build_object('id',v_fish_id,'name',v_fish_name,
      'rarity',v_rarity,'value',round(v_value*v_multiplier)::integer,'area',v_area),'coins',v_coins,
      'unlimitedCoins',v_admin,'ownedRods',to_jsonb(v_profile.owned_rods),'baitInventory',v_profile.bait_inventory,
      'fishInventory',v_profile.fish_inventory,'boostInventory',v_profile.boost_inventory,
      'activeBoostMultiplier',v_profile.active_boost_multiplier,'activeBoostExpiresAt',v_profile.active_boost_expires_at,
      'totalCatches',v_profile.total_catches);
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
$function$;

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
    daily_bonus := 100;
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
    'dailyBonus', daily_bonus,
    'lastDailyRewardAt', r.last_daily_reward_at
  );
end;
$function$;
