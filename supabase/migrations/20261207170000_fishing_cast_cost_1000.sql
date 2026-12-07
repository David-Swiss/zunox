-- Set the price of every normal fishing cast to 1,000 ZUNOX Coins.
-- Keep the admin's existing unlimited-coin exception.

DO $migration$
DECLARE
  function_ddl text;
BEGIN
  SELECT pg_get_functiondef('public.zunox_fishing_action(uuid,text,jsonb)'::regprocedure)
    INTO function_ddl;

  IF position('v_coins < 100 then raise exception ''Du benötigst mindestens 100 Coins für einen Wurf.''' in function_ddl) = 0
     OR position('coins = coins - 100, updated_at = v_now' in function_ddl) = 0
     OR position('values (p_user_id,''shop_purchase'',-100,''Fishing: Angelwurf'')' in function_ddl) = 0 THEN
    RAISE EXCEPTION 'Fishing cast price source did not match the expected 100-Coin implementation; aborting safely.';
  END IF;

  function_ddl := replace(
    function_ddl,
    'v_coins < 100 then raise exception ''Du benötigst mindestens 100 Coins für einen Wurf.''',
    'v_coins < 1000 then raise exception ''Du benötigst mindestens 1.000 Coins für einen Angelwurf.'''
  );
  function_ddl := replace(
    function_ddl,
    'coins = coins - 100, updated_at = v_now',
    'coins = coins - 1000, updated_at = v_now'
  );
  function_ddl := replace(
    function_ddl,
    'values (p_user_id,''shop_purchase'',-100,''Fishing: Angelwurf'')',
    'values (p_user_id,''shop_purchase'',-1000,''Fishing: Angelwurf'')'
  );

  EXECUTE function_ddl;
END;
$migration$;
