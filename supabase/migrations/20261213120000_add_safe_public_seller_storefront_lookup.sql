-- Public seller storefront lookup: expose only approved, non-sensitive store fields.
CREATE OR REPLACE FUNCTION public.bazarika_public_seller_store(p_seller_id uuid)
RETURNS TABLE (seller_id uuid, store_name text, description text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.user_id, s.store_name, s.description
  FROM public.shopnova_sellers AS s
  WHERE s.user_id = p_seller_id
    AND s.status = 'approved'
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.bazarika_public_seller_store(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bazarika_public_seller_store(uuid) TO anon, authenticated;
