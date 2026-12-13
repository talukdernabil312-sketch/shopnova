-- Require an enrolled, verified MFA factor and an AAL2 session for
-- privileged staff, payout, and critical-action workflows.
-- Owner read access remains governed separately by bazarika_is_owner().

create or replace function private.bazarika_mfa_aal2_when_enrolled()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
     and exists (
       select 1 from auth.mfa_factors f
       where f.user_id = auth.uid()
         and f.status = 'verified'::auth.factor_status
     )
     and coalesce(auth.jwt()->>'aal','aal1') = 'aal2';
$function$;

create or replace function private.bazarika_owner_critical_requests()
returns table(
 id uuid, requester_email text, action_key text, target_user_id uuid,
 target_email text, target_record_id uuid, reason text, status text,
 reviewer_note text, created_at timestamptz, reviewed_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $function$
begin
 if auth.uid() is null or not private.bazarika_is_owner() then
   raise exception 'Owner access required' using errcode='42501';
 end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then
   raise exception 'Enroll and complete MFA (AAL2) before viewing critical action requests' using errcode='42501';
 end if;
 return query
 select r.id,cu.email::text,r.action_key,r.target_user_id,tu.email::text,
        r.target_record_id,r.reason,r.status,r.reviewer_note,r.created_at,r.reviewed_at
 from private.bazarika_critical_action_requests r
 join auth.users cu on cu.id=r.created_by
 left join auth.users tu on tu.id=r.target_user_id
 order by (r.status='pending') desc,r.created_at desc limit 50;
end;
$function$;

create or replace function private.bazarika_owner_review_critical_request(
 p_request_id uuid,p_decision text,p_note text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_status text;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then
   raise exception 'Owner access required' using errcode='42501';
 end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then
   raise exception 'Enroll and complete MFA (AAL2) before reviewing critical requests' using errcode='42501';
 end if;
 if p_decision is null or p_decision not in ('accepted','declined') then
   raise exception 'Decision must be accepted or declined' using errcode='22023';
 end if;
 if p_note is not null and length(p_note)>1000 then
   raise exception 'Review note is too long' using errcode='22023';
 end if;
 update private.bazarika_critical_action_requests
 set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),
     reviewer_note=nullif(trim(p_note),''),updated_at=now()
 where id=p_request_id and status='pending'
 returning status into v_status;
 if v_status is null then
   raise exception 'Pending request not found or already reviewed' using errcode='P0002';
 end if;
 return jsonb_build_object('success',true,'status',v_status,'execution_required',true);
end;
$function$;

create or replace function private.bazarika_owner_review_payout_request(
 p_request_id uuid,p_status text,p_admin_note text default null,p_payout_reference text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_result jsonb;
begin
 if auth.uid() is null or nullif(auth.jwt()->>'session_id','') is null
   or not exists(select 1 from auth.sessions s
     where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid()) then
  raise exception 'Active authenticated session required' using errcode='42501';
 end if;
 if not private.bazarika_is_owner() then
  raise exception 'Owner access required' using errcode='42501';
 end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then
  raise exception 'Enroll and complete MFA (AAL2) before reviewing payouts' using errcode='42501';
 end if;
 if p_status not in ('approved','paid','rejected') then
  raise exception 'Unsupported payout status' using errcode='22023';
 end if;
 if p_admin_note is not null and length(p_admin_note)>1200 then
  raise exception 'Admin note too long' using errcode='22023';
 end if;
 if p_status='rejected' and length(trim(coalesce(p_admin_note,'')))<3 then
  raise exception 'A rejection reason is required' using errcode='22023';
 end if;
 if p_status='paid' and length(trim(coalesce(p_payout_reference,''))) not between 3 and 160 then
  raise exception 'A valid transfer reference is required' using errcode='22023';
 end if;
 update public.shopnova_payout_requests
 set status=p_status,admin_note=nullif(trim(p_admin_note),''),
     payout_reference=case when p_status='paid' then trim(p_payout_reference) else payout_reference end
 where id=p_request_id
   and ((p_status in ('approved','rejected') and status='pending')
     or (p_status='paid' and status='approved'))
 returning jsonb_build_object('id',id,'status',status,'payout_reference',payout_reference) into v_result;
 if v_result is null then
  raise exception 'Payout request not found or status transition is not allowed' using errcode='P0002';
 end if;
 return v_result;
end;
$function$;
