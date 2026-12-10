alter table public.zunox_prize_machine_claims
  add column if not exists spin_number smallint not null default 1;

alter table public.zunox_prize_machine_claims
  drop constraint if exists zunox_prize_machine_claims_user_day_key;

alter table public.zunox_prize_machine_claims
  drop constraint if exists zunox_prize_machine_claims_spin_number_check;

alter table public.zunox_prize_machine_claims
  add constraint zunox_prize_machine_claims_spin_number_check
  check (spin_number between 1 and 3);

alter table public.zunox_prize_machine_claims
  add constraint zunox_prize_machine_claims_user_day_spin_key
  unique (user_id, claim_day, spin_number);

create or replace function public.zunox_prize_machine_spin(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := timezone('utc', now())::date;
  v_spins_used integer;
  v_spin_number smallint;
  v_roll numeric;
  v_rarity text;
  v_item public.zunox_market_items%rowtype;
begin
  if p_user_id is null then
    raise exception 'Spieleraccount fehlt.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 20261210));

  select count(*)::integer into v_spins_used
  from public.zunox_prize_machine_claims
  where user_id = p_user_id and claim_day = v_today;

  if v_spins_used >= 3 then
    return jsonb_build_object(
      'ok', false,
      'alreadySpun', true,
      'spinsUsed', 3,
      'spinsRemaining', 0
    );
  end if;

  v_spin_number := (v_spins_used + 1)::smallint;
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
    return jsonb_build_object(
      'ok', true,
      'completed', true,
      'spinsUsed', v_spins_used,
      'spinsRemaining', 3 - v_spins_used
    );
  end if;

  insert into public.zunox_market_inventory(user_id, item_sku, category, equipped)
  values (p_user_id, v_item.sku, v_item.category, false);

  insert into public.zunox_prize_machine_claims(user_id, item_sku, rarity, claim_day, spin_number)
  values (p_user_id, v_item.sku, v_item.rarity, v_today, v_spin_number);

  return jsonb_build_object(
    'ok', true,
    'spinNumber', v_spin_number,
    'spinsUsed', v_spin_number,
    'spinsRemaining', 3 - v_spin_number,
    'item', jsonb_build_object(
      'sku', v_item.sku,
      'name', v_item.name,
      'description', v_item.description,
      'category', v_item.category,
      'rarity', v_item.rarity,
      'styleValue', v_item.style_value,
      'exclusiveLabel', v_item.exclusive_label
    ),
    'claimDay', v_today
  );
end;
$$;

revoke all on function public.zunox_prize_machine_spin(uuid) from public, anon, authenticated;
grant execute on function public.zunox_prize_machine_spin(uuid) to service_role;
