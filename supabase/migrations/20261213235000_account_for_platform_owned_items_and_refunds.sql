-- Keep seller and platform-owned product revenue/refunds distinct in the immutable ledger.
-- Also record delivery-fee refunds separately so no refunded amount silently disappears.

begin;

alter table private.bazarika_financial_ledger
  drop constraint bazarika_financial_ledger_event_type_check,
  drop constraint bazarika_financial_ledger_check1;

alter table private.bazarika_financial_ledger
  add constraint bazarika_financial_ledger_event_type_check
    check (event_type = any (array[
      'sale','refund_adjustment','seller_payout','platform_promotion',
      'promotion_refund_adjustment','platform_sale',
      'platform_item_refund_adjustment','platform_delivery_refund_adjustment'
    ])),
  add constraint bazarika_financial_ledger_check1
    check (
      (event_type='sale' and seller_id is not null and order_item_id is not null
        and order_id is not null and payout_request_id is null and return_request_id is null)
      or (event_type='refund_adjustment' and seller_id is not null and order_item_id is not null
        and order_id is not null and return_request_id is not null and payout_request_id is null)
      or (event_type='seller_payout' and seller_id is not null and payout_request_id is not null
        and order_id is null and order_item_id is null and return_request_id is null)
      or (event_type='platform_promotion' and seller_id is null and order_id is not null
        and order_item_id is null and payout_request_id is null and return_request_id is null)
      or (event_type='promotion_refund_adjustment' and seller_id is null and order_id is not null
        and order_item_id is null and payout_request_id is null and return_request_id is not null)
      or (event_type='platform_sale' and seller_id is null and order_id is not null
        and order_item_id is not null and payout_request_id is null and return_request_id is null)
      or (event_type='platform_item_refund_adjustment' and seller_id is null and order_id is not null
        and order_item_id is not null and payout_request_id is null and return_request_id is not null)
      or (event_type='platform_delivery_refund_adjustment' and seller_id is null and order_id is not null
        and order_item_id is null and payout_request_id is null and return_request_id is not null)
    );

create unique index if not exists bazarika_ledger_platform_sale_item_uidx
  on private.bazarika_financial_ledger(order_item_id)
  where event_type='platform_sale';

create unique index if not exists bazarika_ledger_platform_item_refund_uidx
  on private.bazarika_financial_ledger(return_request_id,order_item_id)
  where event_type='platform_item_refund_adjustment';

create unique index if not exists bazarika_ledger_delivery_refund_return_uidx
  on private.bazarika_financial_ledger(return_request_id)
  where event_type='platform_delivery_refund_adjustment';

create or replace function private.bazarika_record_order_item_sale()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.seller_id is not null then
    insert into private.bazarika_financial_ledger
      (event_type,seller_id,order_id,order_item_id,gross_amount,platform_commission,seller_net_amount)
    values
      ('sale',new.seller_id,new.order_id,new.id,new.line_total,new.platform_commission,new.seller_net_amount)
    on conflict do nothing;
  else
    insert into private.bazarika_financial_ledger
      (event_type,order_id,order_item_id,gross_amount,platform_commission,seller_net_amount)
    values
      ('platform_sale',new.order_id,new.id,new.line_total,0,0)
    on conflict do nothing;
  end if;
  return new;
end;
$function$;

create or replace function private.bazarika_record_refund_adjustment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_subtotal numeric(14,2);
  v_discount numeric(14,2);
  v_delivery_fee numeric(14,2);
  v_paid_merchandise numeric(14,2);
  v_prior_merchandise_refunds numeric(14,2);
  v_remaining_merchandise numeric(14,2);
  v_prior_delivery_refunds numeric(14,2);
  v_remaining_delivery numeric(14,2);
  v_allocated numeric(14,2);
  v_delivery_refund numeric(14,2);
  v_ratio numeric;
  v_promo_reversal numeric(14,2);
  v_item record;
  v_item_count integer;
  v_item_index integer:=0;
  v_item_refund_gross numeric(14,2);
  v_remaining_refund_gross numeric(14,2);
