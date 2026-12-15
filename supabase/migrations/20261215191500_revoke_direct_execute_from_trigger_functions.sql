-- Trigger-only SECURITY DEFINER routines must never be callable as ordinary RPC functions.
-- Trigger execution continues to work after removing direct EXECUTE privileges.
revoke all on function private.bazarika_guard_product_report_moderation() from public, anon, authenticated;
revoke all on function private.bazarika_require_seller_agreement_before_application() from public, anon, authenticated;
revoke all on function private.guard_shopnova_seller_verified_contact() from public, anon, authenticated;
revoke all on function private.require_verified_contact_for_seller_kyc() from public, anon, authenticated;