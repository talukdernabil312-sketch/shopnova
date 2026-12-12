-- Owner-only, MFA-gated auth and new-device event stream for the admin security monitor.
create or replace function private.bazarika_owner_recent_auth_events_v2()
returns table(user_id uuid,account_email text,event_type text,event_at timestamptz,device_class text,platform text,screen_class text,user_agent text)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified')
    and coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then raise exception 'Additional MFA verification required' using errcode='42501'; end if;
 return query
 select x.user_id,x.account_email,x.event_type,x.event_at,x.device_class,x.platform,x.screen_class,x.user_agent
 from (
  select a.user_id,u.email::text as account_email,a.event_type,a.created_at as event_at,
         null::text as device_class,null::text as platform,null::text as screen_class,null::text as user_agent
  from private.account_audit_events a join auth.users u on u.id=a.user_id
  where a.event_type in ('sign_in','account_created','email_verified','email_unverified','email_changed','phone_verified','phone_unverified','password_changed')
  union all
  select e.user_id,u.email::text,'new_device_session'::text,e.created_at,e.screen_class,e.platform,e.screen_class,left(e.user_agent,220)
  from private.account_device_events e join auth.users u on u.id=e.user_id where e.event_type='session_started'
 ) x
 order by x.event_at desc limit 50;
end;
$function$;
