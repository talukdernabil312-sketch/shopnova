-- Enforce the payout methods and account input contract at the database boundary.
-- The browser form is not a security boundary; authenticated clients can call
-- the Supabase Data API directly, so these values must be validated in Postgres.

ALTER TABLE public.shopnova_payout_requests
  ADD CONSTRAINT shopnova_payout_method_allowed_check
  CHECK (payout_method IN ('bKash', 'Nagad', 'Bank transfer'));

ALTER TABLE public.shopnova_payout_requests
  ADD CONSTRAINT shopnova_payout_account_format_check
  CHECK (
    length(btrim(payout_account)) BETWEEN 4 AND 100
    AND payout_account = btrim(payout_account)
    AND payout_account !~ '[[:cntrl:]]'
  );
