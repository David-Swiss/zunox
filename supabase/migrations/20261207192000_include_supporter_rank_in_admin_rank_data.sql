create or replace function public.zunox_admin_rank_data()
returns jsonb
language sql
set search_path = public
as $function$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'user_id', user_id,
        'coins', coins,
        'playtime_seconds', playtime_seconds,
        'free_rank_code', free_rank_code,
        'premium_rank_code', premium_rank_code,
        'supporter_rank_code', supporter_rank_code
      )
      order by updated_at desc
    ),
    '[]'::jsonb
  )
  from public.player_rank_economy;
$function$;