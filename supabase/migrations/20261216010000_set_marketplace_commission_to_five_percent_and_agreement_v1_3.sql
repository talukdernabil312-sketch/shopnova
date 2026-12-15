-- A.R.T BAZAR owner-approved commission correction: 5%.
-- Existing v1.2 acceptances remain immutable; new seller consent is recorded as v1.3.
do $migration$
declare
  v_name text;
  v_def text;
begin
  update public.store_settings
     set value = to_jsonb(5)
   where key = 'marketplace_commission_percent';
  if not found then
    raise exception 'Marketplace commission setting row not found';
  end if;

  foreach v_name in array array[
    'private.bazarika_accept_current_seller_agreement()'::text,
    'private.bazarika_submit_seller_application(text,text)'::text
  ] loop
    execute format('select pg_get_functiondef(%L::regprocedure)',v_name) into v_def;
    if position('seller-v1.2-2026-12-16' in v_def)=0
       or position('10% of each seller product order-item line total' in v_def)=0
       or position('BDT 100' in v_def)=0
       or position('BDT 900' in v_def)=0 then
      raise exception 'Unexpected active agreement definition: %',v_name;
    end if;
    v_def:=replace(v_def,'seller-v1.2-2026-12-16','seller-v1.3-2026-12-16');
    v_def:=replace(v_def,'Seller Agreement v1.2 (16 December 2026)','Seller Agreement v1.3 (16 December 2026)');
    v_def:=replace(v_def,'10% of each seller product order-item line total','5% of each seller product order-item line total');
    v_def:=replace(v_def,'platform commission BDT 100','platform commission BDT 50');
    v_def:=replace(v_def,'initial seller net BDT 900','initial seller net BDT 950');
    execute v_def;
  end loop;
end
$migration$;
