-- Increase free-rank and moderator coin multipliers.
-- Admin remains at the existing 2.5x multiplier and unlimited coin status.
CREATE OR REPLACE FUNCTION public.zunox_coin_multiplier(p_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN p_user_id = '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid THEN 2.5::numeric
    WHEN EXISTS (
      SELECT 1 FROM public.staff_roles sr
      WHERE sr.user_id = p_user_id AND sr.role = 'owner'
    ) THEN 2.5::numeric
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
