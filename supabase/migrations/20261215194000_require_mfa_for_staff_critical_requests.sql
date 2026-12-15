create or replace function private.bazarika_staff_submit_critical_request(
  p_action_key text,
  p_target_user_id uuid,
  p_target_record_id uuid,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_id uuid;
begin
  if auth.uid() is null
     or nullif(auth.jwt()->>'session_id','') is null
     or not exists (
       select 1 from auth.sessions s
       where s.id::text=auth.jwt()->>'session_id'
         and s.user_id=auth.uid()
     ) then
    raise exception 'Active authenticated session required' using errcode='42501';
  end if;

  if not exists (
    select 1
    from private.bazarika_staff_assignments a
    join private.bazarika_staff_role_catalog c
      on c.role_key=a.role_key and c.is_active
    where a.user_id=auth.uid()
      and a.is_active
      and a.revoked_at is null
  ) then
    raise exception 'Active staff role required' using errcode='42501';
  end if;

  if not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Verified MFA and AAL2 session required' using errcode='42501';
  end if;

  if p_action_key is null or p_action_key not in (
    'refund_review','payout_release','seller_kyc_review',
    'customer_identity_review','account_restriction',
    'platform_setting_change','account_deletion_review'
  ) then
    raise exception 'Unsupported critical action category' using errcode='22023';
  end if;

  if p_reason is null or length(trim(p_reason))<10 or length(p_reason)>1000 then
    raise exception 'Provide a reason between 10 and 1000 characters' using errcode='22023';
  end if;

  insert into private.bazarika_critical_action_requests(
    created_by,action_key,target_user_id,target_record_id,reason
  )
  values(auth.uid(),p_action_key,p_target_user_id,p_target_record_id,trim(p_reason))
  returning id into v_id;

  return v_id;
end;
$function$;