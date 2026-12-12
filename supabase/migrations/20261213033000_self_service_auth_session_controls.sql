-- Self-service authentication session inventory and revocation.
-- Users can inspect and revoke only their own sessions; current session is protected
-- from accidental revocation. Session deletion is recorded by the auth.sessions trigger.
create or replace function private.bazarika_my_auth_sessions()
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
declare v_session_id uuid := nullif(auth.jwt()->>'session_id','')::uuid;
begin
 if auth.uid() is null or v_session_id is null then raise exception 'Authenticated session required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
  'session_id',s.id,'created_at',s.created_at,'last_refreshed_at',s.refreshed_at,
  'assurance_level',s.aal::text,'is_current',s.id=v_session_id
 ) order by (s.id=v_session_id) desc,s.updated_at desc)
 from auth.sessions s where s.user_id=auth.uid()),'[]'::jsonb);
end;
$function$;

create or replace function private.bazarika_revoke_my_other_sessions()
returns integer language plpgsql security definer set search_path to ''
as $function$
declare v_session_id uuid := nullif(auth.jwt()->>'session_id','')::uuid; v_count integer;
begin
 if auth.uid() is null or v_session_id is null then raise exception 'Authenticated session required' using errcode='42501'; end if;
 if not exists(select 1 from auth.sessions s where s.id=v_session_id and s.user_id=auth.uid()) then raise exception 'Current session is no longer active' using errcode='42501'; end if;
 delete from auth.sessions s where s.user_id=auth.uid() and s.id<>v_session_id;
 get diagnostics v_count = row_count;
 return v_count;
end;
$function$;

create or replace function private.bazarika_revoke_my_session(p_session_id uuid)
returns boolean language plpgsql security definer set search_path to ''
as $function$
declare v_session_id uuid := nullif(auth.jwt()->>'session_id','')::uuid; v_count integer;
begin
 if auth.uid() is null or v_session_id is null then raise exception 'Authenticated session required' using errcode='42501'; end if;
 if p_session_id is null or p_session_id=v_session_id then raise exception 'Cannot revoke the current session from this action' using errcode='22023'; end if;
 delete from auth.sessions s where s.id=p_session_id and s.user_id=auth.uid();
 get diagnostics v_count = row_count;
 return v_count=1;
end;
$function$;

revoke all on function private.bazarika_my_auth_sessions() from public,anon,authenticated;
revoke all on function private.bazarika_revoke_my_other_sessions() from public,anon,authenticated;
revoke all on function private.bazarika_revoke_my_session(uuid) from public,anon,authenticated;
grant execute on function private.bazarika_my_auth_sessions() to authenticated;
grant execute on function private.bazarika_revoke_my_other_sessions() to authenticated;
grant execute on function private.bazarika_revoke_my_session(uuid) to authenticated;

create or replace function public.bazarika_my_auth_sessions()
returns jsonb language sql stable security invoker set search_path to ''
as $function$ select private.bazarika_my_auth_sessions(); $function$;
create or replace function public.bazarika_revoke_my_other_sessions()
returns integer language sql security invoker set search_path to ''
as $function$ select private.bazarika_revoke_my_other_sessions(); $function$;
create or replace function public.bazarika_revoke_my_session(p_session_id uuid)
returns boolean language sql security invoker set search_path to ''
as $function$ select private.bazarika_revoke_my_session(p_session_id); $function$;

revoke all on function public.bazarika_my_auth_sessions() from public,anon,authenticated;
revoke all on function public.bazarika_revoke_my_other_sessions() from public,anon,authenticated;
revoke all on function public.bazarika_revoke_my_session(uuid) from public,anon,authenticated;
grant execute on function public.bazarika_my_auth_sessions() to authenticated;
grant execute on function public.bazarika_revoke_my_other_sessions() to authenticated;
grant execute on function public.bazarika_revoke_my_session(uuid) to authenticated;
