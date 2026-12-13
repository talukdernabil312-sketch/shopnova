-- Include profile changes in the customer's security history and Owner auth monitor.
-- The profile audit trigger stores changed field names and phone last-four only.
create or replace function private.bazarika_my_login_history_v2()
returns table(event_type text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $function$
  select e.event_type,e.created_at
  from private.account_audit_events e
  where e.user_id=auth.uid()
    and e.event_type in (
      'sign_in','account_created','email_verified','email_unverified',
      'email_changed','phone_verified','phone_unverified','password_changed',
      'profile_changed'
    )
  order by e.created_at desc
  limit 30
$function$;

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
set search_path = ''
as $function$
begin
 if auth.uid() is null or not private.bazarika_is_owner() then
  raise exception 'Owner access required' using errcode='42501';
 end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then
  raise exception 'Verified MFA and AAL2 session required' using errcode='42501';
 end if;
 return query
 select x.user_id,x.account_email,x.event_type,x.event_at,x.device_class,x.platform,x.screen_class,x.user_agent
 from (
  select a.user_id,u.email::text as account_email,a.event_type,a.created_at as event_at,
         null::text as device_class,null::text as platform,null::text as screen_class,null::text as user_agent
  from private.account_audit_events a
  join auth.users u on u.id=a.user_id
  where a.event_type in (
   'sign_in','account_created','email_verified','email_unverified','email_changed',
   'phone_verified','phone_unverified','password_changed','profile_changed'
  )
  union all
  select e.user_id,u.email::text,'new_device_session'::text,e.created_at,e.screen_class,e.platform,e.screen_class,left(e.user_agent,220)
  from private.account_device_events e
  join auth.users u on u.id=e.user_id
  where e.event_type='session_started'
 ) x
 order by x.event_at desc
 limit 50;
end;
$function$;
