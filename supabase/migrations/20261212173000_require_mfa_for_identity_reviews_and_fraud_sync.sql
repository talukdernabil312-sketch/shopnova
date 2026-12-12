CREATE OR REPLACE FUNCTION private.review_customer_identity(p_submission_id uuid, p_status text, p_admin_note text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
declare
  v_row public.shopnova_customer_identity_submissions%rowtype;
  v_event text;
begin
  if auth.uid() is null or not private.bazarika_is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  if exists (
    select 1 from auth.mfa_factors f
    where f.user_id=auth.uid() and f.status='verified'
  ) and coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then
    raise exception 'Additional MFA verification required' using errcode='42501';
  end if;
  if p_status not in ('under_review','verified','rejected')
     or length(btrim(coalesce(p_admin_note,''))) not between 3 and 1000 then
    raise exception 'Invalid review status or note' using errcode='22023';
  end if;
  select * into v_row
  from public.shopnova_customer_identity_submissions
  where id=p_submission_id
  for update;
  if not found then
    raise exception 'Submission not found' using errcode='P0002';
  end if;
  if v_row.status in ('verified','rejected') then
    raise exception 'Finalized submission cannot be changed; request a new submission' using errcode='23514';
  end if;
  update public.shopnova_customer_identity_submissions
  set status=p_status,
      admin_note=btrim(p_admin_note),
      reviewed_at=case when p_status in ('verified','rejected') then now() else reviewed_at end,
      reviewed_by=auth.uid(),
      updated_at=now()
  where id=p_submission_id;
  update public.profiles
  set identity_verification_status=case when p_status='under_review' then 'pending' else p_status end,
      identity_verified_at=case when p_status='verified' then now() else null end,
      identity_review_note=btrim(p_admin_note)
  where id=v_row.user_id;
  v_event:=case p_status when 'under_review' then 'review_started' when 'verified' then 'verified' else 'rejected' end;
  insert into private.shopnova_customer_identity_audit
    (submission_id,actor_user_id,event_type,old_status,new_status,admin_note)
  values
    (p_submission_id,auth.uid(),v_event,v_row.status,p_status,btrim(p_admin_note));
  return jsonb_build_object('success',true,'status',p_status);
end
$function$;

DO $$
DECLARE
  v_def text;
  v_old text := $old$ if auth.uid() is null or not private.bazarika_is_owner() then
  raise exception 'Owner access required' using errcode='42501';
 end if;$old$;
  v_new text := $new$ if auth.uid() is null or not private.bazarika_is_owner() then
  raise exception 'Owner access required' using errcode='42501';
 end if;
 if exists (
   select 1 from auth.mfa_factors f
   where f.user_id=auth.uid() and f.status='verified'
 ) and coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then
   raise exception 'Additional MFA verification required' using errcode='42501';
 end if;$new$;
BEGIN
  v_def := pg_get_functiondef('private.bazarika_owner_sync_identity_cases()'::regprocedure);
  IF position(v_old in v_def)=0 THEN
    RAISE EXCEPTION 'Could not locate expected owner authorization guard; migration aborted';
  END IF;
  v_def := replace(v_def,v_old,v_new);
  EXECUTE v_def;
END
$$;
