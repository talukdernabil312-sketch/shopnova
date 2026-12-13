create or replace function private.bazarika_my_auth_sessions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_session_id uuid := nullif(auth.jwt()->>'session_id','')::uuid;
begin
  if auth.uid() is null or v_session_id is null then
    raise exception 'Authenticated session required' using errcode='42501';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'session_id',s.id,
        'created_at',s.created_at,
        'last_refreshed_at',s.refreshed_at,
        'assurance_level',s.aal::text,
        'is_current',s.id=v_session_id,
        'device_screen_class',d.screen_class,
        'device_platform',d.platform,
        'device_language',d.language,
        'device_timezone',d.timezone,
        'device_last_seen',d.created_at
      )
      order by (s.id=v_session_id) desc,s.updated_at desc
    )
    from auth.sessions s
    left join lateral (
      select e.screen_class,e.platform,e.language,e.timezone,e.created_at
      from private.account_device_events e
      where e.user_id=auth.uid()
        and e.auth_session_id=s.id
      order by e.created_at desc
      limit 1
    ) d on true
    where s.user_id=auth.uid()
  ),'[]'::jsonb);
end;
$function$;

revoke all on function private.bazarika_my_auth_sessions() from public,anon;
grant execute on function private.bazarika_my_auth_sessions() to authenticated;