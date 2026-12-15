-- Enforce payout eligibility and available balance at request creation.
create or replace function private.shopnova_guard_payout_insert()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare
 v_seller_status text;
 v_eligible numeric(12,2);
 v_reserved numeric(12,2);
begin
 if auth.uid() is null or NEW.seller_id is distinct from auth.uid() then
  raise exception 'You may only request payout for your own seller account' using errcode='42501';
 end if;
 if NEW.status is distinct from 'pending' then
  raise exception 'New payout requests must start pending' using errcode='23514';
 end if;
 if NEW.payout_method not in ('bKash','Nagad','Bank transfer') then
  raise exception 'Unsupported payout method' using errcode='22023';
 end if;
 if length(trim(coalesce(NEW.payout_account,''))) not between 4 and 100
    or NEW.payout_account is distinct from trim(NEW.payout_account)
    or NEW.payout_account ~ '[[:cntrl:]]' then
  raise exception 'Invalid payout account details' using errcode='22023';
 end if;
 if NEW.amount is null or NEW.amount<=0 then
  raise exception 'Payout amount must be greater than zero' using errcode='22023';
 end if;
 select s.status into v_seller_status from public.shopnova_sellers s
 where s.user_id=NEW.seller_id for update;
 if v_seller_status is distinct from 'approved' then
  raise exception 'Only approved sellers can request payouts' using errcode='42501';
 end if;
 select coalesce(sum(l.seller_net_amount),0) into v_eligible
 from private.bazarika_financial_ledger l
 join public.orders o on o.id=l.order_id
 where l.seller_id=NEW.seller_id and l.event_type in ('sale','refund_adjustment')
  and o.status='delivered' and o.payment_status='paid'
  and (o.customer_delivery_status in ('confirmed','admin_released')
   or (o.customer_delivery_status='awaiting_confirmation' and exists(
    select 1 from public.shopnova_order_status_history h
    where h.order_id=o.id and h.new_status='delivered'
     and h.changed_at<=pg_catalog.now()-interval '7 days')))
  and not exists(select 1 from public.shopnova_return_requests rr
   where rr.order_id=o.id and rr.status in ('requested','approved','received'));
 select coalesce(sum(p.amount),0) into v_reserved
 from public.shopnova_payout_requests p
 where p.seller_id=NEW.seller_id and p.status in ('pending','approved','paid');
 if NEW.amount>v_eligible-v_reserved then
  raise exception 'Requested amount exceeds available eligible seller balance after reservations' using errcode='23514';
 end if;
 NEW.status:='pending';
 NEW.admin_note:=null;
 NEW.payout_reference:=null;
 return NEW;
end;
$function$;
drop trigger if exists shopnova_guard_payout_insert on public.shopnova_payout_requests;
create trigger shopnova_guard_payout_insert before insert on public.shopnova_payout_requests
for each row execute function private.shopnova_guard_payout_insert();
revoke all on function private.shopnova_guard_payout_insert() from public,anon,authenticated;
