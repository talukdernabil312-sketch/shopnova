-- Remove legacy 5% defaults from the authoritative checkout and order-item commission paths.
-- A missing or null commission setting must stop checkout instead of silently applying a stale rate.
do $migration$
declare
  v_def text;
begin
  select pg_get_functiondef('private.shopnova_place_order(uuid,text,text,text)'::regprocedure)
    into v_def;
  if position('v_commission_percent numeric(5,2):=5;' in v_def)=0
     or position('coalesce((s.value #>> ''{}'')::numeric,5)' in v_def)=0
     or position('v_commission_percent:=coalesce(v_commission_percent,5);' in v_def)=0 then
    raise exception 'Unexpected shopnova_place_order definition; migration stopped';
  end if;
  v_def:=replace(v_def,'v_commission_percent numeric(5,2):=5;','v_commission_percent numeric(5,2);');
  v_def:=replace(v_def,
    'SELECT coalesce((s.value #>> ''{}'')::numeric,5) INTO v_commission_percent',
    'SELECT (s.value #>> ''{}'')::numeric INTO v_commission_percent');
  v_def:=replace(v_def,
    'v_commission_percent:=coalesce(v_commission_percent,5);',
    'IF v_commission_percent IS NULL THEN RAISE EXCEPTION ''Marketplace commission setting is missing or null''; END IF;');
  execute v_def;

  select pg_get_functiondef('public.shopnova_set_order_item_commission()'::regprocedure)
    into v_def;
  if position('v_rate := 5;' in v_def)=0 then
    raise exception 'Unexpected shopnova_set_order_item_commission definition; migration stopped';
  end if;
  v_def:=replace(v_def,
    'v_rate := 5;',
    'RAISE EXCEPTION ''Marketplace commission setting is missing or null'';');
  execute v_def;
end
$migration$;
