alter table public.zunox_market_items
  drop constraint if exists zunox_market_items_category_check;
alter table public.zunox_market_items
  add constraint zunox_market_items_category_check
  check (category = any (array[
    'frame','name_color','title','profile_bg','dashboard','emote','avatar_effect',
    'profile_banner','cursor_skin','notification_skin','player_card_skin','loading_skin',
    'button_effect','profile_badge','name_animation','online_status','chat_theme','name_style'
  ]::text[]));

alter table public.zunox_market_items
  add column if not exists exclusive_label text,
  add column if not exists available_until timestamptz;

update public.zunox_market_items
set price = case rarity
  when 'common' then greatest(600, ceil(price * 1.10)::integer)
  when 'rare' then greatest(1500, ceil(price * 1.12)::integer)
  when 'epic' then greatest(2800, ceil(price * 1.12)::integer)
  when 'legendary' then greatest(4800, ceil(price * 1.12)::integer)
  else price
end;

insert into public.zunox_market_items
  (sku,name,description,category,rarity,price,style_value,active,sort_order,exclusive_label,available_until)
values
  ('style-brackets','Signal Brackets','Dein Spielername erhält markante eckige Klammern.','name_style','common',850,'brackets',true,301,null,null),
  ('style-angle','Double Angle','Doppelte Winkelzeichen rahmen deinen Namen ein.','name_style','common',950,'angle',true,302,null,null),
  ('style-stars','Starlit Name','Kleine Sternzeichen setzen deinen Namen in Szene.','name_style','rare',2100,'stars',true,303,null,null),
  ('style-wings','Winged Identity','Flügelartige Zeichen geben deinem Namen einen besonderen Look.','name_style','rare',2350,'wings',true,304,null,null),
  ('style-royal','Royal Signature','Ein königlicher Namensstil mit eleganten Zeichen.','name_style','epic',3900,'royal',true,305,null,null),
  ('style-glitch','Glitch Signature','Ein digitaler Stil mit markanten Störzeichen.','name_style','legendary',6200,'glitch',true,306,null,null),
  ('color-cyan','Ion Cyan','Klares, leuchtendes Cyan für deinen Spielernamen.','name_color','common',850,'#56d9e8',true,51,null,null),
  ('color-lime','Lime Flash','Ein kräftiges Limettengrün für deinen Namen.','name_color','rare',1750,'#c6ff4d',true,52,null,null),
  ('color-magenta','Pulse Magenta','Sattes Magenta mit futuristischem Charakter.','name_color','rare',1950,'#f06bff',true,53,null,null),
  ('color-sapphire','Sapphire','Tiefes Saphirblau für deinen Namen.','name_color','epic',3300,'#547dff',true,54,null,null),
  ('color-ruby','Ruby Glow','Ein intensiver Rubin-Ton für deinen Spielernamen.','name_color','epic',3500,'#ff426f',true,55,null,null),
  ('frame-celestial','Celestial Gate','Ein himmlischer Rahmen mit hellem Sternen-Glow.','frame','epic',4300,'#8fc7ff',true,40,null,null),
  ('frame-dragon','Dragon Crest','Ein kraftvoller Rahmen in Rot und Gold.','frame','legendary',6900,'#ff744d',true,41,null,null),
  ('frame-royal-gold','Imperial Halo','Goldene Konturen für ein besonders edles Profil.','frame','legendary',7200,'#ffd36a',true,42,null,null),
  ('avatar-stardust','Stardust Trail','Feiner Sternenstaub begleitet deinen Avatar.','avatar_effect','rare',2600,'stardust',true,143,null,null),
  ('avatar-storm','Storm Core','Ein dynamischer Energieeffekt für deinen Avatar.','avatar_effect','epic',4200,'storm',true,144,null,null),
  ('banner-neon-city','Neon District','Eine leuchtende Skyline als Profilbanner.','profile_banner','epic',4100,'neon-city',true,153,null,null),
  ('banner-deep-space','Beyond the Stars','Ein kosmisches Profilbanner mit Sternennebel.','profile_banner','legendary',6500,'deep-space',true,154,null,null),
  ('badge-arcade-master','Arcade Master','Ein Badge für echte Arcade-Fans.','profile_badge','rare',2800,'arcade-master',true,213,null,null),
  ('badge-pioneer','ZUNOX Pioneer','Ein besonderes Sammler-Badge für dein Profil.','profile_badge','legendary',6800,'pioneer',true,214,null,null),
  ('bg-volcanic','Volcanic Dawn','Ein warmer Vulkan-Look mit glühenden Akzenten.','profile_bg','epic',3400,'volcanic',true,111,null,null),
  ('bg-starlight','Starlight Sea','Ein ruhiger Sternenhimmel in tiefem Blau.','profile_bg','rare',2450,'starlight',true,112,null,null),
  ('title-innovator','Innovator','Für Spieler, die immer neue Wege finden.','title','rare',1900,'INNOVATOR',true,91,null,null),
  ('title-overlord','Overlord','Ein markanter Prestige-Titel in Gold.','title','legendary',6500,'OVERLORD',true,92,null,null),
  ('limited-frame-frost','Frostbound Crown','Ein eisiger Rahmen aus der Winterkollektion.','frame','legendary',7800,'#a8eaff',true,401,'WINTER EXCLUSIVE · LIMITED', '2027-01-15 00:00:00+00'),
  ('limited-name-glacier','Glacier Name','Ein frostiger Spezialton für deinen Spielernamen.','name_color','epic',4200,'#b7f4ff',true,402,'WINTER EXCLUSIVE · LIMITED', '2027-01-15 00:00:00+00'),
  ('limited-banner-snowfall','Snowfall Banner','Ein exklusives Winterbanner mit fallenden Schneeflocken.','profile_banner','epic',4900,'snowfall',true,403,'WINTER EXCLUSIVE · LIMITED', '2027-01-15 00:00:00+00'),
  ('limited-title-iceborn','Iceborn','Ein zeitlich begrenzter Titel der Winterkollektion.','title','legendary',7200,'ICEBORN',true,404,'WINTER EXCLUSIVE · LIMITED', '2027-01-15 00:00:00+00'),
  ('limited-style-frost','Frost Script','Ein eisiger Namensstil aus der Winterkollektion.','name_style','epic',4600,'frost',true,405,'WINTER EXCLUSIVE · LIMITED', '2027-01-15 00:00:00+00'),
  ('limited-badge-solstice','Solstice Mark','Ein exklusives Sammler-Badge für kurze Zeit.','profile_badge','legendary',7500,'solstice',true,406,'WINTER EXCLUSIVE · LIMITED', '2027-01-15 00:00:00+00')
