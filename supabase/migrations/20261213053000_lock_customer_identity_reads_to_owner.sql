-- Lock customer identity submissions to the account owner and the verified marketplace Owner.
-- Also require conditional MFA for the Owner verification dashboard.

drop policy if exists customer_identity_owner_read on public.shopnova_customer_identity_submissions;
create policy "A.R.T customer identity owner read or verified Owner"
on public.shopnova_customer_identity_submissions
for select to authenticated
using (user_id = (select auth.uid()) or private.bazarika_is_owner());

create or replace function private.bazarika_owner_verification_dashboard(p_limit integer default 100)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare v_result jsonb;
begin
  if auth.uid() is null or not private.bazarika_is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  if not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Additional MFA verification required' using errcode='42501';
  end if;

  with accounts as (
    select
      u.id as user_id,
      coalesce(nullif(p.full_name,''),'—') as full_name,
      u.created_at as account_created_at,
      (u.email_confirmed_at is not null) as email_verified,
      (u.phone_confirmed_at is not null) as phone_verified,
      coalesce(p.identity_verification_status,'not_required') as customer_identity_status,
      p.identity_verified_at,
      s.status as seller_status,
      k.status as seller_kyc_status,
      k.submitted_at as seller_kyc_submitted_at,
      k.reviewed_at as seller_kyc_reviewed_at,
      k.nid_last4
    from auth.users u
    left join public.profiles p on p.id=u.id
    left join public.shopnova_sellers s on s.user_id=u.id
    left join public.shopnova_seller_kyc k on k.user_id=u.id
  )
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'total_accounts',count(*)::integer,
      'email_verified',count(*) filter(where email_verified)::integer,
      'phone_verified',count(*) filter(where phone_verified)::integer,
      'customer_identity_pending',count(*) filter(where customer_identity_status in ('pending','submitted'))::integer,
      'customer_identity_verified',count(*) filter(where customer_identity_status='verified')::integer,
      'seller_kyc_pending',count(*) filter(where seller_kyc_status in ('pending','under_review'))::integer,
      'seller_kyc_approved',count(*) filter(where seller_kyc_status='approved')::integer
    ),
    'accounts',coalesce((
      select jsonb_agg(to_jsonb(x) order by x.account_created_at desc)
      from (select * from accounts order by account_created_at desc limit greatest(1,least(coalesce(p_limit,100),200))) x
    ),'[]'::jsonb)
  ) into v_result from accounts;

  return coalesce(v_result,jsonb_build_object('summary',jsonb_build_object(),'accounts','[]'::jsonb));
end;
$function$;
