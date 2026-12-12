
-- Require step-up MFA for sensitive owner actions involving staff access and fraud decisions.
create or replace function private.bazarika_owner_assign_staff(
  p_user_id uuid, p_role_key text, p_reason text default null
) returns jsonb
language plpgsql security definer
set search_path = ''
as $function$
declare v_old_role text;
begin
  if not private.bazarika_is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  if not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Additional MFA verification required' using errcode='42501';
  end if;
  if p_user_id is null or p_user_id='23d12276-ddcd-4248-93d9-cc3aaad04746'::uuid then
    raise exception 'Invalid staff account' using errcode='22023';
  end if;
  if not exists(select 1 from private.bazarika_staff_role_catalog
    where role_key=p_role_key and is_active=true) then
    raise exception 'Staff role is unavailable or inactive' using errcode='22023';
  end if;
  if not exists(select 1 from auth.users where id=p_user_id) then
    raise exception 'Staff user does not exist' using errcode='P0002';
  end if;
  select role_key into v_old_role from private.bazarika_staff_assignments
    where user_id=p_user_id and is_active=true;
  insert into private.bazarika_staff_assignments(user_id,role_key,assigned_by,assigned_at,revoked_at,is_active)
  values(p_user_id,p_role_key,auth.uid(),now(),null,true)
  on conflict(user_id) do update set role_key=excluded.role_key,assigned_by=excluded.assigned_by,
    assigned_at=now(),revoked_at=null,is_active=true;
  insert into private.bazarika_staff_access_audit(actor_user_id,target_user_id,action,old_role,new_role,reason)
  values(auth.uid(),p_user_id,'staff_role_assigned',v_old_role,p_role_key,left(nullif(trim(p_reason),''),500));
  return jsonb_build_object('success',true,'role',p_role_key);
end;
$function$;

create or replace function private.bazarika_owner_revoke_staff(
  p_user_id uuid, p_reason text default null
) returns jsonb
language plpgsql security definer
set search_path = ''
as $function$
declare v_old_role text;
begin
  if not private.bazarika_is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  if not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Additional MFA verification required' using errcode='42501';
  end if;
  if p_user_id is null or p_user_id='23d12276-ddcd-4248-93d9-cc3aaad04746'::uuid then
    raise exception 'Owner account cannot be changed' using errcode='42501';
  end if;
  update private.bazarika_staff_assignments set is_active=false,revoked_at=now()
  where user_id=p_user_id and is_active=true returning role_key into v_old_role;
  if v_old_role is null then return jsonb_build_object('success',false,'message','No active staff role'); end if;
  insert into private.bazarika_staff_access_audit(actor_user_id,target_user_id,action,old_role,reason)
  values(auth.uid(),p_user_id,'staff_role_revoked',v_old_role,left(nullif(trim(p_reason),''),500));
  return jsonb_build_object('success',true);
end;
$function$;

create or replace function private.bazarika_owner_update_fraud_case(
  p_case_id uuid, p_status text, p_decision text, p_reason text
) returns jsonb
language plpgsql security definer
set search_path = ''
as $function$
declare v_case private.bazarika_fraud_investigation_cases%rowtype; v_before jsonb;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then
   raise exception 'Owner access required' using errcode='42501';
 end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then
   raise exception 'Additional MFA verification required' using errcode='42501';
 end if;
 if p_status not in ('open','under_review','resolved','dismissed')
   or p_decision not in ('no_action','request_reverification','restrict_seller')
   or length(btrim(coalesce(p_reason,''))) not between 10 and 1000 then
   raise exception 'Invalid case status, decision, or reason (10-1000 characters required)' using errcode='22023';
 end if;
 select * into v_case from private.bazarika_fraud_investigation_cases where id=p_case_id for update;
 if not found then raise exception 'Investigation case not found' using errcode='P0002'; end if;
 v_before=jsonb_build_object('status',v_case.status,'decision',v_case.decision,'reason',v_case.reason);
 update private.bazarika_fraud_investigation_cases
 set status=p_status,decision=p_decision,reason=btrim(p_reason),
     updated_by=auth.uid(),updated_at=now()
 where id=p_case_id returning * into v_case;
 insert into private.bazarika_fraud_investigation_audit(case_id,actor_user_id,action,before_state,after_state,reason)
 values(v_case.id,auth.uid(),'case_updated',v_before,
   jsonb_build_object('status',v_case.status,'decision',v_case.decision),
   btrim(p_reason));
 return jsonb_build_object('id',v_case.id,'status',v_case.status,'decision',v_case.decision,'updated_at',v_case.updated_at);
end
$function$;
