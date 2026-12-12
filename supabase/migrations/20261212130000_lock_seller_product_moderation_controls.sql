-- Keep seller-managed product listings in moderation until an administrator publishes them.
DROP POLICY IF EXISTS "ShopNova product update access" ON public.products;
CREATE POLICY "ShopNova product update access" ON public.products FOR UPDATE TO authenticated
USING (((SELECT (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin') OR (seller_id = (SELECT auth.uid()) AND private.bazarika_seller_is_eligible((SELECT auth.uid())) AND is_active = false))
WITH CHECK (((SELECT (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin') OR (seller_id = (SELECT auth.uid()) AND private.bazarika_seller_is_eligible((SELECT auth.uid())) AND is_active = false AND is_featured = false));
DROP POLICY IF EXISTS "ShopNova product delete access" ON public.products;
CREATE POLICY "ShopNova product delete access" ON public.products FOR DELETE TO authenticated
USING (((SELECT (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin') OR (seller_id = (SELECT auth.uid()) AND private.bazarika_seller_is_eligible((SELECT auth.uid())) AND is_active = false));
