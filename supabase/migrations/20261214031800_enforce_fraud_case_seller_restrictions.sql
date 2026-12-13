-- A.R.T: make fraud-case decisions enforce seller restrictions and terminal states.
create or replace function private.bazarika_owner_update_fraud_case(
  p_case_id uuid,
  p_status text,
  p_decision text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_case private.bazarika_fraud_investigation_cases%rowtype;
  v_before jsonb;
  v_seller_status text;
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

  select * into v_case
  from private.bazarika_fraud_investigation_cases
  where id=p_case_id
  for update;

  if not found then
    raise exception 'Investigation case not found' using errcode='P0002';
  end if;

  if v_case.status in ('resolved','dismissed') then
    raise exception 'Finalized investigation cases cannot be changed' using errcode='23514';
  end if;

  if v_case.status='open' and p_status not in ('open','under_review','resolved','dismissed') then
    raise exception 'Invalid case status transition' using errcode='23514';
  end if;
  if v_case.status='under_review' and p_status not in ('under_review','resolved','dismissed') then
    raise exception 'Invalid case status transition' using errcode='23514';
  end if;

  if p_decision='restrict_seller' then
    if p_status <> 'resolved' then
      raise exception 'Seller restriction decisions must resolve the investigation' using errcode='23514';
    end if;

    select s.status into v_seller_status
    from public.shopnova_sellers s
    where s.user_id=v_case.target_user_id
    for update;

    if not found then
      raise exception 'Target user is not a registered seller' using errcode='22023';
    end if;

    if v_seller_status='rejected' then
      raise exception 'Rejected seller applications cannot be suspended' using errcode='23514';
    end if;
  elsif p_decision='request_reverification' and p_status not in ('under_review','resolved') then
    raise exception 'Reverification requests must remain under review or be resolved' using errcode='23514';
  elsif p_decision='no_action' and p_status not in ('resolved','dismissed') then
    raise exception 'No-action decisions must resolve or dismiss the case' using errcode='23514';
  end if;

  v_before=jsonb_build_object(
    'status',v_case.status,
    'decision',v_case.decision,
    'reason',v_case.reason
  );

  update private.bazarika_fraud_investigation_cases
  set status=p_status,
      decision=p_decision,
      reason=btrim(p_reason),
      updated_by=auth.uid(),
      updated_at=now()
  where id=p_case_id
  returning * into v_case;

  if p_decision='restrict_seller' and v_seller_status='approved' then
    update public.shopnova_sellers
    set status='suspended'
    where user_id=v_case.target_user_id;
  end if;

  insert into private.bazarika_fraud_investigation_audit
    (case_id,actor_user_id,action,before_state,after_state,reason)
  values
    (v_case.id,auth.uid(),'case_updated',v_before,
     jsonb_build_object(
       'status',v_case.status,
       'decision',v_case.decision,
       'seller_restricted',(p_decision='restrict_seller')
     ),
     btrim(p_reason));

  return jsonb_build_object(
    'id',v_case.id,
    'status',v_case.status,
    'decision',v_case.decision,
    'seller_restricted',(p_decision='restrict_seller'),
    'updated_at',v_case.updated_at
  );
end
$function$;
