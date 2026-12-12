-- Restrict legacy Storage admin claims to the verified marketplace owner.
-- This is a restrictive policy, so existing customer/seller Storage policies remain
-- the source of ordinary access and public product-image reads remain unchanged.
drop policy if exists bazarika_storage_legacy_admin_owner_gate on storage.objects;

create policy bazarika_storage_legacy_admin_owner_gate
on storage.objects
as restrictive
for all
to authenticated
using (
  (select private.bazarika_is_owner())
  or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') <> 'admin'
)
with check (
  (select private.bazarika_is_owner())
  or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), '') <> 'admin'
);
