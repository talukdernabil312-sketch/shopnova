-- Cover the two remaining foreign keys on critical action requests.
-- These indexes keep auth.users FK checks efficient when a referenced user is deleted/updated.
create index if not exists bazarika_critical_requests_reviewed_by_idx
  on private.bazarika_critical_action_requests (reviewed_by)
  where reviewed_by is not null;

create index if not exists bazarika_critical_requests_target_user_idx
  on private.bazarika_critical_action_requests (target_user_id)
  where target_user_id is not null;
