-- Expand the existing A.R.T staff RBAC into the requested four-tier structure.
-- Owner remains the immutable owner identity enforced by private.bazarika_is_owner().
insert into private.bazarika_staff_role_catalog(role_key,display_name,description,is_active)
values
 ('marketplace_admin','Marketplace Admin','Broad marketplace operations; no owner controls, staff assignment, finance payouts, or identity-document review.',true),
 ('moderator','Moderator','Product and customer-review moderation only.',true),
 ('support_staff','Support Staff','Customer support ticket reading and replies only.',true)
on conflict (role_key) do update
 set display_name=excluded.display_name,
     description=excluded.description,
     is_active=true;

insert into private.bazarika_staff_role_permissions(role_key,permission_key)
values
 ('marketplace_admin','products.read'),
 ('marketplace_admin','products.moderate'),
 ('marketplace_admin','orders.read'),
 ('marketplace_admin','orders.update_status'),
 ('marketplace_admin','sellers.read'),
 ('marketplace_admin','support.read'),
 ('marketplace_admin','support.reply'),
 ('moderator','products.read'),
 ('moderator','products.moderate'),
 ('support_staff','support.read'),
 ('support_staff','support.reply')
on conflict (role_key,permission_key) do nothing;

-- Require a live authenticated session before returning any staff/owner portal role.
create or replace function private.bazarika_my_staff_access()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_role text;
  v_session_id text := nullif(auth.jwt()->>'session_id','');
begin
  if auth.uid() is null or v_session_id is null or not exists (
    select 1 from auth.sessions s
    where s.id::text=v_session_id and s.user_id=(select auth.uid())
  ) then
    raise exception 'Active authenticated session required' using errcode='42501';
  end if;

  if private.bazarika_is_owner() then
    return jsonb_build_object('is_owner',true,'role','owner','permissions','[]'::jsonb);
  end if;

  select a.role_key into v_role
  from private.bazarika_staff_assignments a
  join private.bazarika_staff_role_catalog c
    on c.role_key=a.role_key and c.is_active=true
  where a.user_id=(select auth.uid())
    and a.is_active=true and a.revoked_at is null;

  if v_role is null then
    return jsonb_build_object('is_owner',false,'role',null,'permissions','[]'::jsonb);
  end if;

  return jsonb_build_object(
    'is_owner',false,
    'role',v_role,
    'permissions',coalesce((
      select jsonb_agg(rp.permission_key order by rp.permission_key)
      from private.bazarika_staff_role_permissions rp
      where rp.role_key=v_role
    ),'[]'::jsonb)
  );
end;
$function$;

revoke all on function private.bazarika_my_staff_access() from public,anon;
grant execute on function private.bazarika_my_staff_access() to authenticated;