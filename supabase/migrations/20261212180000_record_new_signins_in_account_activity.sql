-- Keep first-seen sign-ins visible in each user's account activity timeline.
-- Device/session identifiers are Auth-session scoped; no IP address or raw OTP data is stored.
create or replace function private.bazarika_record_device_session_v2(
 p_session_key text,
 p_user_agent text,
 p_platform text,
 p_language text,
 p_timezone text,
 p_screen_class text
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
 v_session_id uuid := nullif(auth.jwt()->>'session_id','')::uuid;
 v_device_label text;
begin
 if auth.uid() is null or v_session_id is null then
  raise exception 'A valid authenticated session is required' using errcode='42501';
 end if;
 if p_session_key is null or length(p_session_key)<16 or length(p_session_key)>80 then
  raise exception 'Invalid browser session key' using errcode='22023';
 end if;
 if not exists(select 1 from auth.sessions s where s.id=v_session_id and s.user_id=auth.uid()) then
  raise exception 'Authentication session is no longer active' using errcode='42501';
 end if;

 perform pg_advisory_xact_lock(hashtextextended(v_session_id::text,0));

 if not exists(
  select 1 from private.account_device_events e
  where e.user_id=auth.uid() and e.auth_session_id=v_session_id
 ) then
  v_device_label := case
   when p_screen_class in ('mobile','tablet','desktop') then p_screen_class
   else 'unknown device'
  end;

  insert into private.account_device_events(
   user_id,session_key,auth_session_id,event_type,user_agent,platform,language,timezone,screen_class
  ) values(
   auth.uid(),p_session_key,v_session_id,'session_started',
   left(coalesce(p_user_agent,''),500),
   left(coalesce(p_platform,''),100),
   left(coalesce(p_language,''),35),
   left(coalesce(p_timezone,''),80),
   left(coalesce(p_screen_class,''),30)
  );

  insert into private.account_audit_events(user_id,event_type,metadata)
  values(auth.uid(),'sign_in',jsonb_build_object('device_class',v_device_label,'auth_session_id',v_session_id));

  perform private.shopnova_create_notification(
   auth.uid(),
   'New sign-in detected',
   'A new sign-in session was detected on a '||v_device_label||'. If this was not you, log out other devices and change your password immediately.',
   'system',
   v_session_id
  );
 end if;
end;
$function$;

revoke all on function private.bazarika_record_device_session_v2(text,text,text,text,text,text) from public, anon, authenticated;
