create table if not exists private.bazarika_critical_action_requests (
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null references auth.users(id) on delete restrict,
 action_key text not null check (action_key in ('refund_review','payout_release','seller_kyc_review','customer_identity_review','account_restriction','platform_setting_change','account_deletion_review')),
 target_user_id uuid null references auth.users(id) on delete set null,
 target_record_id uuid null,
 reason text not null check (length(trim(reason)) between 10 and 1000),
 status text not null default 'pending' check (status in ('pending','accepted','declined','withdrawn')),
 reviewed_by uuid null references auth.users(id) on delete set null,
 reviewed_at timestamptz null,
 reviewer_note text null check (reviewer_note is null or length(reviewer_note)<=1000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint critical_request_review_state check (
  (status='pending' and reviewed_by is null and reviewed_at is null)
  or (status='withdrawn' and reviewed_by is null and reviewed_at is null)
  or (status in ('accepted','declined') and reviewed_by is not null and reviewed_at is not null)
 )
);
create index if not exists bazarika_critical_requests_owner_queue_idx on private.bazarika_critical_action_requests(status,created_at desc);
create index if not exists bazarika_critical_requests_requester_idx on private.bazarika_critical_action_requests(created_by,created_at desc);
alter table private.bazarika_critical_action_requests enable row level security;
revoke all on private.bazarika_critical_action_requests from public,anon,authenticated;

create or replace function private.bazarika_staff_submit_critical_request(p_action_key text,p_target_user_id uuid,p_target_record_id uuid,p_reason text)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare v_id uuid;
begin
 if auth.uid() is null or nullif(auth.jwt()->>'session_id','') is null or not exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid()) then
  raise exception 'Active authenticated session required' using errcode='42501';
 end if;
 if not exists(select 1 from private.bazarika_staff_assignments a join private.bazarika_staff_role_catalog c on c.role_key=a.role_key and c.is_active where a.user_id=auth.uid() and a.is_active and a.revoked_at is null) then
  raise exception 'Active staff role required' using errcode='42501';
 end if;
 if p_action_key is null or p_action_key not in ('refund_review','payout_release','seller_kyc_review','customer_identity_review','account_restriction','platform_setting_change','account_deletion_review') then
  raise exception 'Unsupported critical action category' using errcode='22023';
 end if;
 if p_reason is null or length(trim(p_reason))<10 or length(p_reason)>1000 then
  raise exception 'Provide a reason between 10 and 1000 characters' using errcode='22023';
 end if;
 insert into private.bazarika_critical_action_requests(created_by,action_key,target_user_id,target_record_id,reason)
 values(auth.uid(),p_action_key,p_target_user_id,p_target_record_id,trim(p_reason)) returning id into v_id;
 return v_id;
end;
$function$;

create or replace function private.bazarika_my_critical_requests()
returns table(id uuid,action_key text,target_user_id uuid,target_record_id uuid,reason text,status text,reviewer_note text,created_at timestamptz,reviewed_at timestamptz)
language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null or nullif(auth.jwt()->>'session_id','') is null or not exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid()) then
  raise exception 'Active authenticated session required' using errcode='42501';
 end if;
 return query select r.id,r.action_key,r.target_user_id,r.target_record_id,r.reason,r.status,r.reviewer_note,r.created_at,r.reviewed_at from private.bazarika_critical_action_requests r where r.created_by=auth.uid() order by r.created_at desc limit 30;
end;
$function$;

create or replace function private.bazarika_owner_critical_requests()
returns table(id uuid,requester_email text,action_key text,target_user_id uuid,target_email text,target_record_id uuid,reason text,status text,reviewer_note text,created_at timestamptz,reviewed_at timestamptz)
language plpgsql stable security definer set search_path to ''
as $function$
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified') and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then raise exception 'Additional MFA verification required' using errcode='42501'; end if;
 return query select r.id,cu.email::text,r.action_key,r.target_user_id,tu.email::text,r.target_record_id,r.reason,r.status,r.reviewer_note,r.created_at,r.reviewed_at from private.bazarika_critical_action_requests r join auth.users cu on cu.id=r.created_by left join auth.users tu on tu.id=r.target_user_id order by (r.status='pending') desc,r.created_at desc limit 50;
