-- Keep review reads scoped to the customer, Owner with MFA, or
-- staff explicitly granted products.moderate with an AAL2 session.
DROP POLICY IF EXISTS "A.R.T product review owner and customer read" ON public.shopnova_product_reviews;
CREATE POLICY "A.R.T product review scoped read"
ON public.shopnova_product_reviews
FOR SELECT
TO authenticated
USING (
  (auth.uid() IS NOT NULL AND user_id = (SELECT auth.uid()))
  OR (
    (SELECT auth.uid()) IS NOT NULL
    AND (SELECT private.bazarika_is_owner())
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
  )
  OR (
    (SELECT auth.uid()) IS NOT NULL
    AND (SELECT private.bazarika_staff_has_permission('products.moderate'))
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
    AND (SELECT auth.jwt()->>'aal') = 'aal2'
  )
);
