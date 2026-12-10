alter table public.zunox_prize_machine_claims
  add column if not exists spin_number integer not null default 0;

alter table public.zunox_prize_machine_claims
  drop constraint if exists zunox_prize_machine_claims_user_day_key;

alter table public.zunox_prize_machine_claims
  add constraint zunox_prize_machine_claims_user_day_spin_key
  unique (user_id, claim_day, spin_number);

create table if not exists public.zunox_prize_machine_bonus_spins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  remaining_spins integer not null default 0 check (remaining_spins >= 0 and remaining_spins <= 10000),
  updated_at timestamptz not null default now()
);

alter table public.zunox_prize_machine_bonus_spins enable row level security;
revoke all on public.zunox_prize_machine_bonus_spins from anon, authenticated;
grant all on public.zunox_prize_machine_bonus_spins to service_role;

create or replace function public.zunox_prize_machine_spin(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_today date := timezone('utc', now())::date;
  v_roll numeric;
  v_rarity text;
  v_item public.zunox_market_items%rowtype;
  v_spin_number integer;
  v_bonus_left integer;
begin
  if p_user_id is null then raise exception 'Spieleraccount fehlt.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 20261210));

  if not exists (
    select 1 from public.zunox_prize_machine_claims
    where user_id = p_user_id and claim_day = v_today and spin_number = 0
  ) then
    v_spin_number := 0;
  else
    update public.zunox_prize_machine_bonus_spins
      set remaining_spins = remaining_spins - 1, updated_at = now()
      where user_id = p_user_id and remaining_spins > 0
      returning remaining_spins into v_bonus_left;
    if not found then
      return jsonb_build_object('ok', false, 'alreadySpun', true);
    end if;
    select coalesce(max(spin_number), 0) + 1 into v_spin_number
      from public.zunox_prize_machine_claims
      where user_id = p_user_id and claim_day = v_today;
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

  if not found then
    if v_spin_number > 0 then
      update public.zunox_prize_machine_bonus_spins
        set remaining_spins = remaining_spins + 1, updated_at = now()
        where user_id = p_user_id;
    end if;
    return jsonb_build_object('ok', true, 'completed', true);
  end if;

  insert into public.zunox_market_inventory(user_id,item_sku,category,equipped)
  values (p_user_id,v_item.sku,v_item.category,false);

  insert into public.zunox_prize_machine_claims(user_id,item_sku,rarity,claim_day,spin_number)
  values (p_user_id,v_item.sku,v_item.rarity,v_today,v_spin_number);

  return jsonb_build_object('ok',true,'item',jsonb_build_object(
    'sku',v_item.sku,'name',v_item.name,'description',v_item.description,
    'category',v_item.category,'rarity',v_item.rarity,'styleValue',v_item.style_value,
    'exclusiveLabel',v_item.exclusive_label
  ),'claimDay',v_today,'spinNumber',v_spin_number,'bonusSpinsLeft',coalesce(v_bonus_left,0));
end;
$function$;

revoke execute on function public.zunox_prize_machine_spin(uuid) from public, anon, authenticated;
grant execute on function public.zunox_prize_machine_spin(uuid) to service_role;
