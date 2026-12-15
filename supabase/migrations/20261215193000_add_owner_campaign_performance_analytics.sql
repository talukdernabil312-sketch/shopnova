-- Owner-only campaign performance analytics. Coupon discounts are funded by A.R.T.
create or replace function private.bazarika_owner_campaign_analytics(p_from date default current_date-29,p_to date default current_date)
returns jsonb language plpgsql stable security definer set search_path=''
as $f$
declare v_result jsonb;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Verified MFA and AAL2 session required' using errcode='42501'; end if;
 if p_from is null or p_to is null or p_from>p_to or p_to>current_date or p_to-p_from>365 then raise exception 'Invalid date range (maximum 366 days; end date cannot be in the future)' using errcode='22023'; end if;
 with redemptions as (
  select r.coupon_id,r.order_id,r.discount_amount,r.created_at,o.status,o.payment_status,o.subtotal,o.total_amount
  from public.shopnova_coupon_redemptions r join public.orders o on o.id=r.order_id
  where r.created_at >= (p_from::timestamp at time zone 'Asia/Dhaka')
    and r.created_at < ((p_to+1)::timestamp at time zone 'Asia/Dhaka')
 ), totals as (
  select count(*)::int redemptions,
   count(*) filter(where payment_status in ('paid','refunded'))::int paid_orders,
   count(*) filter(where status='delivered')::int delivered_orders,
   count(*) filter(where status in ('cancelled','refunded') or payment_status in ('failed','cancelled'))::int cancelled_or_refunded_orders,
   coalesce(sum(discount_amount),0) reserved_discount,
   coalesce(sum(discount_amount) filter(where payment_status in ('paid','refunded')),0) paid_discount,
   coalesce(sum(subtotal) filter(where payment_status in ('paid','refunded')),0) attributed_paid_merchandise_sales,
   coalesce(avg(discount_amount),0) average_discount
  from redemptions
 ), per_coupon as (
  select c.id,c.code,c.discount_type,c.discount_value,c.campaign_budget_amount,c.is_active,c.starts_at,c.expires_at,
   count(r.order_id)::int redemptions,
   count(r.order_id) filter(where r.payment_status in ('paid','refunded'))::int paid_orders,
   count(r.order_id) filter(where r.status='delivered')::int delivered_orders,
   coalesce(sum(r.discount_amount),0) reserved_discount,
   coalesce(sum(r.discount_amount) filter(where r.payment_status in ('paid','refunded')),0) paid_discount,
   coalesce(sum(r.subtotal) filter(where r.payment_status in ('paid','refunded')),0) attributed_paid_merchandise_sales
  from public.shopnova_coupons c left join redemptions r on r.coupon_id=c.id
  group by c.id,c.code,c.discount_type,c.discount_value,c.campaign_budget_amount,c.is_active,c.starts_at,c.expires_at
 )
 select jsonb_build_object(
  'currency','BDT','timezone','Asia/Dhaka','from_date',p_from,'to_date',p_to,'generated_at',now(),
  'summary',jsonb_build_object('redemptions',t.redemptions,'paid_orders',t.paid_orders,'delivered_orders',t.delivered_orders,
   'cancelled_or_refunded_orders',t.cancelled_or_refunded_orders,'reserved_discount',t.reserved_discount,
   'paid_discount',t.paid_discount,'attributed_paid_merchandise_sales',t.attributed_paid_merchandise_sales,
   'average_discount',t.average_discount),
  'campaigns',coalesce((select jsonb_agg(jsonb_build_object(
   'coupon_id',c.id,'code',c.code,'discount_type',c.discount_type,'discount_value',c.discount_value,
   'campaign_budget_amount',c.campaign_budget_amount,'is_active',c.is_active,'starts_at',c.starts_at,'expires_at',c.expires_at,
   'redemptions',c.redemptions,'paid_orders',c.paid_orders,'delivered_orders',c.delivered_orders,
   'reserved_discount',c.reserved_discount,'paid_discount',c.paid_discount,
   'attributed_paid_merchandise_sales',c.attributed_paid_merchandise_sales,
   'budget_remaining',case when c.campaign_budget_amount is null then null else greatest(0,c.campaign_budget_amount-c.reserved_discount) end
  ) order by c.reserved_discount desc,c.code) from per_coupon c),'[]'::jsonb)
 ) into v_result from totals t;
 return v_result;
end;$f$;
revoke all on function private.bazarika_owner_campaign_analytics(date,date) from public,anon;
grant execute on function private.bazarika_owner_campaign_analytics(date,date) to authenticated;
create or replace function public.bazarika_owner_campaign_analytics(p_from date default current_date-29,p_to date default current_date)
returns jsonb language sql stable set search_path='' as $f$
 select private.bazarika_owner_campaign_analytics(p_from,p_to);
$f$;
revoke all on function public.bazarika_owner_campaign_analytics(date,date) from public,anon;
grant execute on function public.bazarika_owner_campaign_analytics(date,date) to authenticated;
