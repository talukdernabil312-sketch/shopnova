DROP POLICY IF EXISTS "A.R.T customer identity owner read or verified Owner" ON public.shopnova_customer_identity_submissions;
CREATE POLICY "A.R.T customer identity owner read or verified Owner"
ON public.shopnova_customer_identity_submissions
FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
);

DROP POLICY IF EXISTS "A.R.T support ticket read own or verified Owner" ON public.shopnova_support_tickets;
CREATE POLICY "A.R.T support ticket read own or verified Owner"
ON public.shopnova_support_tickets
FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (
    auth.uid() IS NOT NULL
    AND private.bazarika_is_owner()
    AND private.bazarika_mfa_aal2_when_enrolled()
  )
);

DROP POLICY IF EXISTS customer_identity_owner_read ON storage.objects;
CREATE POLICY customer_identity_owner_read
ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'bazarika-customer-identity'
  AND private.bazarika_is_owner()
  AND private.bazarika_mfa_aal2_when_enrolled()
);
