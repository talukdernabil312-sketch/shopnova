-- Harden seller KYC activation guard name resolution.
CREATE OR REPLACE FUNCTION private.require_seller_kyc_before_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE verification_status text;
BEGIN
  IF NEW.status='approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    SELECT k.status INTO verification_status
      FROM public.shopnova_seller_kyc AS k
      WHERE k.user_id=NEW.user_id;
    IF verification_status IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION 'Seller identity verification must be approved before seller activation.'
        USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.require_seller_kyc_before_approval() FROM PUBLIC,anon,authenticated;
