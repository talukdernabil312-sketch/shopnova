-- Require fresh MFA (AAL2 when enrolled) before Owner access to sensitive
-- customer identity risk data and fraud investigation records.
-- Owner authorization remains mandatory; this adds a second factor gate.
create or replace function private.bazarika_owner_customer_identity_risk_overview(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
declare v_result jsonb;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Additional MFA verification required' using errcode='42501'; end if;
 select jsonb_build_object(
  'summary',jsonb_build_object('total',count(*),'pending',count(*) filter(where s.status='pending'),'under_review',count(*) filter(where s.status='under_review'),'verified',count(*) filter(where s.status='verified'),'rejected',count(*) filter(where s.status='rejected'),
   'repeat_submitters',(select count(*) from (select user_id from public.shopnova_customer_identity_submissions group by user_id having count(*)>1) q),
   'review_events',(select count(*) from private.shopnova_customer_identity_audit)),
  'repeat_submitters',coalesce((select jsonb_agg(to_jsonb(x) order by x.submission_count desc,x.latest_submission desc) from (
   select s.user_id,coalesce(p.full_name,'Name not supplied') full_name,count(*) submission_count,count(*) filter(where s.status='rejected') rejected_count,max(s.submitted_at) latest_submission,(array_agg(s.status order by s.submitted_at desc))[1] latest_status
   from public.shopnova_customer_identity_submissions s left join public.profiles p on p.id=s.user_id group by s.user_id having count(*)>1 order by count(*) desc,max(s.submitted_at) desc limit greatest(1,least(coalesce(p_limit,50),100))) x),'[]'::jsonb),
  'recent_submissions',coalesce((select jsonb_agg(to_jsonb(x) order by x.submitted_at desc) from (
   select s.id,s.user_id,coalesce(p.full_name,'Name not supplied') full_name,s.document_type,s.document_last4,s.status,s.submitted_at,s.reviewed_at
   from public.shopnova_customer_identity_submissions s left join public.profiles p on p.id=s.user_id order by s.submitted_at desc limit greatest(1,least(coalesce(p_limit,50),100))) x),'[]'::jsonb)
 ) into v_result from public.shopnova_customer_identity_submissions s;
 return coalesce(v_result,jsonb_build_object('summary',jsonb_build_object('total',0,'pending',0,'under_review',0,'verified',0,'rejected',0,'repeat_submitters',0,'review_events',0),'repeat_submitters','[]'::jsonb,'recent_submissions','[]'::jsonb));
end;
$function$;

create or replace function private.bazarika_owner_identity_review_queue(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Additional MFA verification required' using errcode='42501'; end if;
 return coalesce((with duplicate_fingerprints as (
  select f.nid_fingerprint,(count(distinct f.user_id)-1) matched_accounts from private.bazarika_identity_fingerprints f
  join public.shopnova_seller_kyc current_kyc on current_kyc.user_id=f.user_id and current_kyc.submission_version=f.submission_version
  group by f.nid_fingerprint having count(distinct f.user_id)>1),
 candidates as (
  select k.user_id,k.legal_name,k.business_type,k.status kyc_status,k.submitted_at,s.status seller_status,(p.id is not null) has_buyer_profile,u.created_at account_created_at,d.matched_accounts
  from private.bazarika_identity_fingerprints f join duplicate_fingerprints d on d.nid_fingerprint=f.nid_fingerprint
  join public.shopnova_seller_kyc k on k.user_id=f.user_id and k.submission_version=f.submission_version
  left join public.shopnova_sellers s on s.user_id=k.user_id left join public.profiles p on p.id=k.user_id left join auth.users u on u.id=k.user_id)
 select jsonb_agg(to_jsonb(x)||jsonb_build_object('signal','same_nid_fingerprint','confidence','manual_review') order by x.submitted_at desc nulls last)
 from (select * from candidates order by submitted_at desc nulls last limit greatest(1,least(coalesce(p_limit,50),100))) x),'[]'::jsonb);
end;
$function$;

create or replace function private.bazarika_owner_fraud_case_audit(p_case_id uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Additional MFA verification required' using errcode='42501'; end if;
 if not exists(select 1 from private.bazarika_fraud_investigation_cases where id=p_case_id) then raise exception 'Investigation case not found' using errcode='P0002'; end if;
 return coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from private.bazarika_fraud_investigation_audit a where a.case_id=p_case_id),'[]'::jsonb);
end;
$function$;

create or replace function private.bazarika_owner_list_fraud_cases(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Additional MFA verification required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from (
  select c.id,c.target_user_id,c.signal_key,c.status,c.decision,c.reason,c.evidence,c.created_by,c.updated_by,c.created_at,c.updated_at,u.email target_email,k.legal_name,k.status kyc_status
  from private.bazarika_fraud_investigation_cases c left join auth.users u on u.id=c.target_user_id
  left join public.shopnova_seller_kyc k on k.user_id=c.target_user_id order by c.updated_at desc limit greatest(1,least(coalesce(p_limit,100),200))) x),'[]'::jsonb);
end;
$function$;
