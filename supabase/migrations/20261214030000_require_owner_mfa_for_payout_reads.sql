DROP POLICY IF EXISTS "A.R.T seller own or verified Owner payout read" ON public.shopnova_payout_requests;

CREATE POLICY "A.R.T seller own or verified Owner payout read"
ON public.shopnova_payout_requests
FOR SELECT
TO authenticated
USING (
  seller_id = (SELECT auth.uid())
  OR (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
);