end;
$function$;

create or replace function private.bazarika_owner_review_critical_request(p_request_id uuid,p_decision text,p_note text default null)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_status text;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified') and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then raise exception 'Additional MFA verification required' using errcode='42501'; end if;
 if p_decision is null or p_decision not in ('accepted','declined') then raise exception 'Decision must be accepted or declined' using errcode='22023'; end if;
 if p_note is not null and length(p_note)>1000 then raise exception 'Review note is too long' using errcode='22023'; end if;
 update private.bazarika_critical_action_requests set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),reviewer_note=nullif(trim(p_note),''),updated_at=now() where id=p_request_id and status='pending' returning status into v_status;
 if v_status is null then raise exception 'Pending request not found or already reviewed' using errcode='P0002'; end if;
 return jsonb_build_object('success',true,'status',v_status,'execution_required',true);
end;
$function$;

revoke all on function private.bazarika_staff_submit_critical_request(text,uuid,uuid,text) from public,anon,authenticated;
revoke all on function private.bazarika_my_critical_requests() from public,anon,authenticated;
revoke all on function private.bazarika_owner_critical_requests() from public,anon,authenticated;
revoke all on function private.bazarika_owner_review_critical_request(uuid,text,text) from public,anon,authenticated;
grant execute on function private.bazarika_staff_submit_critical_request(text,uuid,uuid,text) to authenticated;
grant execute on function private.bazarika_my_critical_requests() to authenticated;
grant execute on function private.bazarika_owner_critical_requests() to authenticated;
grant execute on function private.bazarika_owner_review_critical_request(uuid,text,text) to authenticated;

create or replace function public.bazarika_staff_submit_critical_request(p_action_key text,p_target_user_id uuid,p_target_record_id uuid,p_reason text)
returns uuid language sql set search_path to '' as $function$ select private.bazarika_staff_submit_critical_request(p_action_key,p_target_user_id,p_target_record_id,p_reason) $function$;
create or replace function public.bazarika_my_critical_requests()
returns table(id uuid,action_key text,target_user_id uuid,target_record_id uuid,reason text,status text,reviewer_note text,created_at timestamptz,reviewed_at timestamptz)
language sql stable set search_path to '' as $function$ select * from private.bazarika_my_critical_requests() $function$;
create or replace function public.bazarika_owner_critical_requests()
returns table(id uuid,requester_email text,action_key text,target_user_id uuid,target_email text,target_record_id uuid,reason text,status text,reviewer_note text,created_at timestamptz,reviewed_at timestamptz)
language sql stable set search_path to '' as $function$ select * from private.bazarika_owner_critical_requests() $function$;
create or replace function public.bazarika_owner_review_critical_request(p_request_id uuid,p_decision text,p_note text default null)
returns jsonb language sql set search_path to '' as $function$ select private.bazarika_owner_review_critical_request(p_request_id,p_decision,p_note) $function$;
revoke all on function public.bazarika_staff_submit_critical_request(text,uuid,uuid,text) from public,anon;
revoke all on function public.bazarika_my_critical_requests() from public,anon;
revoke all on function public.bazarika_owner_critical_requests() from public,anon;
revoke all on function public.bazarika_owner_review_critical_request(uuid,text,text) from public,anon;
grant execute on function public.bazarika_staff_submit_critical_request(text,uuid,uuid,text) to authenticated;
grant execute on function public.bazarika_my_critical_requests() to authenticated;
grant execute on function public.bazarika_owner_critical_requests() to authenticated;
grant execute on function public.bazarika_owner_review_critical_request(uuid,text,text) to authenticated;
