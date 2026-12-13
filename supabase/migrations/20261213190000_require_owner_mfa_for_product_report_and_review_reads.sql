-- Require Owner MFA before reading private product reports or unpublished reviews.
DROP POLICY IF EXISTS "A.R.T product report read" ON public.shopnova_product_reports;
CREATE POLICY "A.R.T product report read"
ON public.shopnova_product_reports
FOR SELECT TO authenticated
USING (
  user_id=(SELECT auth.uid())
  OR (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
);

DROP POLICY IF EXISTS "A.R.T product review read" ON public.shopnova_product_reviews;
CREATE POLICY "A.R.T product review read"
ON public.shopnova_product_reviews
FOR SELECT TO anon, authenticated
USING (
  status='published'
  OR (auth.uid() IS NOT NULL AND user_id=(SELECT auth.uid()))
  OR (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
);
