-- Remove per-row auth function evaluation from RLS predicates and require MFA
-- for Owner access to private cancellation and seller records.
DROP POLICY IF EXISTS "A.R.T customer review insert" ON public.reviews;
CREATE POLICY "A.R.T customer review insert"
ON public.reviews FOR INSERT TO authenticated
WITH CHECK (user_id=(SELECT auth.uid()) AND is_published=false);

DROP POLICY IF EXISTS "A.R.T customer unpublished review update" ON public.reviews;
CREATE POLICY "A.R.T customer unpublished review update"
ON public.reviews FOR UPDATE TO authenticated
USING (user_id=(SELECT auth.uid()) AND NOT is_published)
WITH CHECK (user_id=(SELECT auth.uid()) AND NOT is_published);

DROP POLICY IF EXISTS "A.R.T cancellation request read" ON public.shopnova_order_cancellation_requests;
CREATE POLICY "A.R.T cancellation request read"
ON public.shopnova_order_cancellation_requests FOR SELECT TO authenticated
USING (
  customer_id=(SELECT auth.uid())
  OR (
    (SELECT private.bazarika_is_owner())
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
  )
);

DROP POLICY IF EXISTS "A.R.T customer cancellation request insert" ON public.shopnova_order_cancellation_requests;
CREATE POLICY "A.R.T customer cancellation request insert"
ON public.shopnova_order_cancellation_requests FOR INSERT TO authenticated
WITH CHECK (
  customer_id=(SELECT auth.uid())
  AND status='pending'
  AND reviewed_by IS NULL
  AND reviewed_at IS NULL
  AND EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id=shopnova_order_cancellation_requests.order_id
      AND o.user_id=(SELECT auth.uid())
      AND o.status IN ('pending','confirmed')
  )
);

DROP POLICY IF EXISTS "A.R.T seller application" ON public.shopnova_sellers;
CREATE POLICY "A.R.T seller application"
ON public.shopnova_sellers FOR INSERT TO authenticated
WITH CHECK (
  (user_id=(SELECT auth.uid()) AND status='pending')
  OR (
    (SELECT private.bazarika_is_owner())
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
  )
);

DROP POLICY IF EXISTS "A.R.T seller profile owner read or verified Owner" ON public.shopnova_sellers;
CREATE POLICY "A.R.T seller profile owner read or verified Owner"
ON public.shopnova_sellers FOR SELECT TO authenticated
USING (
  user_id=(SELECT auth.uid())
  OR (
    (SELECT private.bazarika_is_owner())
    AND (SELECT private.bazarika_mfa_aal2_when_enrolled())
  )
);
