-- Public product reviews expose only customer-authored display fields.
-- Customer/order identifiers remain available only through authenticated owner/customer RLS.
CREATE OR REPLACE FUNCTION private.bazarika_public_product_reviews(p_product_id uuid)
RETURNS TABLE(rating smallint, review_text text, created_at timestamptz, admin_reply text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT r.rating, r.review_text, r.created_at, r.admin_reply
  FROM public.shopnova_product_reviews r
  WHERE r.product_id = p_product_id
    AND r.status = 'published'
  ORDER BY r.created_at DESC
  LIMIT 30;
$function$;

REVOKE ALL ON FUNCTION private.bazarika_public_product_reviews(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.bazarika_public_product_reviews(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.bazarika_public_product_reviews(p_product_id uuid)
RETURNS TABLE(rating smallint, review_text text, created_at timestamptz, admin_reply text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT * FROM private.bazarika_public_product_reviews(p_product_id);
$function$;

REVOKE ALL ON FUNCTION public.bazarika_public_product_reviews(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bazarika_public_product_reviews(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "A.R.T product review read" ON public.shopnova_product_reviews;
CREATE POLICY "A.R.T product review owner and customer read"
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
);
