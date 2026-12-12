create or replace function private.bazarika_owner_recent_auth_events_v2()
returns table(
 user_id uuid,
 account_email text,
 event_type text,
 event_at timestamptz,
 device_class text,
 platform text,
 screen_class text,
 user_agent text
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
 if auth.uid() is null or not private.bazarika_is_owner() then
  raise exception 'Owner access required' using errcode='42501';
 end if;
 if exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified')
    and coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then
  raise exception 'Additional MFA verification required' using errcode='42501';
 end if;

 return query
 select a.user_id,u.email::text,a.event_type,a.created_at,
        coalesce(d.screen_class,a.metadata->>'device_class'),
        d.platform,d.screen_class,left(d.user_agent,220)
 from private.account_audit_events a
 join auth.users u on u.id=a.user_id
 left join lateral (
   select e.platform,e.screen_class,e.user_agent
   from private.account_device_events e
   where e.user_id=a.user_id
     and e.auth_session_id=case
       when coalesce(a.metadata->>'auth_session_id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       then (a.metadata->>'auth_session_id')::uuid
       else null end
   order by e.created_at desc
   limit 1
 ) d on true
 where a.event_type in ('sign_in','account_created','email_verified','email_unverified','email_changed','phone_verified','phone_unverified','password_changed')
 order by a.created_at desc
 limit 50;
end;
$function$;

revoke all on function private.bazarika_owner_recent_auth_events_v2() from public,anon,authenticated;
grant execute on function private.bazarika_owner_recent_auth_events_v2() to authenticated;

create or replace function public.bazarika_owner_recent_auth_events()
returns table(
 user_id uuid,
 account_email text,
 event_type text,
 event_at timestamptz,
 device_class text,
 platform text,
 screen_class text,
 user_agent text
)
language sql
stable
set search_path to ''
as $function$ select * from private.bazarika_owner_recent_auth_events_v2() $function$;

revoke all on function public.bazarika_owner_recent_auth_events() from public,anon;
grant execute on function public.bazarika_owner_recent_auth_events() to authenticated;
