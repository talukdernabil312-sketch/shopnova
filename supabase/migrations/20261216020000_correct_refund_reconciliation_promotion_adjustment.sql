-- Refund reconciliation: separate cash refunds from promotional discount reversals.
-- Promotion reversals are accounting adjustments, not additional cash refunded to the customer.
do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('private.bazarika_owner_refund_reconciliation()'::regprocedure)
    into v_def;

  v_old := $old$
  select 'refund_ledger_exceeds_request',rr.id,rr.order_id,rr.refund_amount,
   coalesce(sum(l.gross_amount),0),o.total_amount,rr.refund_reference,rr.updated_at
  from public.shopnova_return_requests rr
  join public.orders o on o.id=rr.order_id
  join private.bazarika_financial_ledger l on l.return_request_id=rr.id
   and l.event_type in ('refund_adjustment','platform_item_refund_adjustment','promotion_refund_adjustment','platform_delivery_refund_adjustment')
  where rr.status='refunded'
  group by rr.id,rr.order_id,rr.refund_amount,o.total_amount,rr.refund_reference,rr.updated_at
  having coalesce(sum(l.gross_amount),0)>rr.refund_amount+0.01
$old$;

  v_new := $new$
  select 'refund_ledger_exceeds_request',rr.id,rr.order_id,rr.refund_amount,
   coalesce(sum(l.gross_amount) filter(where l.event_type <> 'promotion_refund_adjustment'),0),
   o.total_amount,rr.refund_reference,rr.updated_at
  from public.shopnova_return_requests rr
  join public.orders o on o.id=rr.order_id
  join private.bazarika_financial_ledger l on l.return_request_id=rr.id
   and l.event_type in ('refund_adjustment','platform_item_refund_adjustment','promotion_refund_adjustment','platform_delivery_refund_adjustment')
  where rr.status='refunded'
  group by rr.id,rr.order_id,rr.refund_amount,o.total_amount,rr.refund_reference,rr.updated_at
  having coalesce(sum(l.gross_amount) filter(where l.event_type <> 'promotion_refund_adjustment'),0)>rr.refund_amount+0.01
$new$;

  if position(v_old in v_def)=0 then
    raise exception 'Expected refund reconciliation block not found; migration stopped';
  end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '(select coalesce(sum(gross_amount),0) from private.bazarika_financial_ledger where event_type in (''refund_adjustment'',''platform_item_refund_adjustment'',''promotion_refund_adjustment'',''platform_delivery_refund_adjustment'')) refund_ledger_gross,';
  v_new := '(select coalesce(sum(gross_amount),0) from private.bazarika_financial_ledger where event_type in (''refund_adjustment'',''platform_item_refund_adjustment'',''platform_delivery_refund_adjustment'')) refund_ledger_gross,'
        || E'\n   (select coalesce(sum(gross_amount),0) from private.bazarika_financial_ledger where event_type = ''promotion_refund_adjustment'') promotion_refund_reversed,';
  if position(v_old in v_def)=0 then
    raise exception 'Expected refund reconciliation metrics not found; migration stopped';
  end if;
  v_def := replace(v_def,v_old,v_new);

  execute v_def;
end
$migration$;
