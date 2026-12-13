DROP POLICY IF EXISTS "A.R.T customer or verified Owner shipment read" ON public.shopnova_shipments;
CREATE POLICY "A.R.T customer or verified Owner shipment read"
ON public.shopnova_shipments FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = shopnova_shipments.order_id AND o.user_id = (SELECT auth.uid()))
  OR ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
);
DROP POLICY IF EXISTS "A.R.T customer seller or Owner order item read" ON public.order_items;
CREATE POLICY "A.R.T customer seller or Owner order item read"
ON public.order_items FOR SELECT TO authenticated
USING (
  seller_id = (SELECT auth.uid())
  OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.user_id = (SELECT auth.uid()))
  OR ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
);
DROP POLICY IF EXISTS "A.R.T customer seller or Owner fulfillment read" ON public.shopnova_seller_fulfillments;
CREATE POLICY "A.R.T customer seller or Owner fulfillment read"
ON public.shopnova_seller_fulfillments FOR SELECT TO authenticated
USING (
  seller_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.id = shopnova_seller_fulfillments.order_item_id AND o.user_id = (SELECT auth.uid())
  )
  OR ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
);
DROP POLICY IF EXISTS "A.R.T fulfillment audit visible to related parties or verified " ON public.shopnova_seller_fulfillment_audit;
CREATE POLICY "A.R.T fulfillment audit visible to related parties or verified Owner"
ON public.shopnova_seller_fulfillment_audit FOR SELECT TO authenticated
USING (
  seller_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.id = shopnova_seller_fulfillment_audit.order_item_id AND o.user_id = (SELECT auth.uid())
  )
  OR ((SELECT private.bazarika_is_owner()) AND (SELECT private.bazarika_mfa_aal2_when_enrolled()))
);
