-- Remove obsolete checkout RPC overloads from the authenticated API surface.
-- The frontend calls only the four-argument function with an explicit payment method.
-- The retained function performs email verification, address ownership, seller/KYC,
-- inventory, coupon, and payment-method validation in one transaction.

REVOKE EXECUTE ON FUNCTION public.shopnova_place_order(uuid, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.shopnova_place_order(uuid, text, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION private.shopnova_place_order(uuid, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION private.shopnova_place_order(uuid, text, text) FROM authenticated;

GRANT EXECUTE ON FUNCTION public.shopnova_place_order(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.shopnova_place_order(uuid, text, text, text) TO authenticated;
