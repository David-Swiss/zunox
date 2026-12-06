-- ZUNOX MARKET: persistent cosmetic inventory and secure coin purchases.
create table if not exists public.zunox_market_items (
  sku text primary key,
  name text not null,
  description text not null,
  category text not null check (category in ('frame','name_color','title','profile_bg','dashboard','emote')),
  rarity text not null check (rarity in ('common','rare','epic','legendary')),
  price integer not null check (price > 0),
  style_value text not null,
  active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);
create table if not exists public.zunox_market_inventory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_sku text not null references public.zunox_market_items(sku) on delete restrict,
  category text not null check (category in ('frame','name_color','title','profile_bg','dashboard','emote')),
  equipped boolean not null default false,
  purchased_at timestamptz not null default now(),
  unique(user_id, item_sku)
);
create index if not exists zunox_market_inventory_user_idx on public.zunox_market_inventory(user_id, purchased_at desc);
create unique index if not exists zunox_market_one_equipped_per_category_idx on public.zunox_market_inventory(user_id, category) where equipped;
alter table public.zunox_market_items enable row level security;
alter table public.zunox_market_inventory enable row level security;
revoke all on public.zunox_market_items, public.zunox_market_inventory from anon, authenticated;
grant all on public.zunox_market_items, public.zunox_market_inventory to service_role;
alter table public.rank_transactions drop constraint if exists rank_transactions_transaction_type_check;
alter table public.rank_transactions add constraint rank_transactions_transaction_type_check check (transaction_type in ('daily_reward','rank_purchase','admin_adjustment','shop_purchase'));
insert into public.zunox_market_items(sku,name,description,category,rarity,price,style_value,sort_order) values
('frame-verdant','Verdant Halo','Ein klarer, neon-grüner Ring für dein Profil.','frame','common',1500,'verdant',10),
('frame-glitch','Glitch Circuit','Ein digitaler Rahmen mit leuchtenden Akzenten.','frame','epic',3000,'glitch',20),
('frame-void','Void Crown','Ein seltener, dunkler Rahmen mit violettem Leuchten.','frame','legendary',5000,'void',30),
('color-mint','Mint Signal','Dein Spielername erscheint in frischem Mint.','name_color','common',500,'#56e6b2',40),
('color-acid','Acid Pulse','Die ikonische ZUNOX-Neonfarbe für deinen Namen.','name_color','rare',1000,'#b9ff68',50),
('color-violet','Violet Shift','Ein kräftiger violetter Namensstil.','name_color','epic',1800,'#b78cff',60),
('title-explorer','Explorer','Zeigt allen: Du entdeckst jede Ecke von ZUNOX.','title','common',750,'EXPLORER',70),
('title-veteran','Veteran','Ein Titel für langjährige ZUNOX-Spieler.','title','rare',1500,'VETERAN',80),
('title-legend','The Legend','Ein prestigeträchtiger Titel für Sammler.','title','legendary',3500,'THE LEGEND',90),
('bg-deep-space','Deep Space','Ein ruhiger, kosmischer Profilhintergrund.','profile_bg','rare',1000,'space',100),
('bg-toxic-grid','Toxic Grid','Ein dunkles Raster mit grünen Lichtlinien.','profile_bg','epic',2200,'toxic',110),
('theme-emerald','Emerald Interface','Ein abgestimmtes grünes Dashboard-Theme.','dashboard','rare',2000,'emerald',120),
('theme-aurora','Aurora Interface','Ein mehrfarbiges Aurora-Theme für dein Dashboard.','dashboard','epic',3500,'aurora',130)
on conflict (sku) do update set name=excluded.name,description=excluded.description,category=excluded.category,rarity=excluded.rarity,price=excluded.price,style_value=excluded.style_value,active=true,sort_order=excluded.sort_order;
create or replace function public.zunox_market_buy(p_user_id uuid,p_sku text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare item public.zunox_market_items%rowtype; wallet public.player_rank_economy%rowtype; balance bigint;
begin
 if p_user_id is null or p_sku is null then raise exception 'Ungültiger Kauf.'; end if;
 select * into item from public.zunox_market_items where sku=p_sku and active=true;
 if not found then raise exception 'Dieses Item ist nicht verfügbar.'; end if;
 insert into public.player_rank_economy(user_id) values(p_user_id) on conflict(user_id) do nothing;
 select * into wallet from public.player_rank_economy where user_id=p_user_id for update;
 if exists(select 1 from public.zunox_market_inventory where user_id=p_user_id and item_sku=p_sku) then raise exception 'Du besitzt dieses Item bereits.'; end if;
 if wallet.coins<item.price then raise exception 'Nicht genügend Coins.'; end if;
 update public.player_rank_economy set coins=coins-item.price,updated_at=now() where user_id=p_user_id returning coins into balance;
 insert into public.zunox_market_inventory(user_id,item_sku,category,equipped) values(p_user_id,p_sku,item.category,false);
 insert into public.rank_transactions(user_id,transaction_type,coin_delta,note) values(p_user_id,'shop_purchase',-item.price,'ZUNOX MARKET: '||item.name);
 return jsonb_build_object('ok',true,'coins',balance,'sku',p_sku,'price',item.price);
end; $$;
create or replace function public.zunox_market_equip(p_user_id uuid,p_sku text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare inv public.zunox_market_inventory%rowtype;
begin
 select * into inv from public.zunox_market_inventory where user_id=p_user_id and item_sku=p_sku;
 if not found then raise exception 'Dieses Item gehört nicht zu deinem Inventar.'; end if;
 update public.zunox_market_inventory set equipped=false where user_id=p_user_id and category=inv.category and equipped=true;
 update public.zunox_market_inventory set equipped=true where user_id=p_user_id and item_sku=p_sku;
 return jsonb_build_object('ok',true,'sku',p_sku,'category',inv.category);
end; $$;
revoke all on function public.zunox_market_buy(uuid,text) from public,anon,authenticated;
revoke all on function public.zunox_market_equip(uuid,text) from public,anon,authenticated;
grant execute on function public.zunox_market_buy(uuid,text) to service_role;
grant execute on function public.zunox_market_equip(uuid,text) to service_role;


-- ZUNOX MARKET 1.5.0: expanded catalog and race-safe exclusive equipment.
insert into public.zunox_market_items(sku,name,description,category,rarity,price,style_value,sort_order,active) values
('frame-crystal','Crystal Edge','Ein eisblauer Kristallrahmen mit klarem Leuchten.','frame','rare',2400,'#7de3ff',31,true),
('frame-inferno','Inferno Ring','Warme Glutlinien für ein auffälliges Profil.','frame','epic',3200,'#ff765c',32,true),
('frame-arctic','Arctic Pulse','Ein kühler Rahmen mit frostigem Schimmer.','frame','rare',2200,'#a8eaff',33,true),
('frame-solar','Solar Flare','Goldener Sonnenrand mit hellem Glow.','frame','epic',3300,'#ffd36a',34,true),
('frame-nebula','Nebula Crown','Violetter Sternenstaub für dein Profil.','frame','legendary',5200,'#9d83ff',35,true),
('frame-royal','Royal Prism','Edler, heller Rahmen mit königlichem Glanz.','frame','legendary',5000,'#e3b5ff',36,true),
('frame-cyber','Cyber Pulse','Pinkes Neon mit digitalem Look.','frame','epic',3500,'#ff67cf',37,true),
('frame-shadow','Shadow Alloy','Dunkler Stahl mit silbernem Rand.','frame','rare',2600,'#94a3b8',38,true),
('frame-prism','Prism Shift','Ein schimmernder Mint-Prismenrahmen.','frame','legendary',5600,'#8dffc6',39,true),
('color-orange','Solar Orange','Ein kräftiges Orange für deinen Spielernamen.','name_color','common',700,'#ff9b54',41,true),
('color-crimson','Crimson','Ein intensiver roter Namensstil.','name_color','rare',1100,'#ff6678',42,true),
('color-sky','Skyline','Klares Himmelblau für deinen Namen.','name_color','common',700,'#79caff',43,true),
('color-gold','Gold Rush','Ein warmer goldener Namensglanz.','name_color','epic',1800,'#ffd36a',44,true),
('color-rose','Rose Quartz','Sanftes Pink mit starker Lesbarkeit.','name_color','rare',1200,'#ff8fc7',45,true),
('color-ice','Ice Blue','Kühles Eisblau für dein Profil.','name_color','rare',1300,'#9cecff',46,true),
('color-white','Platinum','Schlichtes, helles Platin-Weiss.','name_color','epic',1600,'#e9f2f5',47,true),
('title-speedrunner','Speedrunner','Für Spieler, die jede Sekunde nutzen.','title','rare',1400,'SPEEDRUNNER',71,true),
('title-architect','Architect','Für kreative Builder und Planer.','title','common',900,'ARCHITECT',72,true),
('title-night-owl','Night Owl','Ein Titel für späte Gaming-Sessions.','title','rare',1300,'NIGHT OWL',73,true),
('title-champion','Champion','Ein Titel mit Wettkampf-Aura.','title','epic',2400,'CHAMPION',74,true),
('title-strategist','Strategist','Für clevere Entscheidungen und Taktik.','title','rare',1600,'STRATEGIST',75,true),
('title-collector','Collector','Für echte Sammler im ZUNOX Market.','title','epic',2100,'COLLECTOR',76,true),
('title-trailblazer','Trailblazer','Du gehst deinen eigenen Weg.','title','rare',1500,'TRAILBLAZER',77,true),
('title-pixel-artist','Pixel Artist','Für kreative Köpfe und Game-Designer.','title','common',950,'PIXEL ARTIST',78,true),
('title-elite','Elite','Ein seltener, klarer Prestige-Titel.','title','legendary',3800,'ELITE',79,true),
('bg-nebula','Nebula Drift','Ein violetter Kosmos mit leuchtenden Sternen.','profile_bg','epic',2600,'nebula',101,true),
('bg-sunset','Afterglow','Warme Abendfarben für deine Profilkarte.','profile_bg','rare',1700,'sunset',102,true),
('bg-arctic','Frozen Horizon','Ein frostiger Hintergrund in Blau und Cyan.','profile_bg','rare',1600,'arctic',103,true),
('bg-crimson','Crimson Night','Dunkles Rot mit weichem Lichtschein.','profile_bg','epic',2300,'crimson',104,true),
('bg-ocean','Deep Ocean','Tiefe Blautöne und türkisfarbene Akzente.','profile_bg','rare',1800,'ocean',105,true),
('bg-cyber','Cyber City','Futuristische Pink- und Violetttöne.','profile_bg','epic',2500,'cyber',106,true),
('bg-forest','Wildwood','Ein ruhiger, grüner Natur-Look.','profile_bg','common',1200,'forest',107,true),
('bg-midnight','Midnight Blue','Ein minimalistischer Nachthimmel-Look.','profile_bg','rare',1750,'midnight',108,true),
('theme-obsidian','Obsidian Interface','Ein dunkles Interface mit kühlen Cyan-Akzenten.','dashboard','epic',3200,'obsidian',121,true),
('theme-crimson','Crimson Interface','Ein tiefrotes Interface mit warmem Kontrast.','dashboard','epic',3400,'crimson',122,true),
('theme-arctic','Arctic Interface','Ein klares Eisblau-Theme für dein Dashboard.','dashboard','rare',2700,'arctic',123,true),
('theme-sunset','Sunset Interface','Ein warmer Mix aus Orange und Rosé.','dashboard','rare',2800,'sunset',124,true),
('theme-cyberpunk','Cyberpunk Interface','Neon-Pink und Cyan im futuristischen Stil.','dashboard','legendary',4500,'cyberpunk',125,true),
('theme-ocean','Ocean Interface','Ein ruhiges Tiefsee-Theme in Blau und Türkis.','dashboard','rare',2900,'ocean',126,true)
on conflict (sku) do update set name=excluded.name,description=excluded.description,category=excluded.category,rarity=excluded.rarity,price=excluded.price,style_value=excluded.style_value,active=true,sort_order=excluded.sort_order;

create or replace function public.zunox_market_equip(p_user_id uuid,p_sku text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare inv public.zunox_market_inventory%rowtype;
begin
 if p_user_id is null or p_sku is null then raise exception 'Ungültiges Item.'; end if;
 select * into inv from public.zunox_market_inventory where user_id=p_user_id and item_sku=p_sku;
 if not found then raise exception 'Dieses Item gehört nicht zu deinem Inventar.'; end if;
 -- Prevent two simultaneous requests from equipping two items in the same slot.
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || inv.category,0));
 update public.zunox_market_inventory set equipped=false
   where user_id=p_user_id and category=inv.category and equipped=true;
 update public.zunox_market_inventory set equipped=true
   where user_id=p_user_id and item_sku=p_sku;
 return jsonb_build_object('ok',true,'sku',p_sku,'category',inv.category);
end; $$;


-- ZUNOX MARKET 1.6.0: 11 additional equip slots (17 categories total).
alter table public.zunox_market_items drop constraint if exists zunox_market_items_category_check;
alter table public.zunox_market_items add constraint zunox_market_items_category_check check (category in ('frame','name_color','title','profile_bg','dashboard','emote','avatar_effect','profile_banner','cursor_skin','notification_skin','player_card_skin','loading_skin','button_effect','profile_badge','name_animation','online_status','chat_theme'));
alter table public.zunox_market_inventory drop constraint if exists zunox_market_inventory_category_check;
alter table public.zunox_market_inventory add constraint zunox_market_inventory_category_check check (category in ('frame','name_color','title','profile_bg','dashboard','emote','avatar_effect','profile_banner','cursor_skin','notification_skin','player_card_skin','loading_skin','button_effect','profile_badge','name_animation','online_status','chat_theme'));

insert into public.zunox_market_items(sku,name,description,category,rarity,price,style_value,sort_order,active) values
('avatar-orbit','Orbit Aura','Ein violetter Orbit kreist um deinen Avatar.','avatar_effect','epic',2800,'orbit',141,true),
('avatar-ember','Ember Core','Ein warmer Glut-Effekt für deinen Avatar.','avatar_effect','rare',1900,'ember',142,true),
('banner-aurora','Aurora Banner','Fliessende Polarlichter hinter deinem Profil.','profile_banner','epic',3200,'aurora',151,true),
('banner-glitch','Glitch Banner','Digitale Störlinien und futuristische Akzente.','profile_banner','rare',2400,'glitch',152,true),
('cursor-spark','Spark Cursor','Ein präziser Cursor im ZUNOX-Neon-Stil.','cursor_skin','common',900,'spark',161,true),
('cursor-prism','Prism Cursor','Ein kantiger Cursor für deinen Desktop-Look.','cursor_skin','rare',1400,'prism',162,true),
('notice-glass','Glass Alerts','Transparente Glasoptik für Hinweise.','notification_skin','rare',1600,'glass',171,true),
('notice-neon','Neon Alerts','Leuchtende Rahmen für Benachrichtigungen.','notification_skin','epic',2200,'neon',172,true),
('card-royal','Royal Card','Goldene Akzente für deine Spielerkarte.','player_card_skin','epic',2800,'royal',181,true),
('card-void','Void Card','Dunkles Violett mit dezentem Leuchten.','player_card_skin','rare',2100,'void',182,true),
('loading-orbit','Orbit Loader','Ein rotierender Ladeindikator.','loading_skin','common',1000,'orbit',191,true),
('loading-scan','Scanline Loader','Ein futuristischer Scan-Ladebalken.','loading_skin','rare',1500,'scan',192,true),
('button-glow','Neon Hover','Leuchtender Hover-Effekt für Schaltflächen.','button_effect','rare',1700,'glow',201,true),
('button-ripple','Ripple Click','Ein dezenter Lichtimpuls bei Hover.','button_effect','epic',2300,'ripple',202,true),
('badge-founder','Founder Mark','Ein exklusiv wirkendes Sammler-Badge für dein Profil.','profile_badge','legendary',4200,'founder',211,true),
('badge-starlight','Starlight','Ein leuchtendes Sternen-Badge neben deinem Namen.','profile_badge','epic',2600,'starlight',212,true),
('name-aurora','Aurora Name','Ein animierter Farbverlauf für deinen Spielernamen.','name_animation','epic',3000,'aurora',221,true),
('name-pulse','Pulse Name','Ein sanfter Neon-Puls für deinen Namen.','name_animation','rare',1900,'pulse',222,true),
('online-pulse','Pulse Status','Ein pulsierender Online-Punkt an deinem Profil.','online_status','rare',1500,'pulse',231,true),
('online-stealth','Stealth Status','Ein dezenter Statuspunkt ohne Glow.','online_status','common',800,'stealth',232,true),
('chat-terminal','Terminal Chat','Ein grünes Terminal-Design für den Club-Chat.','chat_theme','epic',2600,'terminal',241,true),
('chat-aurora','Aurora Chat','Violett-blaue Chatblasen für deine Clubs.','chat_theme','epic',2700,'aurora',242,true)
on conflict (sku) do update set name=excluded.name,description=excluded.description,category=excluded.category,rarity=excluded.rarity,price=excluded.price,style_value=excluded.style_value,sort_order=excluded.sort_order,active=true;
