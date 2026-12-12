-- Append-only audit trail for Supabase Auth session creation and removal.
-- Do not store IP addresses, raw refresh tokens, or user-agent strings in this log.
create or replace function private.audit_auth_session_event()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
 if tg_op='INSERT' then
  insert into private.account_audit_events(user_id,event_type,metadata)
  values(new.user_id,'session_started',jsonb_build_object(
   'session_id',new.id,'aal',new.aal::text,'created_at',new.created_at
  ));
  return new;
 elsif tg_op='DELETE' then
  insert into private.account_audit_events(user_id,event_type,metadata)
  values(old.user_id,'session_ended',jsonb_build_object(
   'session_id',old.id,'aal',old.aal::text,'ended_at',now(),'reason','session_removed'
  ));
  return old;
 end if;
 return null;
end;
$function$;

revoke all on function private.audit_auth_session_event() from public,anon,authenticated;

drop trigger if exists bazarika_auth_session_audit on auth.sessions;
create trigger bazarika_auth_session_audit
after insert or delete on auth.sessions
for each row execute function private.audit_auth_session_event();