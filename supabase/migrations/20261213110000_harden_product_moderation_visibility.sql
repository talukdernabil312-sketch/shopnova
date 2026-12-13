-- Replace legacy JWT role checks with the verified Owner authorization helper.
-- User-editable or stale app_metadata must never grant product/report/review visibility.

DROP POLICY IF EXISTS "ShopNova product read access" ON public.products;
CREATE POLICY "A.R.T product read access" ON public.products
FOR SELECT TO anon, authenticated
USING (
  (is_active AND (seller_id IS NULL OR private.bazarika_seller_is_eligible(seller_id)))
  OR (auth.uid() IS NOT NULL AND seller_id = (SELECT auth.uid()))
  OR (auth.uid() IS NOT NULL AND private.bazarika_is_owner())
);

DROP POLICY IF EXISTS "ShopNova product report read" ON public.shopnova_product_reports;
CREATE POLICY "A.R.T product report read" ON public.shopnova_product_reports
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR private.bazarika_is_owner());

DROP POLICY IF EXISTS "ShopNova product review read" ON public.shopnova_product_reviews;
CREATE POLICY "A.R.T product review read" ON public.shopnova_product_reviews
FOR SELECT TO anon, authenticated
USING (
  status = 'published'
  OR (auth.uid() IS NOT NULL AND user_id = (SELECT auth.uid()))
  OR (auth.uid() IS NOT NULL AND private.bazarika_is_owner())
);