begin
  if new.status='refunded' and old.status is distinct from 'refunded' then
    select o.subtotal,coalesce(o.discount_amount,0),coalesce(o.delivery_fee,0)
      into v_subtotal,v_discount,v_delivery_fee
    from public.orders o
    where o.id=new.order_id
    for update;

    v_paid_merchandise:=greatest(coalesce(v_subtotal,0)-coalesce(v_discount,0),0);
    if coalesce(v_subtotal,0)<=0 then
      v_allocated:=0;
      v_ratio:=0;
    else
      select coalesce(sum(l.gross_amount),0)
        into v_prior_merchandise_refunds
      from private.bazarika_financial_ledger l
      where l.order_id=new.order_id
        and l.event_type in ('refund_adjustment','platform_item_refund_adjustment');

      v_remaining_merchandise:=greatest(v_paid_merchandise-coalesce(v_prior_merchandise_refunds,0),0);
      v_allocated:=least(new.refund_amount,v_remaining_merchandise);
      v_ratio:=case when v_paid_merchandise>0 then v_allocated/v_paid_merchandise else 0 end;
    end if;

    if v_allocated>0 then
      v_remaining_refund_gross:=v_allocated;
      select count(*) into v_item_count
      from public.order_items oi
      where oi.order_id=new.order_id;

      for v_item in
        select oi.id,oi.seller_id,oi.line_total,oi.platform_commission,oi.seller_net_amount
        from public.order_items oi
        where oi.order_id=new.order_id
        order by oi.id
      loop
        v_item_index:=v_item_index+1;
        if v_item_index=v_item_count then
          v_item_refund_gross:=v_remaining_refund_gross;
        else
          v_item_refund_gross:=least(
            v_remaining_refund_gross,
            round((v_item.line_total*(v_paid_merchandise/v_subtotal))*v_ratio,2)
          );
        end if;
        v_remaining_refund_gross:=greatest(v_remaining_refund_gross-v_item_refund_gross,0);

        if v_item_refund_gross>0 and v_item.seller_id is not null then
          insert into private.bazarika_financial_ledger
            (event_type,seller_id,order_id,order_item_id,return_request_id,
             gross_amount,platform_commission,seller_net_amount)
          values
            ('refund_adjustment',v_item.seller_id,new.order_id,v_item.id,new.id,
             v_item_refund_gross,
             round(v_item.platform_commission*v_ratio,2),
             -round(v_item.seller_net_amount*v_ratio,2))
          on conflict do nothing;
        elsif v_item_refund_gross>0 then
          insert into private.bazarika_financial_ledger
            (event_type,order_id,order_item_id,return_request_id,
             gross_amount,platform_commission,seller_net_amount)
          values
            ('platform_item_refund_adjustment',new.order_id,v_item.id,new.id,
             v_item_refund_gross,0,0)
          on conflict do nothing;
        end if;
      end loop;

      v_promo_reversal:=round(v_discount*v_ratio,2);
      if v_promo_reversal>0 then
        insert into private.bazarika_financial_ledger
          (event_type,order_id,return_request_id,gross_amount,platform_commission,seller_net_amount)
        values
          ('promotion_refund_adjustment',new.order_id,new.id,
           v_promo_reversal,v_promo_reversal,0)
        on conflict do nothing;
      end if;
    end if;

    select coalesce(sum(l.gross_amount),0)
      into v_prior_delivery_refunds
    from private.bazarika_financial_ledger l
    where l.order_id=new.order_id
      and l.event_type='platform_delivery_refund_adjustment';

    v_remaining_delivery:=greatest(v_delivery_fee-coalesce(v_prior_delivery_refunds,0),0);
    v_delivery_refund:=least(greatest(new.refund_amount-coalesce(v_allocated,0),0),v_remaining_delivery);
    if v_delivery_refund>0 then
      insert into private.bazarika_financial_ledger
        (event_type,order_id,return_request_id,gross_amount,platform_commission,seller_net_amount)
      values
        ('platform_delivery_refund_adjustment',new.order_id,new.id,v_delivery_refund,0,0)
      on conflict do nothing;
    end if;
  end if;
  return new;
end;
$function$;

