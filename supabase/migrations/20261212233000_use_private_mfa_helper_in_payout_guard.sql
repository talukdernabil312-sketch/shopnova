-- Ensure payout review guard uses the private MFA helper rather than
-- querying auth.mfa_factors directly as the authenticated invoker.
-- This preserves the no-direct-factor-table-access boundary.

create or replace function private.shopnova_guard_payout_update()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_seller_status text;
  v_eligible numeric(12,2);
  v_other_reserved numeric(12,2);
begin
  if not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Additional MFA verification required' using errcode='42501';
  end if;

  if not private.bazarika_is_owner() then
    raise exception 'Only ShopNova administrators can review payout requests' using errcode='42501';
  end if;

  if NEW.id is distinct from OLD.id OR NEW.seller_id is distinct from OLD.seller_id
     OR NEW.amount is distinct from OLD.amount OR NEW.payout_method is distinct from OLD.payout_method
     OR NEW.payout_account is distinct from OLD.payout_account OR NEW.created_at is distinct from OLD.created_at THEN
    raise exception 'Payout request financial and ownership details are immutable';
  end if;
  if length(coalesce(NEW.admin_note,''))>1200 then
    raise exception 'Admin note must be 1,200 characters or fewer';
  end if;
  if NEW.payout_reference is distinct from OLD.payout_reference
     AND OLD.payout_reference IS NOT NULL THEN
    raise exception 'Recorded payout reference is immutable';
  end if;

  if NEW.status is distinct from OLD.status then
    if OLD.status='pending' AND NEW.status NOT IN ('approved','rejected') then
      raise exception 'Pending payouts can only be approved or rejected';
    elsif OLD.status='approved' AND NEW.status NOT IN ('paid','rejected') then
      raise exception 'Approved payouts can only be marked paid or rejected';
    elsif OLD.status IN ('paid','rejected') then
      raise exception 'Paid or rejected payout requests are final';
    end if;

    if NEW.status IN ('approved','paid') then
      select s.status into v_seller_status
      from public.shopnova_sellers s
      where s.user_id=NEW.seller_id
      for update;
      if v_seller_status is distinct from 'approved' then
        raise exception 'Seller is not approved; payout cannot be completed';
      end if;

      if NEW.status='paid'
         AND length(trim(coalesce(NEW.payout_reference,''))) not between 3 and 160 then
        raise exception 'A separate valid transaction reference is required before marking paid';
      end if;

      select coalesce(sum(l.seller_net_amount),0) into v_eligible
      from private.bazarika_financial_ledger l
      join public.orders o on o.id=l.order_id
      where l.seller_id=NEW.seller_id
        and l.event_type in ('sale','refund_adjustment')
        and o.status='delivered'
        and o.payment_status='paid'
        and (
          o.customer_delivery_status in ('confirmed','admin_released')
          or (o.customer_delivery_status='awaiting_confirmation' and exists (
            select 1 from public.shopnova_order_status_history h
            where h.order_id=o.id and h.new_status='delivered'
              and h.changed_at<=now()-interval '7 days'
          ))
        )
        and not exists (
          select 1 from public.shopnova_return_requests rr
          where rr.order_id=o.id and rr.status in ('requested','approved','received')
        );

      select coalesce(sum(pr.amount),0) into v_other_reserved
      from public.shopnova_payout_requests pr
      where pr.seller_id=NEW.seller_id
        and pr.id<>NEW.id and pr.status in ('pending','approved','paid');

      if NEW.amount>v_eligible-v_other_reserved then
        raise exception 'Payout cannot be approved or paid: eligible ledger balance must be reconciled after active returns, disputes and other reservations';
      end if;
    elsif NEW.status='rejected' and length(trim(coalesce(NEW.admin_note,'')))<3 then
      raise exception 'A clear rejection reason is required';
    end if;
  end if;

  NEW.updated_at:=now();
  return NEW;
end;
$function$;
