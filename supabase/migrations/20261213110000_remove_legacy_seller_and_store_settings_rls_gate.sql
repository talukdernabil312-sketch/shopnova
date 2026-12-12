-- Remove obsolete permissive policies that granted broad access to
-- authenticated non-admin users on seller records and store settings.
-- Dedicated least-privilege policies remain in place.
DROP POLICY IF EXISTS bazarika_legacy_admin_owner_gate ON public.shopnova_sellers;
DROP POLICY IF EXISTS bazarika_legacy_admin_owner_gate ON public.store_settings;
