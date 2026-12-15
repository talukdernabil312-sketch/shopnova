-- Versioned seller agreement acceptance and mandatory pre-application consent.
create table if not exists private.bazarika_seller_agreement_acceptances (
 id uuid primary key default gen_random_uuid(),
 seller_user_id uuid not null references auth.users(id) on delete restrict,
 agreement_version text not null,
 agreement_snapshot text not null,
 accepted_at timestamptz not null default now(),
 unique(seller_user_id,agreement_version)
);
alter table private.bazarika_seller_agreement_acceptances enable row level security;
revoke all on private.bazarika_seller_agreement_acceptances from public,anon,authenticated;
create or replace function private.bazarika_accept_current_seller_agreement()
returns jsonb language plpgsql security definer set search_path=''
as $f$
declare v_uid uuid:=auth.uid(); v_version constant text:='seller-v1.0-2026-12-15';
v_snapshot constant text:='A.R.T BAZAR Seller Agreement v1.0 (2026-12-15). Seller identity and business details must be accurate and verifiable. Seller is responsible for lawful sourcing, authenticity, safety, product descriptions, images, pricing, stock, warranty disclosures, packaging, timely courier handover, tracking and after-sales cooperation. Marketplace commission is 10% of each seller product order-item line_total (quantity multiplied by item price as recorded at checkout), deducted from seller proceeds; delivery charges and separately identified taxes are excluded from this commission base unless displayed otherwise before order. A.R.T-owned/platform products carry no seller commission. Commission is calculated per order item and may be adjusted proportionately for approved refunds/returns. Seller net proceeds equal eligible item line total less commission and applicable adjustments. Payout is not instant: only eligible delivered and paid orders may become payable after customer confirmation or the configured 7-day release condition, subject to no active return/dispute and payout review/controls. Seller bears ordinary operating, sourcing, inventory, packaging and business losses attributable to seller operations; this does not waive A.R.T obligations for its own misconduct, payment errors, negligence or duties under applicable law, nor customer statutory rights. Seller must not list counterfeit, stolen, prohibited, unsafe or unlawful goods, manipulate orders/reviews, evade fees, misuse customer data or divert platform transactions. Seller must cooperate with lawful verification, complaints, returns/refunds and investigations. A.R.T may moderate listings, hold eligible payouts or restrict accounts proportionately during documented safety, fraud, payment or policy reviews, with applicable notice/review processes. Seller remains responsible for taxes, licences and legal compliance applicable to seller activity. No guaranteed sales, income, delivery time or payout date is promised. Mandatory Bangladesh law prevails; this agreement is a platform operational draft and should be legally reviewed before launch.';
begin
 if v_uid is null then raise exception 'Sign in required' using errcode='42501'; end if;
 insert into private.bazarika_seller_agreement_acceptances(seller_user_id,agreement_version,agreement_snapshot)
 values(v_uid,v_version,v_snapshot) on conflict(seller_user_id,agreement_version) do nothing;
 return jsonb_build_object('success',true,'agreement_version',v_version,'accepted_at',
 (select accepted_at from private.bazarika_seller_agreement_acceptances where seller_user_id=v_uid and agreement_version=v_version));
end;$f$;
create or replace function public.bazarika_accept_current_seller_agreement()
returns jsonb language sql security invoker set search_path=''
as $f$ select private.bazarika_accept_current_seller_agreement(); $f$;
revoke all on function private.bazarika_accept_current_seller_agreement() from public,anon;
revoke all on function public.bazarika_accept_current_seller_agreement() from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.bazarika_accept_current_seller_agreement() to authenticated;
grant execute on function public.bazarika_accept_current_seller_agreement() to authenticated;
create or replace function private.bazarika_require_seller_agreement_before_application()
returns trigger language plpgsql security definer set search_path=''
as $f$
begin
 if auth.uid() is not null and new.user_id<>auth.uid() then
  raise exception 'You may only create your own seller application' using errcode='42501';
 end if;
 if not exists(select 1 from private.bazarika_seller_agreement_acceptances a
   where a.seller_user_id=new.user_id and a.agreement_version='seller-v1.0-2026-12-15') then
  raise exception 'Please review and accept the current A.R.T Seller Agreement before applying' using errcode='42501';
 end if;
 return new;
end;$f$;
drop trigger if exists bazarika_seller_agreement_required on public.shopnova_sellers;
create trigger bazarika_seller_agreement_required before insert on public.shopnova_sellers
for each row execute function private.bazarika_require_seller_agreement_before_application();
