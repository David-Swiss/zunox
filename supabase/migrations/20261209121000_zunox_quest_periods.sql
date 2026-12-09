alter table public.zunox_quests add column if not exists period_type text not null default 'once';
alter table public.zunox_quests drop constraint if exists zunox_quests_period_type_check;
alter table public.zunox_quests add constraint zunox_quests_period_type_check check (period_type in ('daily','weekly','once'));
alter table public.zunox_quest_claims add column if not exists period_key text not null default 'once';
alter table public.zunox_quest_claims drop constraint if exists zunox_quest_claims_quest_id_user_id_key;
alter table public.zunox_quest_claims add constraint zunox_quest_claims_period_unique unique (quest_id,user_id,period_key);
drop function if exists public.zunox_quest_claim_reward(uuid,uuid,bigint);
create or replace function public.zunox_quest_claim_reward(p_quest_id uuid,p_user_id uuid,p_period_key text,p_awarded_coins bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_quest public.zunox_quests%rowtype; v_claim_id bigint; v_balance bigint;
begin
  select * into v_quest from public.zunox_quests where id=p_quest_id and active=true and starts_at<=now() and (ends_at is null or ends_at>now());
  if not found then raise exception 'Quest ist nicht mehr aktiv.'; end if;
  if p_period_key is null or char_length(p_period_key)>16 then raise exception 'Ungültiger Quest-Zeitraum.'; end if;
  if p_awarded_coins<0 or p_awarded_coins>100000000 then raise exception 'Ungültige Quest-Belohnung.'; end if;
  insert into public.zunox_quest_claims(quest_id,user_id,period_key,base_reward,awarded_coins) values(p_quest_id,p_user_id,p_period_key,v_quest.reward_coins,p_awarded_coins)
  on conflict(quest_id,user_id,period_key) do nothing returning id into v_claim_id;
  if v_claim_id is null then raise exception 'Diese Quest wurde in diesem Zeitraum bereits abgeholt.'; end if;
  if p_awarded_coins>0 then
    update public.player_rank_economy set coins=coins+p_awarded_coins,updated_at=now() where user_id=p_user_id returning coins into v_balance;
    if not found then raise exception 'Spieler-Wirtschaftsdaten fehlen.'; end if;
    insert into public.rank_transactions(user_id,transaction_type,coin_delta,note) values(p_user_id,'quest',p_awarded_coins,'Quest-Belohnung: '||v_quest.title);
  else select coins into v_balance from public.player_rank_economy where user_id=p_user_id;
  end if;
  return jsonb_build_object('ok',true,'claimId',v_claim_id,'periodKey',p_period_key,'baseReward',v_quest.reward_coins,'awardedCoins',p_awarded_coins,'balance',coalesce(v_balance,0));
end; $$;
revoke all on function public.zunox_quest_claim_reward(uuid,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.zunox_quest_claim_reward(uuid,uuid,text,bigint) to service_role;
