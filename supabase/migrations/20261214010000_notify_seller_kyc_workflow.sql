-- Notify the owner team when seller identity documents are submitted or resubmitted.
-- Notify the applicant when the KYC moves into active review.
CREATE OR REPLACE FUNCTION private.bazarika_notify_seller_kyc_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM private.shopnova_notify_admin_accounts(
      'Seller identity verification submitted',
      'A seller identity submission is ready for review. Open Seller management to inspect the application and documents.',
      'seller_kyc',
      NEW.user_id
    );
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'pending' AND OLD.status = 'rejected' THEN
      PERFORM private.shopnova_notify_admin_accounts(
        'Seller identity resubmitted',
        'A seller has submitted updated identity documents for review. Open Seller management.',
        'seller_kyc',
        NEW.user_id
      );
    ELSIF NEW.status = 'under_review' THEN
      PERFORM private.shopnova_create_notification(
        NEW.user_id,
        'Identity verification under review',
        'Your seller identity documents are being reviewed. We will notify you when a decision is made.',
        'seller_kyc',
        NULL
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.bazarika_notify_seller_kyc_workflow() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS bazarika_notify_seller_kyc_workflow ON public.shopnova_seller_kyc;
CREATE TRIGGER bazarika_notify_seller_kyc_workflow
AFTER INSERT OR UPDATE OF status ON public.shopnova_seller_kyc
FOR EACH ROW
EXECUTE FUNCTION private.bazarika_notify_seller_kyc_workflow();
