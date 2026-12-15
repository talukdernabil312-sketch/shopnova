create or replace function private.bazarika_owner_refund_reconciliation()
returns jsonb language plpgsql stable security definer set search_path=''
as $function$
declare v_result jsonb;
begin
 if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Verified MFA and AAL2 session required' using errcode='42501'; end if;
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 with exception_rows as (
  select 'refunded_request_missing_ledger'::text issue,rr.id request_id,rr.order_id,rr.refund_amount,0::numeric ledger_gross,
   coalesce(o.total_amount,0) order_total,rr.refund_reference,rr.updated_at created_at
  from public.shopnova_return_requests rr join public.orders o on o.id=rr.order_id
  where rr.status='refunded' and not exists(select 1 from private.bazarika_financial_ledger l where l.return_request_id=rr.id
   and l.event_type in ('refund_adjustment','platform_item_refund_adjustment','promotion_refund_adjustment','platform_delivery_refund_adjustment'))
  union all
  select 'refund_ledger_exceeds_request',rr.id,rr.order_id,rr.refund_amount,coalesce(sum(l.gross_amount),0),o.total_amount,
   rr.refund_reference,rr.updated_at
  from public.shopnova_return_requests rr join public.orders o on o.id=rr.order_id
  join private.bazarika_financial_ledger l on l.return_request_id=rr.id
   and l.event_type in ('refund_adjustment','platform_item_refund_adjustment','promotion_refund_adjustment','platform_delivery_refund_adjustment')
  where rr.status='refunded'
  group by rr.id,rr.order_id,rr.refund_amount,o.total_amount,rr.refund_reference,rr.updated_at
  having coalesce(sum(l.gross_amount),0)>rr.refund_amount+0.01
  union all
  select 'ledger_linked_to_non_refunded_request',rr.id,rr.order_id,rr.refund_amount,coalesce(sum(l.gross_amount),0),
   o.total_amount,rr.refund_reference,rr.updated_at
  from public.shopnova_return_requests rr join public.orders o on o.id=rr.order_id
  join private.bazarika_financial_ledger l on l.return_request_id=rr.id
   and l.event_type in ('refund_adjustment','platform_item_refund_adjustment','promotion_refund_adjustment','platform_delivery_refund_adjustment')
  where rr.status<>'refunded'
  group by rr.id,rr.order_id,rr.refund_amount,o.total_amount,rr.refund_reference,rr.updated_at
  union all
  select 'cumulative_refund_exceeds_order_total',null::uuid,rr.order_id,sum(rr.refund_amount),0::numeric,o.total_amount,null::text,max(rr.updated_at)
  from public.shopnova_return_requests rr join public.orders o on o.id=rr.order_id
  where rr.status='refunded' group by rr.order_id,o.total_amount having sum(rr.refund_amount)>o.total_amount+0.01
  union all
  select 'fully_refunded_order_payment_still_successful',null::uuid,o.id,
   coalesce((select sum(rr.refund_amount) from public.shopnova_return_requests rr where rr.order_id=o.id and rr.status='refunded'),0),
   0::numeric,o.total_amount,null::text,o.updated_at
  from public.orders o join public.payments p on p.order_id=o.id and p.status='successful' where o.payment_status='refunded'
 ), metrics as (
  select (select count(*) from public.shopnova_return_requests where status='refunded') refunded_requests,
   (select coalesce(sum(refund_amount),0) from public.shopnova_return_requests where status='refunded') recorded_refund_amount,
   (select count(*) from private.bazarika_financial_ledger where event_type in ('refund_adjustment','platform_item_refund_adjustment','promotion_refund_adjustment','platform_delivery_refund_adjustment')) refund_ledger_entries,
   (select coalesce(sum(gross_amount),0) from private.bazarika_financial_ledger where event_type in ('refund_adjustment','platform_item_refund_adjustment','promotion_refund_adjustment','platform_delivery_refund_adjustment')) refund_ledger_gross,
   (select count(*) from exception_rows) exception_count
 )
 select jsonb_build_object('currency','BDT','generated_at',pg_catalog.now(),'metrics',to_jsonb(m),
  'exceptions',coalesce((select jsonb_agg(jsonb_build_object('issue',e.issue,'request_id',e.request_id,'order_id',e.order_id,
   'refund_amount',e.refund_amount,'ledger_gross',e.ledger_gross,'order_total',e.order_total,'refund_reference',e.refund_reference,
   'created_at',e.created_at) order by e.created_at desc nulls last)
   from (select * from exception_rows order by created_at desc nulls last limit 100) e),'[]'::jsonb))
 into v_result from metrics m;
 return v_result;
end;$function$;
create or replace function public.bazarika_owner_refund_reconciliation()
returns jsonb language sql security invoker set search_path=''
as $function$ select private.bazarika_owner_refund_reconciliation(); $function$;
revoke all on function private.bazarika_owner_refund_reconciliation() from public,anon;
revoke all on function public.bazarika_owner_refund_reconciliation() from public,anon;
grant usage on schema private to authenticated;
grant execute on function public.bazarika_owner_refund_reconciliation() to authenticated;
