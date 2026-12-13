-- A.R.T: immutable audit trail for seller approval, rejection and suspension changes.
create table if not exists private.bazarika_seller_status_audit (
  id bigint generated always as identity primary key,
  seller_id uuid not null references auth.users(id) on delete restrict,
  old_status text not null,
  new_status text not null,
  actor_id uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  constraint bazarika_seller_status_audit_old_status_check
    check (old_status in ('pending','approved','rejected','suspended')),
  constraint bazarika_seller_status_audit_new_status_check
    check (new_status in ('pending','approved','rejected','suspended')),
  constraint bazarika_seller_status_audit_transition_check
    check (old_status <> new_status)
);

create index if not exists bazarika_seller_status_audit_seller_changed_idx
  on private.bazarika_seller_status_audit (seller_id, changed_at desc);

alter table private.bazarika_seller_status_audit enable row level security;

create or replace function private.bazarika_audit_seller_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_actor uuid := auth.uid();
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if v_role = 'service_role' then
    null;
  elsif v_actor is null
     or not private.bazarika_is_owner()
     or not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Owner MFA authorization required for seller status changes'
      using errcode = '42501';
  end if;

  insert into private.bazarika_seller_status_audit
    (seller_id, old_status, new_status, actor_id)
  values
    (new.user_id, old.status, new.status, v_actor);

  return new;
end;
$function$;

revoke all on function private.bazarika_audit_seller_status_change() from public, anon, authenticated, service_role;

drop trigger if exists bazarika_audit_seller_status_change on public.shopnova_sellers;
create trigger bazarika_audit_seller_status_change
after update of status on public.shopnova_sellers
for each row
when (old.status is distinct from new.status)
execute function private.bazarika_audit_seller_status_change();

create index if not exists bazarika_seller_status_audit_actor_idx
  on private.bazarika_seller_status_audit (actor_id);
