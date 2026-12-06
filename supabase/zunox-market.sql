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
('theme-aurora','Aurora Interface','Ein mehrfarbiges Aurora-Theme für dein Dashboard.','dashboard','epic',3500,'aurora',130),
('emote-gg','GG!','Ein klassischer GG-Chat-Emote.','emote','common',400,':gg:',140),
('emote-ggwp','GG WP','Ein kleines Zeichen für faire Matches.','emote','rare',800,':ggwp:',150)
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
