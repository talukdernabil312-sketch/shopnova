-- Enforce enrolled Owner MFA on every order/delivery/return administrative read or write.
DROP POLICY IF EXISTS "A.R.T customer seller or verified Owner delivery event read" ON public.shopnova_customer_delivery_events;
CREATE POLICY "A.R.T customer seller or verified Owner delivery event read"
ON public.shopnova_customer_delivery_events FOR SELECT TO authenticated
USING (
  customer_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.order_items oi
    WHERE oi.order_id = shopnova_customer_delivery_events.order_id
      AND oi.seller_id = (SELECT auth.uid())
  )
  OR ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
);
DROP POLICY IF EXISTS "A.R.T customer seller or verified Owner order history read" ON public.shopnova_order_status_history;
CREATE POLICY "A.R.T customer seller or verified Owner order history read"
ON public.shopnova_order_status_history FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = shopnova_order_status_history.order_id AND o.user_id = (SELECT auth.uid()))
  OR EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = shopnova_order_status_history.order_id AND oi.seller_id = (SELECT auth.uid()))
  OR ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
);
DROP POLICY IF EXISTS "A.R.T customer or verified Owner return audit read" ON public.shopnova_return_request_audit;
CREATE POLICY "A.R.T customer or verified Owner return audit read"
ON public.shopnova_return_request_audit FOR SELECT TO authenticated
USING (customer_id = (SELECT auth.uid()) OR ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled())));
DROP POLICY IF EXISTS "A.R.T Owner MFA cancellation review" ON public.shopnova_order_cancellation_requests;
CREATE POLICY "A.R.T Owner MFA cancellation review"
ON public.shopnova_order_cancellation_requests FOR UPDATE TO authenticated
USING ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
WITH CHECK ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()));
DROP POLICY IF EXISTS "A.R.T Owner MFA delivery zone management" ON public.shopnova_delivery_zones;
CREATE POLICY "A.R.T Owner MFA delivery zone management"
ON public.shopnova_delivery_zones FOR ALL TO authenticated
USING ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
WITH CHECK ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()));
DROP POLICY IF EXISTS "A.R.T Owner MFA shipment insert" ON public.shopnova_shipments;
CREATE POLICY "A.R.T Owner MFA shipment insert"
ON public.shopnova_shipments FOR INSERT TO authenticated
WITH CHECK ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()));
DROP POLICY IF EXISTS "A.R.T Owner MFA shipment update" ON public.shopnova_shipments;
CREATE POLICY "A.R.T Owner MFA shipment update"
ON public.shopnova_shipments FOR UPDATE TO authenticated
USING ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
WITH CHECK ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()));
DROP POLICY IF EXISTS "A.R.T Owner MFA shipment delete" ON public.shopnova_shipments;
REVOKE DELETE ON TABLE public.shopnova_shipments FROM authenticated, anon;
