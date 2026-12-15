create or replace function private.shopnova_validate_return_update()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_total numeric(14,2); v_prior_refunds numeric(14,2);
begin
 if not private.bazarika_mfa_aal2_when_enrolled() then
  raise exception 'Verified MFA and AAL2 session required to review refunds' using errcode='42501';
 end if;
 if not private.bazarika_is_owner() then
  raise exception 'Only A.R.T BAZAR administrators can review return requests' using errcode='42501';
 end if;
 if NEW.order_id is distinct from OLD.order_id or NEW.user_id is distinct from OLD.user_id
  or NEW.reason is distinct from OLD.reason or NEW.customer_note is distinct from OLD.customer_note
  or NEW.created_at is distinct from OLD.created_at then
  raise exception 'Return request identity and customer evidence are immutable';
 end if;
 if NEW.status is distinct from OLD.status and not (
  (OLD.status='requested' and NEW.status in ('approved','rejected')) or
  (OLD.status='approved' and NEW.status in ('received','rejected')) or
  (OLD.status='received' and NEW.status='refunded')
 ) then raise exception 'Invalid return request status transition'; end if;
 if OLD.status='refunded' and (NEW.refund_amount is distinct from OLD.refund_amount
  or NEW.refund_reference is distinct from OLD.refund_reference) then
  raise exception 'Recorded refund evidence cannot be changed';
 end if;
 select o.total_amount into v_total from public.orders o where o.id=NEW.order_id for update;
 if NEW.status='refunded' then
  if NEW.refund_amount is null or NEW.refund_amount<=0 then raise exception 'Refund amount must be greater than zero'; end if;
  select coalesce(sum(rr.refund_amount),0) into v_prior_refunds from public.shopnova_return_requests rr
  where rr.order_id=NEW.order_id and rr.status='refunded' and rr.id<>NEW.id;
  if NEW.refund_amount>(coalesce(v_total,0)-v_prior_refunds) then
   raise exception 'Cumulative refunds cannot exceed the original order total';
  end if;
  if nullif(trim(NEW.refund_reference),'') is null then
   raise exception 'A verified manual or gateway refund reference is required';
  end if;
 elsif coalesce(NEW.refund_amount,0)<>0 then
  raise exception 'Refund amount can only be recorded when status is refunded';
 end if;
 NEW.updated_at:=now(); return NEW;
end;$function$;