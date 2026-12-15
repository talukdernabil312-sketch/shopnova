-- Prevent the same verified NID fingerprint from being used by multiple seller accounts.
-- The fingerprint is a keyed digest; raw NID values are never stored in this table.
create unique index if not exists bazarika_identity_fingerprints_unique_nid
  on private.bazarika_identity_fingerprints (nid_fingerprint);