on conflict (sku) do nothing;

create or replace function public.zunox_market_buy(p_user_id uuid, p_sku text)
returns jsonb
language plpgsql
set search_path = public
as $function$
declare
  item public.zunox_market_items%rowtype;
  wallet public.player_rank_economy%rowtype;
  balance bigint;
begin
  if p_user_id is null or p_sku is null then raise exception 'Ungültiger Kauf.'; end if;
  select * into item from public.zunox_market_items
  where sku=p_sku and active=true
    and (available_until is null or available_until > now());
  if not found then raise exception 'Dieses Item ist nicht mehr verfügbar.'; end if;
  insert into public.player_rank_economy(user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into wallet from public.player_rank_economy where user_id=p_user_id for update;
  if exists(select 1 from public.zunox_market_inventory where user_id=p_user_id and item_sku=p_sku) then
    raise exception 'Du besitzt dieses Item bereits.';
  end if;
  if wallet.coins < item.price then raise exception 'Nicht genügend Coins.'; end if;
  update public.player_rank_economy set coins=coins-item.price,updated_at=now()
    where user_id=p_user_id returning coins into balance;
  insert into public.zunox_market_inventory(user_id,item_sku,category,equipped)
    values(p_user_id,p_sku,item.category,false);
  insert into public.rank_transactions(user_id,transaction_type,coin_delta,note)
    values(p_user_id,'shop_purchase',-item.price,'ZUNOX MARKET: '||item.name);
  return jsonb_build_object('ok',true,'coins',balance,'sku',p_sku,'price',item.price);
end;
$function$;

create or replace function public.zunox_prize_machine_spin(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := timezone('utc', now())::date;
  v_roll numeric;
  v_rarity text;
  v_item public.zunox_market_items%rowtype;
begin
  if p_user_id is null then raise exception 'Spieleraccount fehlt.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 20261210));
  if exists (
    select 1 from public.zunox_prize_machine_claims
    where user_id = p_user_id and claim_day = v_today
  ) then
    return jsonb_build_object('ok', false, 'alreadySpun', true);
  end if;
  v_roll := random();
  v_rarity := case
    when v_roll < 0.03 then 'legendary'
    when v_roll < 0.15 then 'epic'
    when v_roll < 0.40 then 'rare'
    else 'common'
  end;
  select * into v_item
  from public.zunox_market_items i
  where i.active = true
    and (i.available_until is null or i.available_until > now())
    and not exists (
      select 1 from public.zunox_market_inventory inv
      where inv.user_id = p_user_id and inv.item_sku = i.sku
    )
    and i.rarity = v_rarity
  order by random()
  limit 1;
  if not found then
    select * into v_item
    from public.zunox_market_items i
    where i.active = true
      and (i.available_until is null or i.available_until > now())
      and not exists (
        select 1 from public.zunox_market_inventory inv
        where inv.user_id = p_user_id and inv.item_sku = i.sku
      )
    order by random()
    limit 1;
  end if;
  if not found then return jsonb_build_object('ok', true, 'completed', true); end if;
  insert into public.zunox_market_inventory(user_id,item_sku,category,equipped)
  values (p_user_id,v_item.sku,v_item.category,false);
  insert into public.zunox_prize_machine_claims(user_id,item_sku,rarity,claim_day)
  values (p_user_id,v_item.sku,v_item.rarity,v_today);
  return jsonb_build_object('ok',true,'item',jsonb_build_object(
    'sku',v_item.sku,'name',v_item.name,'description',v_item.description,
    'category',v_item.category,'rarity',v_item.rarity,'styleValue',v_item.style_value,
    'exclusiveLabel',v_item.exclusive_label
  ),'claimDay',v_today);
end;
$$;

revoke all on function public.zunox_prize_machine_spin(uuid) from public, anon, authenticated;
grant execute on function public.zunox_prize_machine_spin(uuid) to service_role;
