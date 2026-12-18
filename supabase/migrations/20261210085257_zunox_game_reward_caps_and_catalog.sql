-- Keep game rewards, claim records and daily limits in sync.
-- Daily limits are measured against coins actually credited, not the pre-multiplier base value.

create index if not exists rank_transactions_game_reward_user_created_idx
  on public.rank_transactions (user_id, created_at)
  include (coin_delta, note)
  where transaction_type = 'game_reward';

create or replace function public.zunox_game_play_reward(
  p_user_id uuid,
  p_game_slug text,
  p_active_seconds integer
)
returns jsonb
language plpgsql
security invoker
set search_path to ''
as $function$
declare
  v_admin_id constant uuid := '882282c8-df8a-4015-b901-f5ac3f3353b1';
  v_allowed constant text[] := array[
    'night-shift','big-baba','arena-clash','lost-kingdom','wobble-brawl',
    'lumen-realm','neon-swing','chain-blast','neon-bastion','void-survivors',
    'neon-orbit','drift-arena','shooter','farm','ballstorm','crystal-duel',
    'frontlines-1939','french-quest','chess','chess-ai','virus-prank'
  ];
  v_now timestamptz := clock_timestamp();
  v_today date := (clock_timestamp() at time zone 'utc')::date;
  v_slot bigint := floor(extract(epoch from clock_timestamp()) / 60)::bigint;
  v_coins bigint := 0;
  v_global_earned bigint := 0;
  v_game_earned bigint := 0;
  v_claim_id bigint;
  v_base_reward integer := 10;
  v_reward integer := 0;
  v_multiplier numeric := 1;
  v_daily_remaining integer := 0;
  v_game_remaining integer := 0;
begin
  if p_user_id is null then
    raise exception 'Ungültiger Spieler.';
  end if;

  if p_game_slug is null or not (p_game_slug = any(v_allowed)) then
    raise exception 'Dieses Spiel ist nicht für Coins freigeschaltet.';
  end if;

  if p_active_seconds is null or p_active_seconds < 50 or p_active_seconds > 75 then
    raise exception 'Ungültige Spielzeit-Belohnung.';
  end if;

  if p_user_id = v_admin_id then
    return jsonb_build_object(
      'awarded', false,
      'unlimitedCoins', true,
      'coins', 9007199254740991,
      'coinMultiplier', public.zunox_coin_multiplier(p_user_id)
    );
  end if;

  insert into public.player_rank_economy(user_id, coins)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  select coins into v_coins
  from public.player_rank_economy
  where user_id = p_user_id
  for update;

  -- Transaction history is the source of truth for actual coin payouts.
  -- This also counts payouts made before this migration, when claim rows
  -- contained the base reward rather than the multiplied amount.
  select coalesce(sum(coin_delta), 0) into v_global_earned
  from public.rank_transactions
  where user_id = p_user_id
    and transaction_type = 'game_reward'
    and created_at >= (v_today::timestamp at time zone 'UTC')
    and created_at < ((v_today + 1)::timestamp at time zone 'UTC');

  select coalesce(sum(coin_delta), 0) into v_game_earned
  from public.rank_transactions
  where user_id = p_user_id
    and transaction_type = 'game_reward'
    and note = 'ZUNOX Spielzeit: ' || p_game_slug || ' (aktive Minute)'
    and created_at >= (v_today::timestamp at time zone 'UTC')
    and created_at < ((v_today + 1)::timestamp at time zone 'UTC');

  v_daily_remaining := greatest(0, 500 - v_global_earned)::integer;
  v_game_remaining := greatest(0, 100 - v_game_earned)::integer;

  if v_daily_remaining = 0 or v_game_remaining = 0 then
    return jsonb_build_object(
      'awarded', false,
      'capped', true,
      'coins', coalesce(v_coins, 0),
      'dailyLimit', 500,
      'gameDailyLimit', 100,
      'dailyEarned', v_global_earned,
      'gameDailyEarned', v_game_earned
    );
  end if;

  v_multiplier := coalesce(public.zunox_coin_multiplier(p_user_id), 1);
  v_reward := least(
    round(v_base_reward * v_multiplier)::integer,
    v_daily_remaining,
    v_game_remaining
  );

  if v_reward <= 0 then
    return jsonb_build_object(
      'awarded', false,
      'capped', true,
      'coins', coalesce(v_coins, 0),
      'dailyLimit', 500,
      'gameDailyLimit', 100,
      'dailyEarned', v_global_earned,
      'gameDailyEarned', v_game_earned
    );
  end if;

  insert into public.zunox_game_reward_claims(
    user_id, game_slug, claim_slot, claim_date, coins_awarded
  )
  values (p_user_id, p_game_slug, v_slot, v_today, v_reward)
  on conflict (user_id, claim_slot) do nothing
  returning id into v_claim_id;

  if v_claim_id is null then
    return jsonb_build_object(
      'awarded', false,
      'duplicate', true,
      'coins', coalesce(v_coins, 0),
      'dailyEarned', v_global_earned,
      'gameDailyEarned', v_game_earned
    );
  end if;

  update public.player_rank_economy
  set coins = coins + v_reward, updated_at = v_now
  where user_id = p_user_id
  returning coins into v_coins;

  insert into public.rank_transactions(
    user_id, transaction_type, coin_delta, note
  )
  values (
    p_user_id,
    'game_reward',
    v_reward,
    'ZUNOX Spielzeit: ' || p_game_slug || ' (aktive Minute)'
  );

  return jsonb_build_object(
    'awarded', true,
    'earned', v_reward,
    'coinMultiplier', v_multiplier,
    'coins', coalesce(v_coins, 0),
    'gameSlug', p_game_slug,
    'dailyEarned', v_global_earned + v_reward,
    'gameDailyEarned', v_game_earned + v_reward,
    'dailyLimit', 500,
    'gameDailyLimit', 100
  );
end;
$function$;

revoke all on function public.zunox_game_play_reward(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.zunox_game_play_reward(uuid, text, integer)
  to service_role;
