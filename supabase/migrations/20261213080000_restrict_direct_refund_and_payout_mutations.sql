-- Restrict direct client mutations of refund records and unused payout deletion.
-- Customer return requests are created through INSERT; all state transitions use
-- the owner/MFA-checked shopnova_admin_review_return_request RPC.
-- Payout updates remain available to the owner workflow and are guarded by
-- RLS plus the payout transition trigger.

REVOKE UPDATE, DELETE ON TABLE public.shopnova_return_requests FROM authenticated;
REVOKE DELETE ON TABLE public.shopnova_payout_requests FROM authenticated;
