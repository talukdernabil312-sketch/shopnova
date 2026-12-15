create or replace function private.bazarika_owner_customer_trust_scores(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
  if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Verified MFA and AAL2 session required' using errcode='42501'; end if;
  return coalesce((
    with order_stats as (
      select o.user_id,count(*)::integer total_orders,
        count(*) filter(where o.status='delivered')::integer delivered_orders,
        count(*) filter(where o.status in ('delivered','cancelled','refunded'))::integer terminal_orders,
        count(*) filter(where o.status in ('cancelled','refunded'))::integer cancelled_or_refunded_orders,
        count(*) filter(where o.status in ('pending','confirmed','processing','shipped'))::integer open_orders
      from public.orders o where o.created_at>=now()-interval '90 days' group by o.user_id
    ),
    cancellation_stats as (
      select cr.customer_id user_id,count(distinct cr.order_id) filter(where cr.status in ('pending','approved'))::integer active_cancellation_requests
      from public.shopnova_order_cancellation_requests cr where cr.created_at>=now()-interval '30 days' group by cr.customer_id
    ),
    return_stats as (
      select rr.user_id,count(distinct rr.order_id) filter(where rr.status in ('requested','approved','received'))::integer active_return_requests
      from public.shopnova_return_requests rr where rr.created_at>=now()-interval '90 days' group by rr.user_id
    ),
    case_stats as (
      select c.target_user_id user_id,count(*) filter(where c.status in ('open','under_review'))::integer open_investigation_cases
      from private.bazarika_fraud_investigation_cases c group by c.target_user_id
    ),
    metrics as (
      select o.user_id,o.total_orders,o.delivered_orders,o.terminal_orders,o.cancelled_or_refunded_orders,o.open_orders,
        coalesce(cs.active_cancellation_requests,0) active_cancellation_requests,
        coalesce(rs.active_return_requests,0) active_return_requests,
        coalesce(fs.open_investigation_cases,0) open_investigation_cases,p.identity_verification_status
      from order_stats o left join cancellation_stats cs on cs.user_id=o.user_id
      left join return_stats rs on rs.user_id=o.user_id left join case_stats fs on fs.user_id=o.user_id
      left join public.profiles p on p.id=o.user_id
    )
    select jsonb_agg(to_jsonb(x) order by cardinality(x.review_signals) desc,x.terminal_orders desc,x.user_id)
    from (
      select m.*,case when m.terminal_orders<5 then null else greatest(0,least(100,round(100.0*m.delivered_orders/nullif(m.terminal_orders,0))))::integer end customer_trust_score,
        case when m.terminal_orders<5 then 'insufficient_order_history' else 'delivery_history_available' end score_status,
        array_remove(array[
          case when m.active_cancellation_requests>=3 then 'repeated_cancellation_requests_30d' end,
          case when m.active_return_requests>=3 then 'repeated_active_return_requests_90d' end,
          case when m.open_investigation_cases>0 then 'open_investigation_case' end,
          case when m.identity_verification_status='rejected' then 'identity_verification_rejected' end
        ],null) review_signals
      from metrics m
      order by cardinality(array_remove(array[
        case when m.active_cancellation_requests>=3 then 'x' end,
        case when m.active_return_requests>=3 then 'x' end,
        case when m.open_investigation_cases>0 then 'x' end,
        case when m.identity_verification_status='rejected' then 'x' end
      ],null)) desc,m.terminal_orders desc,m.user_id
      limit greatest(1,least(coalesce(p_limit,100),200))
    ) x
  ),'[]'::jsonb);
end;
$function$;

create or replace function private.bazarika_owner_repeat_fraud_monitoring(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
  if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Verified MFA and AAL2 session required' using errcode='42501'; end if;
  return coalesce((
    with recent_orders as (
      select o.user_id,o.id,o.created_at,o.payment_method,o.payment_status,o.total_amount,o.status,
        count(*) over(partition by o.user_id order by o.created_at range between interval '10 minutes' preceding and current row)::integer orders_in_10m
      from public.orders o where o.created_at>=now()-interval '30 days'
    ),
    order_stats as (
      select user_id,max(orders_in_10m)::integer max_orders_in_10m,
        count(*) filter(where payment_method='cash_on_delivery' and payment_status in ('unpaid','pending') and status in ('pending','confirmed','processing') and total_amount>=50000)::integer high_value_unpaid_cod_orders,
        max(created_at) latest_order_at from recent_orders group by user_id
    ),
    cancellation_stats as (
      select cr.customer_id user_id,count(distinct cr.order_id)::integer cancellation_requests_30d
      from public.shopnova_order_cancellation_requests cr where cr.created_at>=now()-interval '30 days' and cr.status in ('pending','approved') group by cr.customer_id
    ),
    case_stats as (
      select c.target_user_id user_id,count(*) filter(where c.status in ('open','under_review'))::integer open_cases,
        array_agg(distinct c.signal_key) filter(where c.status in ('open','under_review')) signal_keys
      from private.bazarika_fraud_investigation_cases c group by c.target_user_id
    ),
    candidates as (
      select user_id from order_stats where max_orders_in_10m>=3 or high_value_unpaid_cod_orders>0
      union select user_id from cancellation_stats where cancellation_requests_30d>=3
      union select user_id from case_stats where open_cases>0
    ),
    combined as (
      select c.user_id,coalesce(os.max_orders_in_10m,0) max_orders_in_10m,
        coalesce(cs.cancellation_requests_30d,0) cancellation_requests_30d,
        coalesce(os.high_value_unpaid_cod_orders,0) high_value_unpaid_cod_orders,
        coalesce(fs.open_cases,0) open_investigation_cases,
        coalesce(fs.signal_keys,array[]::text[]) existing_case_signals,os.latest_order_at,
        array_remove(array[
          case when coalesce(os.max_orders_in_10m,0)>=3 then 'three_or_more_orders_in_10_minutes' end,
          case when coalesce(cs.cancellation_requests_30d,0)>=3 then 'three_or_more_cancellation_requests_30d' end,
          case when coalesce(os.high_value_unpaid_cod_orders,0)>0 then 'high_value_unpaid_cod_order_50000_bdt_or_more' end,
          case when coalesce(fs.open_cases,0)>0 then 'open_investigation_case' end
        ],null) review_signals
      from candidates c left join order_stats os on os.user_id=c.user_id
      left join cancellation_stats cs on cs.user_id=c.user_id left join case_stats fs on fs.user_id=c.user_id
    )
    select jsonb_agg(to_jsonb(x) order by cardinality(x.review_signals) desc,x.latest_order_at desc nulls last)
    from (select * from combined order by cardinality(review_signals) desc,latest_order_at desc nulls last limit greatest(1,least(coalesce(p_limit,100),200))) x
  ),'[]'::jsonb);
end;
$function$;

revoke all on function private.bazarika_owner_customer_trust_scores(integer) from public,anon,authenticated;
grant execute on function private.bazarika_owner_customer_trust_scores(integer) to authenticated;
revoke all on function private.bazarika_owner_repeat_fraud_monitoring(integer) from public,anon,authenticated;
grant execute on function private.bazarika_owner_repeat_fraud_monitoring(integer) to authenticated;

create or replace function public.bazarika_owner_customer_trust_scores(p_limit integer default 100)
returns jsonb language sql security invoker set search_path = ''
as $function$ select private.bazarika_owner_customer_trust_scores(p_limit); $function$;
revoke all on function public.bazarika_owner_customer_trust_scores(integer) from public,anon;
grant execute on function public.bazarika_owner_customer_trust_scores(integer) to authenticated;

create or replace function public.bazarika_owner_repeat_fraud_monitoring(p_limit integer default 100)
returns jsonb language sql security invoker set search_path = ''
as $function$ select private.bazarika_owner_repeat_fraud_monitoring(p_limit); $function$;
revoke all on function public.bazarika_owner_repeat_fraud_monitoring(integer) from public,anon;
grant execute on function public.bazarika_owner_repeat_fraud_monitoring(integer) to authenticated;
