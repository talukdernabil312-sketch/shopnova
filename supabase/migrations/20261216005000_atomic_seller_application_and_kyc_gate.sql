-- Atomic seller onboarding and KYC workflow guards.
CREATE OR REPLACE FUNCTION private.bazarika_submit_seller_application(
  p_store_name text,
  p_description text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_store_name text := btrim(coalesce(p_store_name,''));
  v_description text := nullif(btrim(coalesce(p_description,'')),'');
  v_version constant text := 'seller-v1.1-2026-12-16';
  v_snapshot constant text := 'A.R.T BAZAR Seller Agreement v1.1 (16 December 2026). 1. Commission: A.R.T marketplace commission is 5% of each seller product order-item line total recorded at checkout (quantity multiplied by item price). Delivery charges and separately identified taxes are excluded unless explicitly disclosed otherwise before order. A.R.T-owned/platform products carry no seller commission. Approved partial or full refunds may proportionately adjust seller proceeds and commission. Example: eligible product subtotal BDT 1,000; platform commission BDT 50; initial seller net BDT 950 before approved refunds and other lawful adjustments. 2. Orders and payout: only eligible delivered and paid orders may become payable after customer confirmation or the configured 7-day release condition, subject to active return/dispute checks and payout controls. No instant payout or fixed calendar date is guaranteed; gateway, bank/MFS processing, disputes, fraud review or legal holds may delay release. 3. Seller duties: provide accurate identity, contact and business information and verifiable documents; list lawful, authentic and safe goods; provide accurate images, descriptions, prices, stock, condition and warranty details; package safely, hand orders to couriers on time, update tracking and cooperate with after-sales support. Customer data may be used only for fulfilment and lawful purposes. Counterfeit, stolen, prohibited, unsafe or unlawful goods, fake orders/reviews, fee evasion and customer diversion are prohibited. Seller must comply with applicable tax, licensing and business laws. 4. Risk and platform responsibilities: seller bears ordinary sourcing, inventory, packaging, staffing and operating losses attributable to seller activity. This does not waive A.R.T responsibilities for its own misconduct, negligence, payment errors or duties under applicable law, nor customer statutory rights. A.R.T may proportionately review listings, hold payouts or restrict accounts during documented safety, fraud, payment, complaint, return or dispute investigations, with applicable notice and review processes. 5. Consent and changes: seller acceptance is recorded with account ID, agreement version, timestamp and immutable text snapshot. Material changes, including commission changes, must be notified with the new rate and effective date before taking effect and require renewed acceptance where applicable. Existing orders retain the commission rate applicable to them unless lawfully agreed otherwise. Mandatory Bangladesh law prevails. This is an operational platform draft and requires local legal review and business-entity details before public launch.';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text,0));
  IF length(v_store_name) NOT BETWEEN 2 AND 80 OR length(coalesce(v_description,''))>1000 THEN
    RAISE EXCEPTION 'Store name must be 2-80 characters and description at most 1000 characters' USING ERRCODE='22023';
  END IF;
  IF EXISTS(SELECT 1 FROM public.shopnova_sellers s WHERE s.user_id=v_uid) THEN
    RAISE EXCEPTION 'A seller application already exists for this account' USING ERRCODE='23505';
  END IF;
  INSERT INTO private.bazarika_seller_agreement_acceptances(seller_user_id,agreement_version,agreement_snapshot)
  VALUES(v_uid,v_version,v_snapshot)
  ON CONFLICT(seller_user_id,agreement_version) DO NOTHING;
  INSERT INTO public.shopnova_sellers(user_id,store_name,description,status)
  VALUES(v_uid,v_store_name,v_description,'pending');
  RETURN jsonb_build_object('success',true,'status','pending','agreement_version',v_version,'seller_user_id',v_uid);
END;
$function$;
REVOKE ALL ON FUNCTION private.bazarika_submit_seller_application(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.bazarika_submit_seller_application(text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.bazarika_submit_seller_application(p_store_name text,p_description text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SET search_path = ''
AS $function$ SELECT private.bazarika_submit_seller_application(p_store_name,p_description); $function$;
REVOKE ALL ON FUNCTION public.bazarika_submit_seller_application(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bazarika_submit_seller_application(text,text) TO authenticated;

CREATE OR REPLACE FUNCTION private.bazarika_require_seller_application_before_kyc()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_uid uuid:=auth.uid(); v_seller_status text;
BEGIN
  IF TG_OP='INSERT' THEN
    IF v_uid IS NULL OR NEW.user_id IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'You may only submit your own seller identity verification' USING ERRCODE='42501';
    END IF;
    SELECT s.status INTO v_seller_status FROM public.shopnova_sellers s WHERE s.user_id=NEW.user_id FOR SHARE;
    IF v_seller_status IS DISTINCT FROM 'pending' THEN
      RAISE EXCEPTION 'Submit a seller application and wait for review before KYC submission' USING ERRCODE='42501';
    END IF;
  ELSIF NEW.submission_version>OLD.submission_version THEN
    IF v_uid IS NULL OR NEW.user_id IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'You may only resubmit your own seller identity verification' USING ERRCODE='42501';
    END IF;
    SELECT s.status INTO v_seller_status FROM public.shopnova_sellers s WHERE s.user_id=NEW.user_id FOR SHARE;
    IF v_seller_status IS DISTINCT FROM 'rejected' THEN
      RAISE EXCEPTION 'Seller application must be in rejected status before KYC resubmission' USING ERRCODE='42501';
    END IF;
  ELSE
    RETURN NEW;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM private.bazarika_seller_agreement_acceptances a
    WHERE a.seller_user_id=NEW.user_id AND a.agreement_version='seller-v1.1-2026-12-16') THEN
    RAISE EXCEPTION 'Current Seller Agreement acceptance is required before KYC submission' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.bazarika_require_seller_application_before_kyc() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS bazarika_require_seller_application_before_kyc ON public.shopnova_seller_kyc;
CREATE TRIGGER bazarika_require_seller_application_before_kyc
BEFORE INSERT OR UPDATE OF submission_version ON public.shopnova_seller_kyc
FOR EACH ROW EXECUTE FUNCTION private.bazarika_require_seller_application_before_kyc();
