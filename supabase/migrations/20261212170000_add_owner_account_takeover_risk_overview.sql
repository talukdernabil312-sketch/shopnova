create or replace function private.bazarika_owner_account_takeover_overview(p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
 v_result jsonb;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then
  raise exception 'Owner access required' using errcode='42501';
 end if;

 with recent_sessions as (
  select e.user_id,
   md5(concat_ws('|',coalesce(e.user_agent,''),coalesce(e.platform,''),coalesce(e.language,''),coalesce(e.timezone,''),coalesce(e.screen_class,''))) as device_signature,
   max(e.created_at) as last_seen
  from private.account_device_events e
  where e.created_at >= now() - interval '24 hours'
  group by e.user_id, md5(concat_ws('|',coalesce(e.user_agent,''),coalesce(e.platform,''),coalesce(e.language,''),coalesce(e.timezone,''),coalesce(e.screen_class,'')))
 ), flagged as (
  select rs.user_id,count(*)::integer as distinct_device_profiles,max(rs.last_seen) as latest_seen
  from recent_sessions rs
  group by rs.user_id
  having count(*) >= 3
 ), sensitive as (
  select e.user_id,e.event_type,e.created_at
  from private.account_audit_events e
  where e.created_at >= now() - interval '30 days'
    and e.event_type in ('password_changed','email_changed','phone_verified','phone_unverified','email_verified','email_unverified')
  order by e.created_at desc
  limit greatest(1,least(coalesce(p_limit,50),100))
 )
 select jsonb_build_object(
  'summary',jsonb_build_object(
   'sessions_24h',(select count(*) from private.account_device_events where created_at>=now()-interval '24 hours'),
   'accounts_with_3plus_device_profiles_24h',(select count(*) from flagged),
   'sensitive_account_changes_30d',(select count(*) from private.account_audit_events where created_at>=now()-interval '30 days' and event_type in ('password_changed','email_changed','phone_verified','phone_unverified','email_verified','email_unverified'))
  ),
  'device_review_leads',coalesce((
   select jsonb_agg(jsonb_build_object('user_id',f.user_id,'full_name',p.full_name,'distinct_device_profiles',f.distinct_device_profiles,'latest_seen',f.latest_seen) order by f.latest_seen desc)
   from (select * from flagged order by latest_seen desc limit greatest(1,least(coalesce(p_limit,50),100))) f
   left join public.profiles p on p.id=f.user_id
  ),'[]'::jsonb),
  'sensitive_changes',coalesce((
   select jsonb_agg(jsonb_build_object('user_id',s.user_id,'full_name',p.full_name,'event_type',s.event_type,'created_at',s.created_at) order by s.created_at desc)
   from sensitive s left join public.profiles p on p.id=s.user_id
  ),'[]'::jsonb)
 ) into v_result;
 return v_result;
end;
$function$;
revoke all on function private.bazarika_owner_account_takeover_overview(integer) from public, anon;
grant execute on function private.bazarika_owner_account_takeover_overview(integer) to authenticated;
create or replace function public.bazarika_owner_account_takeover_overview(p_limit integer default 50)
returns jsonb language sql stable security invoker set search_path = ''
as $function$ select private.bazarika_owner_account_takeover_overview(p_limit); $function$;
revoke all on function public.bazarika_owner_account_takeover_overview(integer) from public, anon;
grant execute on function public.bazarika_owner_account_takeover_overview(integer) to authenticated;
