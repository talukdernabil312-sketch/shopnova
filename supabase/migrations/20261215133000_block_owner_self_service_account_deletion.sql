-- Keep the configured Owner account ineligible for self-service deletion
-- regardless of the current MFA assurance level. bazarika_is_owner() is
-- intentionally assurance-aware, so it is not a stable identity test here.
create or replace function private.bazarika_request_account_deletion(p_reason text default null::text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_existing uuid;
begin
  if v_user is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;

  if v_user = '23d12276-ddcd-4248-93d9-cc3aaad04746'::uuid then
    raise exception 'Administrator accounts cannot use self-service deletion' using errcode = '42501';
  end if;

  if p_reason is not null and length(trim(p_reason)) > 500 then
    raise exception 'Reason is too long' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  select id
    into v_existing
    from public.bazarika_account_deletion_requests
   where user_id = v_user
     and status in ('pending', 'under_review')
   order by requested_at desc
   limit 1;

  if v_existing is not null then
    return v_existing;
  end if;

  insert into public.bazarika_account_deletion_requests(user_id, reason)
  values (v_user, nullif(trim(p_reason), ''))
  returning id into v_existing;

  return v_existing;
end;
$function$;
