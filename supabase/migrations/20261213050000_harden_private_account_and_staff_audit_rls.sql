
-- Defense-in-depth for sensitive account, device, identity and staff audit records.
-- These tables remain inaccessible to client roles; privileged server-side functions
-- execute as the database owner and retain their intended access.
alter table private.account_audit_events enable row level security;
alter table private.account_audit_events force row level security;
alter table private.account_device_events enable row level security;
alter table private.account_device_events force row level security;

alter table private.bazarika_fraud_investigation_audit force row level security;
alter table private.bazarika_fraud_investigation_cases force row level security;
alter table private.bazarika_identity_fingerprints force row level security;
alter table private.bazarika_order_lifecycle_audit force row level security;
alter table private.bazarika_staff_access_audit force row level security;
alter table private.bazarika_staff_action_audit force row level security;
alter table private.shopnova_customer_identity_audit force row level security;

revoke all privileges on table
  private.account_audit_events,
  private.account_device_events,
  private.bazarika_fraud_investigation_audit,
  private.bazarika_fraud_investigation_cases,
  private.bazarika_identity_fingerprints,
  private.bazarika_order_lifecycle_audit,
  private.bazarika_staff_access_audit,
  private.bazarika_staff_action_audit,
  private.shopnova_customer_identity_audit
from public, anon, authenticated;
