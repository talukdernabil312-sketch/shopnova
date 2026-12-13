-- Require a verified authenticator and AAL2 for privileged Owner operations.
-- The MFA helper is intentionally not added to bazarika_is_owner(), which also
-- protects ordinary Owner-scoped reads and RLS. Sensitive RPCs enforce it locally.

DO $migration$
DECLARE
  r record;
  v_def text;
  v_new text;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND p.proname IN (
        'bazarika_admin_security_summary_v2',
        'bazarika_owner_recent_auth_events_v2',
        'bazarika_owner_sync_identity_cases',
        'bazarika_review_seller_kyc',
        'review_customer_identity',
        'shopnova_admin_resolve_delivery_dispute',
        'shopnova_admin_review_delivery_proof',
        'shopnova_guard_product_review_update',
        'shopnova_guard_support_ticket_update'
      )
  LOOP
    v_def := pg_get_functiondef(r.oid);
    v_new := regexp_replace(
      v_def,
      '(?is)if exists\s*\(\s*select 1 from auth\.mfa_factors f\s*where f\.user_id\s*=\s*auth\.uid\(\)\s*and f\.status\s*=\s*''verified''\s*\)\s*and coalesce\(auth\.jwt\(\)->>''aal'',[[:space:]]*''aal1''\)\s*<>\s*''aal2'' then\s*raise exception ''Additional MFA verification required'' using errcode[[:space:]]*=[[:space:]]*''42501'';\s*end if;',
      'if not private.bazarika_mfa_aal2_when_enrolled() then raise exception ''Verified MFA and AAL2 session required'' using errcode=''42501''; end if;'
    );
    IF v_new <> v_def THEN
      EXECUTE v_new;
    END IF;
  END LOOP;
END
$migration$;

-- Sensitive Owner dashboards and audit queues also require MFA, not just writes.
DO $migration$
DECLARE
  r record;
  v_def text;
  v_new text;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
      AND p.proname IN (
        'bazarika_owner_account_takeover_overview',
        'bazarika_owner_customer_review_trust_queue',
        'bazarika_owner_financial_reconciliation',
        'bazarika_owner_find_staff_account',
        'bazarika_owner_inventory_movement_audit',
        'bazarika_owner_list_staff',
        'bazarika_owner_order_risk_queue',
        'bazarika_owner_seller_performance',
        'bazarika_owner_staff_action_audit',
        'bazarika_owner_suspicious_product_queue'
      )
  LOOP
    v_def := pg_get_functiondef(r.oid);
    IF position('bazarika_mfa_aal2_when_enrolled()' IN v_def) = 0 THEN
      v_new := regexp_replace(
        v_def,
        '(?i)begin',
        E'BEGIN\n  IF NOT private.bazarika_mfa_aal2_when_enrolled() THEN\n    RAISE EXCEPTION ''Verified MFA and AAL2 session required'' USING errcode=''42501'';\n  END IF;\n',
        1
      );
      IF v_new = v_def THEN
        RAISE EXCEPTION 'Could not add strict MFA guard to %', r.proname;
      END IF;
      EXECUTE v_new;
    END IF;
  END LOOP;
END
$migration$;
