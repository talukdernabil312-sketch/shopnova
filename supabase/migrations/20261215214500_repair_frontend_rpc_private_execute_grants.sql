-- Repair authenticated execution on private RPC implementations used by public invoker wrappers.
-- Each implementation performs its own auth.uid(), Owner/MFA, or ownership checks.
REVOKE ALL ON FUNCTION private.bazarika_owner_payment_reconciliation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.bazarika_owner_payment_reconciliation() TO authenticated;

REVOKE ALL ON FUNCTION private.bazarika_owner_refund_reconciliation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.bazarika_owner_refund_reconciliation() TO authenticated;

REVOKE ALL ON FUNCTION private.bazarika_owner_verification_dashboard(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.bazarika_owner_verification_dashboard(integer) TO authenticated;

REVOKE ALL ON FUNCTION private.submit_customer_identity(text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.submit_customer_identity(text, text, text, text, text) TO authenticated;
