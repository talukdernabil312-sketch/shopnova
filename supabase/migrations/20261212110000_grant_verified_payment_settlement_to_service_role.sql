-- Allow trusted payment Edge Functions to settle gateway-verified payments only.
-- The function remains inaccessible to browser-facing roles.
REVOKE ALL ON FUNCTION private.bazarika_settle_verified_payment(uuid, text, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.bazarika_settle_verified_payment(uuid, text, jsonb)
  TO service_role;
