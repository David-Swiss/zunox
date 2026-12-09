CREATE OR REPLACE FUNCTION public.zunox_coin_multiplier(p_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  select case
    when p_user_id = '882282c8-df8a-4015-b901-f5ac3f3353b1'::uuid then 2.5::numeric
    when exists (select 1 from public.staff_roles sr where sr.user_id = p_user_id and sr.role = 'owner') then 2.5::numeric
    when exists (select 1 from public.staff_roles sr where sr.user_id = p_user_id and sr.role = 'mod') then 500.0::numeric
    else coalesce((select case e.free_rank_code
      when 'rookie' then 1.5::numeric
      when 'member' then 2.0::numeric
      when 'pro' then 3.0::numeric
      when 'elite' then 5.0::numeric
      when 'legend' then 7.5::numeric
      else 1.0::numeric
    end
    from public.player_rank_economy e where e.user_id = p_user_id), 1.0::numeric)
  end;
$function$;
