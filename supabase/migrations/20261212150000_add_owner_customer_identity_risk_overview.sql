create or replace function private.bazarika_owner_customer_identity_risk_overview(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_result jsonb;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 select jsonb_build_object(
  'summary',jsonb_build_object(
   'total',count(*),'pending',count(*) filter(where s.status='pending'),
   'under_review',count(*) filter(where s.status='under_review'),
   'verified',count(*) filter(where s.status='verified'),'rejected',count(*) filter(where s.status='rejected'),
   'repeat_submitters',(select count(*) from (select user_id from public.shopnova_customer_identity_submissions group by user_id having count(*)>1) q),
   'review_events',(select count(*) from private.shopnova_customer_identity_audit)
  ),
  'repeat_submitters',coalesce((select jsonb_agg(to_jsonb(x) order by x.submission_count desc,x.latest_submission desc)
   from (select s.user_id,coalesce(p.full_name,'Name not supplied') full_name,count(*) submission_count,
    count(*) filter(where s.status='rejected') rejected_count,max(s.submitted_at) latest_submission,
    (array_agg(s.status order by s.submitted_at desc))[1] latest_status
    from public.shopnova_customer_identity_submissions s left join public.profiles p on p.id=s.user_id
    group by s.user_id having count(*)>1 order by count(*) desc,max(s.submitted_at) desc
    limit greatest(1,least(coalesce(p_limit,50),100))) x),'[]'::jsonb),
  'recent_submissions',coalesce((select jsonb_agg(to_jsonb(x) order by x.submitted_at desc)
   from (select s.id,s.user_id,coalesce(p.full_name,'Name not supplied') full_name,s.document_type,
    s.document_last4,s.status,s.submitted_at,s.reviewed_at
    from public.shopnova_customer_identity_submissions s left join public.profiles p on p.id=s.user_id
    order by s.submitted_at desc limit greatest(1,least(coalesce(p_limit,50),100))) x),'[]'::jsonb)
 ) into v_result from public.shopnova_customer_identity_submissions s;
 return coalesce(v_result,jsonb_build_object('summary',jsonb_build_object('total',0,'pending',0,'under_review',0,'verified',0,'rejected',0,'repeat_submitters',0,'review_events',0),'repeat_submitters','[]'::jsonb,'recent_submissions','[]'::jsonb));
end $$;
revoke all on function private.bazarika_owner_customer_identity_risk_overview(integer) from public,anon,authenticated;
grant execute on function private.bazarika_owner_customer_identity_risk_overview(integer) to authenticated;
create or replace function public.bazarika_owner_customer_identity_risk_overview(p_limit integer default 50)
returns jsonb language sql security definer set search_path=''
as $$ select private.bazarika_owner_customer_identity_risk_overview(p_limit); $$;
revoke all on function public.bazarika_owner_customer_identity_risk_overview(integer) from public,anon;
grant execute on function public.bazarika_owner_customer_identity_risk_overview(integer) to authenticated;