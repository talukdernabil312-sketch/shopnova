-- Prevent concurrent pending identity submissions for the same account.
CREATE UNIQUE INDEX IF NOT EXISTS shopnova_customer_identity_one_open_submission
ON public.shopnova_customer_identity_submissions (user_id)
WHERE status IN ('pending', 'under_review');

-- A customer may have many saved addresses, but at most one default address.
CREATE UNIQUE INDEX IF NOT EXISTS addresses_one_default_per_user
ON public.addresses (user_id)
WHERE is_default = true;

-- Tighten private customer identity uploads to one owned folder and approved file types.
DROP POLICY IF EXISTS customer_identity_upload_own ON storage.objects;
CREATE POLICY customer_identity_upload_own
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'bazarika-customer-identity'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND COALESCE(array_length(storage.foldername(name), 1), 0) = 1
  AND storage.filename(name) ~* '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|pdf)$'
  AND COALESCE(metadata->>'mimetype', '') IN
    ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
  AND COALESCE((metadata->>'size')::bigint, 0) BETWEEN 1 AND 5242880
);
