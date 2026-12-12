-- Remove an obsolete permissive policy that bypassed the intended product ownership rules.
-- The dedicated product SELECT/INSERT/UPDATE/DELETE policies remain authoritative.
DROP POLICY IF EXISTS bazarika_legacy_admin_owner_gate ON public.products;