create or replace function private.bazarika_owner_financial_reconciliation()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_result jsonb;
begin
  if not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Verified MFA and AAL2 session required' using errcode='42501';
  end if;

  if auth.uid() is null or not private.bazarika_is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;

  with accounting as (
    select l.*
    from private.bazarika_financial_ledger l
    join public.orders o on o.id=l.order_id
    where l.event_type in (
      'sale','refund_adjustment','platform_promotion','promotion_refund_adjustment',
      'platform_sale','platform_item_refund_adjustment','platform_delivery_refund_adjustment'
    )
      and o.status in ('delivered','refunded')
      and o.payment_status in ('paid','refunded')
  ),
  eligible as (
    select a.*
    from accounting a
    join public.orders o on o.id=a.order_id
    where a.event_type in ('sale','refund_adjustment')
      and o.status='delivered'
      and o.payment_status='paid'
      and (
        o.customer_delivery_status in ('confirmed','admin_released')
        or (
          o.customer_delivery_status='awaiting_confirmation'
          and exists (
            select 1 from public.shopnova_order_status_history h
            where h.order_id=o.id and h.new_status='delivered'
              and h.changed_at<=now()-interval '7 days'
          )
        )
      )
      and not exists (
        select 1 from public.shopnova_return_requests rr
        where rr.order_id=o.id and rr.status in ('requested','approved','received')
      )
  ),
  by_seller as (
    select
      a.seller_id,
      coalesce(sum(a.gross_amount) filter(where a.event_type='sale'),0) as gross_sales,
      coalesce(sum(a.gross_amount) filter(where a.event_type='refund_adjustment'),0) as refund_adjustments,
      coalesce(sum(a.platform_commission) filter(where a.event_type='sale'),0)
        - coalesce(sum(a.platform_commission) filter(where a.event_type='refund_adjustment'),0) as platform_commission,
      coalesce(sum(a.seller_net_amount),0) as seller_net_earned,
      coalesce((select sum(e.seller_net_amount) from eligible e where e.seller_id=a.seller_id),0) as payout_eligible,
      coalesce((
        select -sum(p.seller_net_amount)
        from private.bazarika_financial_ledger p
        where p.seller_id=a.seller_id and p.event_type='seller_payout'
      ),0) as payouts_paid,
      coalesce((
        select sum(p.amount) from public.shopnova_payout_requests p
        where p.seller_id=a.seller_id and p.status='pending'
      ),0) as payouts_pending,
      coalesce((
        select sum(p.amount) from public.shopnova_payout_requests p
        where p.seller_id=a.seller_id and p.status='approved'
      ),0) as payouts_approved
    from accounting a
    where a.seller_id is not null
    group by a.seller_id
  ),
  all_totals as (
    select
      coalesce(sum(gross_amount) filter(where event_type in ('sale','platform_sale')),0) as gross_sales,
      coalesce(sum(gross_amount) filter(where event_type in (
        'refund_adjustment','platform_item_refund_adjustment','platform_delivery_refund_adjustment'
      )),0) as refunds,
      coalesce(sum(platform_commission) filter(where event_type='sale'),0)
        - coalesce(sum(platform_commission) filter(where event_type='refund_adjustment'),0) as commission_before_promotions,
      coalesce(sum(gross_amount) filter(where event_type='platform_promotion'),0) as promotion_expense,
      coalesce(sum(gross_amount) filter(where event_type='promotion_refund_adjustment'),0) as promotion_refund_reversed,
      coalesce(sum(gross_amount) filter(where event_type='platform_sale'),0) as platform_owned_product_sales,
      coalesce(sum(gross_amount) filter(where event_type='platform_item_refund_adjustment'),0) as platform_owned_product_refunds,
      coalesce(sum(gross_amount) filter(where event_type='platform_delivery_refund_adjustment'),0) as platform_delivery_refunds,
      coalesce(sum(seller_net_amount) filter(where event_type in ('sale','refund_adjustment')),0) as seller_net
    from accounting
  )
  select jsonb_build_object(
    'currency','BDT',
    'generated_at',now(),
    'totals',jsonb_build_object(
      'gross_sales',t.gross_sales,
      'refund_gross_adjustments',t.refunds,
      'platform_commission_before_promotions',t.commission_before_promotions,
      'platform_promotion_expense',t.promotion_expense,
      'platform_promotion_refund_reversed',t.promotion_refund_reversed,
      'platform_commission_earned',t.commission_before_promotions-t.promotion_expense+t.promotion_refund_reversed,
      'platform_owned_product_sales',t.platform_owned_product_sales,
      'platform_owned_product_refunds',t.platform_owned_product_refunds,
      'platform_owned_product_net',t.platform_owned_product_sales-t.platform_owned_product_refunds,
      'platform_delivery_refunds',t.platform_delivery_refunds,
      'platform_total_net_before_delivery_refunds',
        (t.commission_before_promotions-t.promotion_expense+t.promotion_refund_reversed)
        +(t.platform_owned_product_sales-t.platform_owned_product_refunds),
      'seller_net_earned',t.seller_net,
      'seller_payouts_paid',coalesce((
        select -sum(seller_net_amount)
        from private.bazarika_financial_ledger
        where event_type='seller_payout'
      ),0),
      'ledger_entries',(select count(*) from private.bazarika_financial_ledger)
    ),
    'sellers',coalesce((
      select jsonb_agg(jsonb_build_object(
        'seller_id',s.seller_id,
        'gross_sales',s.gross_sales,
        'refund_adjustments',s.refund_adjustments,
        'platform_commission',s.platform_commission,
        'seller_net_earned',s.seller_net_earned,
        'payouts_paid',s.payouts_paid,
        'payouts_pending',s.payouts_pending,
        'payouts_approved',s.payouts_approved,
        'remaining_ledger_balance',s.seller_net_earned-s.payouts_paid,
        'available_after_reservations',s.payout_eligible-s.payouts_paid-s.payouts_pending-s.payouts_approved
      ) order by s.seller_id)
      from by_seller s
    ),'[]'::jsonb)
  )
  into v_result
  from all_totals t;

  return v_result;
end;
$function$;

commit;
