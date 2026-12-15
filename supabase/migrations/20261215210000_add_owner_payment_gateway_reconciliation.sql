-- Owner-only payment gateway reconciliation report.
create or replace function private.bazarika_owner_payment_reconciliation()
returns jsonb language plpgsql stable security definer set search_path=''
as $function$
declare v_result jsonb;
begin
 if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Verified MFA and AAL2 session required' using errcode='42501'; end if;
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 with exception_rows as (
  select 'stale_pending_payment'::text issue,p.id payment_id,o.order_number,p.provider,p.amount payment_amount,o.total_amount order_amount,p.status payment_status,o.payment_status order_payment_status,p.created_at
  from public.payments p join public.orders o on o.id=p.order_id where p.status='pending' and p.created_at<now()-interval '30 minutes'
  union all
  select 'successful_payment_order_not_paid',p.id,o.order_number,p.provider,p.amount,o.total_amount,p.status,o.payment_status,p.created_at
  from public.payments p join public.orders o on o.id=p.order_id where p.status='successful' and o.payment_status<>'paid'
  union all
  select 'successful_payment_amount_mismatch',p.id,o.order_number,p.provider,p.amount,o.total_amount,p.status,o.payment_status,p.created_at
  from public.payments p join public.orders o on o.id=p.order_id where p.status='successful' and p.amount is distinct from o.total_amount
  union all
  select 'online_order_paid_without_successful_payment',null::uuid,o.order_number,o.payment_method,null::numeric,o.total_amount,null::text,o.payment_status,o.updated_at
  from public.orders o where o.payment_method in ('moneybag','sslcommerz') and o.payment_status='paid'
   and not exists(select 1 from public.payments p where p.order_id=o.id and p.status='successful')
  union all
  select 'orphan_payment_record',p.id,null::text,p.provider,p.amount,null::numeric,p.status,null::text,p.created_at
  from public.payments p left join public.orders o on o.id=p.order_id where o.id is null
 ), metrics as (
  select (select count(*) from public.payments) payment_attempts,
   (select count(*) from public.payments where status='successful') successful_payments,
   (select count(*) from public.payments where status='pending') pending_payments,
   (select count(*) from public.payments where status='failed') failed_payments,
   (select count(*) from public.payments where status='pending' and created_at<now()-interval '30 minutes') stale_pending_payments,
   (select count(*) from public.orders where payment_status='paid') paid_orders,
   (select count(*) from public.orders where payment_method in ('moneybag','sslcommerz') and payment_status='paid'
    and not exists(select 1 from public.payments p where p.order_id=orders.id and p.status='successful')) online_paid_without_success,
   (select count(*) from exception_rows) exception_count
 )
 select jsonb_build_object('currency','BDT','generated_at',now(),'metrics',to_jsonb(m),
  'exceptions',coalesce((select jsonb_agg(jsonb_build_object('issue',e.issue,'payment_id',e.payment_id,'order_number',e.order_number,
   'provider',e.provider,'payment_amount',e.payment_amount,'order_amount',e.order_amount,'payment_status',e.payment_status,
   'order_payment_status',e.order_payment_status,'created_at',e.created_at) order by e.created_at desc nulls last)
   from (select * from exception_rows order by created_at desc nulls last limit 100) e),'[]'::jsonb))
 into v_result from metrics m;
 return v_result;
end;$function$;
create or replace function public.bazarika_owner_payment_reconciliation()
returns jsonb language sql security invoker set search_path=''
as $function$ select private.bazarika_owner_payment_reconciliation(); $function$;
revoke all on function private.bazarika_owner_payment_reconciliation() from public,anon;
revoke all on function public.bazarika_owner_payment_reconciliation() from public,anon;
grant usage on schema private to authenticated;
grant execute on function public.bazarika_owner_payment_reconciliation() to authenticated;
