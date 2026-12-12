-- Remove a permissive legacy Storage policy whose predicate allowed every
-- authenticated non-admin to satisfy ALL operations across every bucket.
-- Bucket-specific policies now define access for product, KYC, identity and proof files.
drop policy if exists "bazarika_storage_legacy_admin_owner_gate" on storage.objects;
