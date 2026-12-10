create or replace function public.zunox_prize_machine_spin(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $function$
declare
  v_today date := timezone('utc',now())::date;
  v_rarity text;
  v_item public.zunox_market_items%rowtype;
  v_spin_number integer;
  v_bonus_left integer := 0;
  v_used_bonus boolean := false;
  v_inventory_id uuid;
  v_attempt integer;
begin
  if p_user_id is null then raise exception 'Spieleraccount fehlt.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,20261210));
  if not exists(select 1 from public.zunox_prize_machine_claims where user_id=p_user_id and claim_day=v_today and spin_number=0) then
    v_spin_number:=0;
  else
    update public.zunox_prize_machine_bonus_spins set remaining_spins=remaining_spins-1,updated_at=now()
     where user_id=p_user_id and remaining_spins>0 returning remaining_spins into v_bonus_left;
    if not found then return jsonb_build_object('ok',false,'status','no_spins','alreadySpun',true,'dailyUsed',true,'bonusSpinsLeft',0); end if;
    v_used_bonus:=true;
    select coalesce(max(spin_number),0)+1 into v_spin_number from public.zunox_prize_machine_claims where user_id=p_user_id and claim_day=v_today;
  end if;
  select pool.rarity into v_rarity from (
    select i.rarity,case i.rarity when 'common' then 60 when 'rare' then 25 when 'epic' then 12 when 'legendary' then 3 else 0 end as rarity_weight
    from public.zunox_market_items i
    where i.active=true and (i.available_until is null or i.available_until>now())
      and i.rarity in ('common','rare','epic','legendary')
      and not exists(select 1 from public.zunox_market_inventory inv where inv.user_id=p_user_id and inv.item_sku=i.sku)
    group by i.rarity
  ) pool where pool.rarity_weight>0
  order by -ln(greatest(random(),0.0000001))/pool.rarity_weight limit 1;
  if v_rarity is null then
    if v_used_bonus then update public.zunox_prize_machine_bonus_spins set remaining_spins=remaining_spins+1,updated_at=now() where user_id=p_user_id returning remaining_spins into v_bonus_left; end if;
    return jsonb_build_object('ok',true,'status','collection_complete','completed',true,'bonusSpinsLeft',coalesce(v_bonus_left,0));
  end if;
  for v_attempt in 1..10 loop
    select * into v_item from public.zunox_market_items i
     where i.active=true and (i.available_until is null or i.available_until>now()) and i.rarity=v_rarity
       and not exists(select 1 from public.zunox_market_inventory inv where inv.user_id=p_user_id and inv.item_sku=i.sku)
     order by random() limit 1;
    exit when not found;
    v_inventory_id:=null;
    insert into public.zunox_market_inventory(user_id,item_sku,category,equipped)
      values(p_user_id,v_item.sku,v_item.category,false)
      on conflict(user_id,item_sku) do nothing returning id into v_inventory_id;
    exit when v_inventory_id is not null;
  end loop;
  if v_inventory_id is null then
    if v_used_bonus then update public.zunox_prize_machine_bonus_spins set remaining_spins=remaining_spins+1,updated_at=now() where user_id=p_user_id returning remaining_spins into v_bonus_left; end if;
    return jsonb_build_object('ok',true,'status','collection_complete','completed',true,'bonusSpinsLeft',coalesce(v_bonus_left,0));
  end if;
  insert into public.zunox_prize_machine_claims(user_id,item_sku,rarity,claim_day,spin_number) values(p_user_id,v_item.sku,v_item.rarity,v_today,v_spin_number);
  select coalesce(remaining_spins,0) into v_bonus_left from public.zunox_prize_machine_bonus_spins where user_id=p_user_id;
  return jsonb_build_object('ok',true,'status','won','item',jsonb_build_object('sku',v_item.sku,'name',v_item.name,'description',v_item.description,'category',v_item.category,'rarity',v_item.rarity,'styleValue',v_item.style_value,'exclusiveLabel',v_item.exclusive_label),'claimDay',v_today,'spinNumber',v_spin_number,'bonusSpinsLeft',coalesce(v_bonus_left,0),'dailyUsed',v_spin_number=0);
end;$function$;

create or replace function public.zunox_prize_machine_grant_bonus_spins(p_user_id uuid,p_amount integer)
returns integer language plpgsql security definer set search_path=public,pg_temp as $function$
declare v_total integer;
begin
  if p_user_id is null then raise exception 'Spieleraccount fehlt.'; end if;
  if p_amount is null or p_amount<1 or p_amount>100 then raise exception 'Die Anzahl muss zwischen 1 und 100 liegen.'; end if;
  if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'Spieler wurde nicht gefunden.'; end if;
  insert into public.zunox_prize_machine_bonus_spins(user_id,remaining_spins,updated_at)
  values(p_user_id,p_amount,now())
  on conflict(user_id) do update set remaining_spins=public.zunox_prize_machine_bonus_spins.remaining_spins+excluded.remaining_spins,updated_at=now()
  returning remaining_spins into v_total;
  return v_total;
end;$function$;

revoke execute on function public.zunox_prize_machine_spin(uuid) from public,anon,authenticated;
grant execute on function public.zunox_prize_machine_spin(uuid) to service_role;
revoke execute on function public.zunox_prize_machine_grant_bonus_spins(uuid,integer) from public,anon,authenticated;
grant execute on function public.zunox_prize_machine_grant_bonus_spins(uuid,integer) to service_role;