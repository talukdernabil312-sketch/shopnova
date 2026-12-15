-- Align the immutable acceptance snapshot with the published Seller Agreement v1.1.
-- Historical acceptance rows are preserved; this version is recorded only when a seller accepts it.
CREATE OR REPLACE FUNCTION private.bazarika_accept_current_seller_agreement()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_version constant text := 'seller-v1.1-2026-12-16';
  v_snapshot constant text := 'A.R.T BAZAR Seller Agreement v1.1 (16 December 2026). 1. Commission: A.R.T marketplace commission is 5% of each seller product order-item line total recorded at checkout (quantity multiplied by item price). Delivery charges and separately identified taxes are excluded unless explicitly disclosed otherwise before order. A.R.T-owned/platform products carry no seller commission. Approved partial or full refunds may proportionately adjust seller proceeds and commission. Example: eligible product subtotal BDT 1,000; platform commission BDT 50; initial seller net BDT 950 before approved refunds and other lawful adjustments. 2. Orders and payout: only eligible delivered and paid orders may become payable after customer confirmation or the configured 7-day release condition, subject to active return/dispute checks and payout controls. No instant payout or fixed calendar date is guaranteed; gateway, bank/MFS processing, disputes, fraud review or legal holds may delay release. 3. Seller duties: provide accurate identity, contact and business information and verifiable documents; list lawful, authentic and safe goods; provide accurate images, descriptions, prices, stock, condition and warranty details; package safely, hand orders to couriers on time, update tracking and cooperate with after-sales support. Customer data may be used only for fulfilment and lawful purposes. Counterfeit, stolen, prohibited, unsafe or unlawful goods, fake orders/reviews, fee evasion and customer diversion are prohibited. Seller must comply with applicable tax, licensing and business laws. 4. Risk and platform responsibilities: seller bears ordinary sourcing, inventory, packaging, staffing and operating losses attributable to seller activity. This does not waive A.R.T responsibilities for its own misconduct, negligence, payment errors or duties under applicable law, nor customer statutory rights. A.R.T may proportionately review listings, hold payouts or restrict accounts during documented safety, fraud, payment, complaint, return or dispute investigations, with applicable notice and review processes. 5. Consent and changes: seller acceptance is recorded with account ID, agreement version, timestamp and immutable text snapshot. Material changes, including commission changes, must be notified with the new rate and effective date before taking effect and require renewed acceptance where applicable. Existing orders retain the commission rate applicable to them unless lawfully agreed otherwise. Mandatory Bangladesh law prevails. This is an operational platform draft and requires local legal review and business-entity details before public launch.';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  INSERT INTO private.bazarika_seller_agreement_acceptances(seller_user_id,agreement_version,agreement_snapshot)
  VALUES(v_uid,v_version,v_snapshot)
  ON CONFLICT(seller_user_id,agreement_version) DO NOTHING;
  RETURN jsonb_build_object('success',true,'agreement_version',v_version,'accepted_at',
    (SELECT a.accepted_at FROM private.bazarika_seller_agreement_acceptances a WHERE a.seller_user_id=v_uid AND a.agreement_version=v_version));
END;
$function$;
REVOKE ALL ON FUNCTION private.bazarika_accept_current_seller_agreement() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.bazarika_accept_current_seller_agreement() TO authenticated;
CREATE OR REPLACE FUNCTION public.bazarika_accept_current_seller_agreement()
RETURNS jsonb LANGUAGE sql SET search_path = ''
AS $function$ SELECT private.bazarika_accept_current_seller_agreement(); $function$;
REVOKE ALL ON FUNCTION public.bazarika_accept_current_seller_agreement() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bazarika_accept_current_seller_agreement() TO authenticated;
