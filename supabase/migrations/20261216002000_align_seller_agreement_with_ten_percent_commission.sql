-- Align all newly recorded seller acceptances with the active 10% commission agreement.
-- Historical v1.1 acceptances remain immutable; new applications and renewed consent use v1.2.
do $migration$
declare
  v_name text;
  v_def text;
  v_old text := 'A.R.T BAZAR Seller Agreement v1.1 (16 December 2026). 1. Commission: A.R.T marketplace commission is 5% of each seller product order-item line total recorded at checkout (quantity multiplied by item price). Delivery charges and separately identified taxes are excluded unless explicitly disclosed otherwise before order. A.R.T-owned/platform products carry no seller commission. Approved partial or full refunds may proportionately adjust seller proceeds and commission. Example: eligible product subtotal BDT 1,000; platform commission BDT 50; initial seller net BDT 950 before approved refunds and other lawful adjustments.';
  v_new text := 'A.R.T BAZAR Seller Agreement v1.2 (16 December 2026). 1. Commission: A.R.T marketplace commission is 10% of each seller product order-item line total recorded at checkout (quantity multiplied by item price). Delivery charges and separately identified taxes are excluded unless explicitly disclosed otherwise before order. A.R.T-owned/platform products carry no seller commission. Approved partial or full refunds may proportionately adjust seller proceeds and commission. Example: eligible product subtotal BDT 1,000; platform commission BDT 100; initial seller net BDT 900 before approved refunds and other lawful adjustments.';
begin
  foreach v_name in array array[
    'private.bazarika_accept_current_seller_agreement()'::text,
    'private.bazarika_submit_seller_application(text,text)'::text
  ] loop
    execute format('select pg_get_functiondef(%L::regprocedure)',v_name) into v_def;
    if position('seller-v1.1-2026-12-16' in v_def)=0 or position(v_old in v_def)=0 then
      raise exception 'Unexpected seller agreement function body: %',v_name;
    end if;
    v_def:=replace(v_def,'seller-v1.1-2026-12-16','seller-v1.2-2026-12-16');
    v_def:=replace(v_def,v_old,v_new);
    execute v_def;
  end loop;
end
$migration$;
