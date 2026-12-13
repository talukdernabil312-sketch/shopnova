-- Require Owner MFA before reading payment metadata and private return/refund details.
DROP POLICY IF EXISTS "A.R.T customer or verified Owner payment read" ON public.payments;
CREATE POLICY "A.R.T customer or verified Owner payment read"
ON public.payments
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id=payments.order_id
      AND o.user_id=(SELECT auth.uid())
  )
  OR (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
);

DROP POLICY IF EXISTS "A.R.T customer or verified Owner return request read" ON public.shopnova_return_requests;
CREATE POLICY "A.R.T customer or verified Owner return request read"
ON public.shopnova_return_requests
FOR SELECT TO authenticated
USING (
  user_id=(SELECT auth.uid())
  OR (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
);

ALTER FUNCTION private.shopnova_admin_review_return_request(uuid,text,numeric,text,text)
  SET search_path TO '';
