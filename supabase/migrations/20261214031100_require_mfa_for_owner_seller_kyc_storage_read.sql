-- Require Owner MFA/AAL2 before reading private seller KYC documents.
-- Sellers retain access only to files in their own user folder.
drop policy if exists "seller kyc read own or verified owner" on storage.objects;

create policy "seller kyc read own or verified owner"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'bazarika-seller-kyc'
  and (
    (
      (select private.bazarika_is_owner())
      and (select private.bazarika_mfa_aal2_when_enrolled())
    )
    or (storage.foldername(name))[1] = (select auth.uid())::text
  )
);
