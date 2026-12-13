
DROP POLICY IF EXISTS "Related parties read delivery proof" ON storage.objects;

CREATE POLICY "Related parties read delivery proof"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'bazarika-delivery-proofs'
  AND (
    (
      private.bazarika_is_owner()
      AND private.bazarika_mfa_aal2_when_enrolled()
    )
    OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR EXISTS (
      SELECT 1
      FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      JOIN public.shopnova_seller_fulfillments f ON f.order_item_id = oi.id
      WHERE oi.id::text = (storage.foldername(objects.name))[2]
        AND o.user_id = (SELECT auth.uid())
        AND f.delivery_proof_path = objects.name
    )
  )
);
