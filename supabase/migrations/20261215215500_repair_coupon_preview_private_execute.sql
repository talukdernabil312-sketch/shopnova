-- Allow authenticated coupon previews through the guarded invoker RPC.
-- The private implementation rejects unauthenticated calls and binds p_user_id to auth.uid().
REVOKE ALL ON FUNCTION private.shopnova_calculate_coupon(text, uuid, numeric, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.shopnova_calculate_coupon(text, uuid, numeric, boolean) TO authenticated;
