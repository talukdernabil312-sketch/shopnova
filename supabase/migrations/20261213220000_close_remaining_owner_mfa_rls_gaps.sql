-- Close remaining direct-table Owner read/write paths that bypass MFA policy predicates.
DROP POLICY IF EXISTS "A.R.T address read own or verified Owner" ON public.addresses;
CREATE POLICY "A.R.T address read own or verified Owner"
ON public.addresses FOR SELECT TO authenticated
USING (
  user_id=(SELECT auth.uid())
  OR (
    (SELECT private.bazarika_is_owner())
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
  )
);

DROP POLICY IF EXISTS "A.R.T profile read own or verified Owner" ON public.profiles;
CREATE POLICY "A.R.T profile read own or verified Owner"
ON public.profiles FOR SELECT TO authenticated
USING (
  id=(SELECT auth.uid())
  OR (
    (SELECT private.bazarika_is_owner())
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
  )
);

DROP POLICY IF EXISTS "A.R.T customer or verified Owner order read" ON public.orders;
CREATE POLICY "A.R.T customer or verified Owner order read"
ON public.orders FOR SELECT TO authenticated
USING (
  user_id=(SELECT auth.uid())
  OR (
    (SELECT private.bazarika_is_owner())
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
  )
);

DROP POLICY IF EXISTS "A.R.T seller KYC owner read or verified Owner" ON public.shopnova_seller_kyc;
CREATE POLICY "A.R.T seller KYC owner read or verified Owner"
ON public.shopnova_seller_kyc FOR SELECT TO authenticated
USING (
  user_id=(SELECT auth.uid())
  OR (
    (SELECT private.bazarika_is_owner())
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
  )
);

DROP POLICY IF EXISTS "A.R.T Owner MFA seller update" ON public.shopnova_sellers;
CREATE POLICY "A.R.T Owner MFA seller update"
ON public.shopnova_sellers FOR UPDATE TO authenticated
USING (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
)
WITH CHECK (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
);

DROP POLICY IF EXISTS "A.R.T Owner MFA seller delete" ON public.shopnova_sellers;
CREATE POLICY "A.R.T Owner MFA seller delete"
ON public.shopnova_sellers FOR DELETE TO authenticated
USING (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
);

DROP POLICY IF EXISTS "A.R.T Owner MFA product review insert" ON public.shopnova_product_reviews;
CREATE POLICY "A.R.T Owner MFA product review insert"
ON public.shopnova_product_reviews FOR INSERT TO authenticated
WITH CHECK (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
);

DROP POLICY IF EXISTS "A.R.T Owner MFA product review update" ON public.shopnova_product_reviews;
CREATE POLICY "A.R.T Owner MFA product review update"
ON public.shopnova_product_reviews FOR UPDATE TO authenticated
USING (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
)
WITH CHECK (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
);

DROP POLICY IF EXISTS "A.R.T Owner MFA product review delete" ON public.shopnova_product_reviews;
CREATE POLICY "A.R.T Owner MFA product review delete"
ON public.shopnova_product_reviews FOR DELETE TO authenticated
USING (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
);

DROP POLICY IF EXISTS "A.R.T Owner MFA seller KYC review" ON public.shopnova_seller_kyc;
CREATE POLICY "A.R.T Owner MFA seller KYC review"
ON public.shopnova_seller_kyc FOR UPDATE TO authenticated
USING (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
)
WITH CHECK (
  (SELECT private.bazarika_is_owner())
  AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
);
