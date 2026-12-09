-- Apply rank multipliers to all coin reward paths.
-- Admin has unlimited coins, so its multiplier remains 1x.
CREATE OR REPLACE FUNCTION public.zunox_coin_multiplier(p_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN p_user_id = '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid THEN 1.0::numeric
    WHEN EXISTS (
      SELECT 1 FROM public.staff_roles sr
      WHERE sr.user_id = p_user_id AND sr.role = 'owner'
    ) THEN 1.0::numeric
    WHEN EXISTS (
      SELECT 1 FROM public.staff_roles sr
      WHERE sr.user_id = p_user_id AND sr.role = 'mod'
    ) THEN 500.0::numeric
    ELSE COALESCE((
      SELECT CASE e.free_rank_code
        WHEN 'rookie' THEN 1.5::numeric
        WHEN 'member' THEN 2.0::numeric
        WHEN 'pro' THEN 3.0::numeric
        WHEN 'elite' THEN 5.0::numeric
        WHEN 'legend' THEN 7.5::numeric
        ELSE 1.0::numeric
      END
      FROM public.player_rank_economy e
      WHERE e.user_id = p_user_id
    ), 1.0::numeric)
  END;
$function$;

-- Ticket rewards are coin earnings too, so apply the recipient's multiplier.
DO $migration$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef('public.zunox_reward_feedback_report(bigint,uuid)'::regprocedure)
  INTO v_def;

  v_def := replace(v_def, $old$v_balance bigint;$old$, $new$v_balance bigint;
  v_reward bigint;$new$);
  v_def := replace(v_def,
    $old$  update public.player_rank_economy
  set coins = coins + 50000, updated_at = now()$old$,
    $new$  v_reward := round(50000 * public.zunox_coin_multiplier(v_report.user_id))::bigint;

  update public.player_rank_economy
  set coins = coins + v_reward, updated_at = now()$new$);
  v_def := replace(v_def, $old$values (v_report.user_id, 50000)$old$, $new$values (v_report.user_id, v_reward)$new$);
  v_def := replace(v_def, $old$values (v_report.user_id, 'admin_adjustment', 50000,$old$, $new$values (v_report.user_id, 'admin_adjustment', v_reward,$new$);
  v_def := replace(v_def, $old$'reward', 50000$old$, $new$'reward', v_reward$new$);

  IF position('v_reward := round(50000 * public.zunox_coin_multiplier' in v_def) = 0
     OR position('coins = coins + v_reward' in v_def) = 0
     OR position($check$'reward', v_reward$check$ in v_def) = 0 THEN
    RAISE EXCEPTION 'Could not safely update feedback reward multiplier';
  END IF;

  EXECUTE v_def;
END;
$migration$;
