DROP POLICY IF EXISTS bazarika_mfa_aal2_when_enrolled ON public.shopnova_payout_requests;
CREATE POLICY "A.R.T Owner MFA payout review"
ON public.shopnova_payout_requests
FOR UPDATE TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND private.bazarika_is_owner()
  AND private.bazarika_mfa_aal2_when_enrolled()
)
WITH CHECK (
  auth.uid() IS NOT NULL
  AND private.bazarika_is_owner()
  AND private.bazarika_mfa_aal2_when_enrolled()
);

DROP POLICY IF EXISTS bazarika_mfa_aal2_when_enrolled ON public.shopnova_support_tickets;
DROP POLICY IF EXISTS "A.R.T Owner MFA support ticket review" ON public.shopnova_support_tickets;
CREATE POLICY "A.R.T Owner or permitted staff MFA support ticket review"
ON public.shopnova_support_tickets
FOR UPDATE TO authenticated
USING (
  (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
  OR (
    private.bazarika_staff_has_permission('support.reply')
    AND coalesce(auth.jwt()->>'aal','aal1')='aal2'
  )
)
WITH CHECK (
  (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
  OR (
    private.bazarika_staff_has_permission('support.reply')
    AND coalesce(auth.jwt()->>'aal','aal1')='aal2'
  )
);
