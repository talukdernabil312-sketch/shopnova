-- Customer NID duplicate detection: store only a keyed fingerprint, never the raw number.
create table if not exists private.bazarika_customer_identity_fingerprints (
  id bigint generated always as identity primary key,
  submission_id uuid not null unique references public.shopnova_customer_identity_submissions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  document_type text not null check (document_type = 'nid'),
  nid_fingerprint bytea not null check (octet_length(nid_fingerprint) = 32),
  created_at timestamptz not null default now()
);
create index if not exists bazarika_customer_identity_fingerprint_lookup_idx
  on private.bazarika_customer_identity_fingerprints(nid_fingerprint);
create index if not exists bazarika_customer_identity_fingerprint_user_idx
  on private.bazarika_customer_identity_fingerprints(user_id, created_at desc);
alter table private.bazarika_customer_identity_fingerprints enable row level security;
revoke all on table private.bazarika_customer_identity_fingerprints from public, anon, authenticated;

drop function if exists public.submit_customer_identity(text,text,text,text,text);
drop function if exists private.submit_customer_identity(text,text,text,text,text);

create or replace function private.submit_customer_identity(
  p_document_type text,p_legal_name text,p_document_last4 text,p_front_path text,
  p_back_path text default null,p_document_number text default null
)
returns uuid language plpgsql security definer set search_path = ''
as $function$
declare
  v_id uuid;
  v_user uuid := auth.uid();
  v_nid_digits text;
  v_fingerprint bytea;
  v_matches uuid[] := array[]::uuid[];
  v_target uuid;
  v_case_id uuid;
begin
  if v_user is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if p_document_type not in ('nid','passport','birth_certificate')
     or length(btrim(coalesce(p_legal_name,''))) not between 2 and 160
     or p_document_last4 !~ '^[0-9A-Za-z]{4}$'
     or split_part(coalesce(p_front_path,''),'/',1) <> v_user::text
     or (p_back_path is not null and split_part(p_back_path,'/',1) <> v_user::text)
     or length(p_front_path) > 500 or length(coalesce(p_back_path,'')) > 500 then
    raise exception 'Invalid identity submission details' using errcode='22023';
  end if;

  if p_document_type='nid' then
    v_nid_digits := regexp_replace(coalesce(p_document_number,''),'[^0-9]','','g');
    if length(v_nid_digits) not in (10,13,17) or right(v_nid_digits,4) <> p_document_last4 then
      raise exception 'Enter a valid Bangladesh NID number and matching last 4 digits' using errcode='22023';
    end if;
    v_fingerprint := private.bazarika_nid_fingerprint(v_nid_digits);
  elsif nullif(btrim(coalesce(p_document_number,'')),'') is not null then
    raise exception 'Full document number is accepted only for Bangladesh NID verification' using errcode='22023';
  end if;

  if not exists(select 1 from storage.objects o where o.bucket_id='bazarika-customer-identity'
    and o.name=p_front_path and o.owner_id=v_user::text) then
    raise exception 'Upload the front document to your private identity folder first' using errcode='22023';
  end if;
  if p_back_path is not null and not exists(select 1 from storage.objects o
    where o.bucket_id='bazarika-customer-identity' and o.name=p_back_path and o.owner_id=v_user::text) then
    raise exception 'Back document upload is not owned by this account' using errcode='22023';
  end if;
  if exists(select 1 from public.shopnova_customer_identity_submissions
    where user_id=v_user and status in ('pending','under_review')) then
    raise exception 'An identity submission is already awaiting review' using errcode='23505';
  end if;
  if exists(select 1 from private.shopnova_customer_identity_audit a
    where a.actor_user_id=v_user and a.event_type='submitted'
      and a.created_at>now()-interval '10 minutes') then
    raise exception 'Please wait 10 minutes between identity submissions so repeated requests cannot be abused' using errcode='P0001';
  end if;

  if v_fingerprint is not null then
    select coalesce(array_agg(distinct matches.user_id),array[]::uuid[]) into v_matches
    from (
      select f.user_id from private.bazarika_identity_fingerprints f
      where f.nid_fingerprint=v_fingerprint and f.user_id<>v_user
      union
      select f.user_id from private.bazarika_customer_identity_fingerprints f
      where f.nid_fingerprint=v_fingerprint and f.user_id<>v_user
    ) matches;
  end if;

  insert into public.shopnova_customer_identity_submissions(
    user_id,document_type,legal_name,document_last4,document_front_path,document_back_path,
    status,submitted_at,reviewed_at,reviewed_by,admin_note
  ) values(v_user,p_document_type,btrim(p_legal_name),p_document_last4,p_front_path,p_back_path,
    'pending',now(),null,null,null) returning id into v_id;

  if v_fingerprint is not null then
    insert into private.bazarika_customer_identity_fingerprints(submission_id,user_id,document_type,nid_fingerprint)
    values(v_id,v_user,'nid',v_fingerprint);
    if cardinality(v_matches)>0 then
      foreach v_target in array array_append(v_matches,v_user) loop
        insert into private.bazarika_fraud_investigation_cases(
          target_user_id,signal_key,status,decision,reason,evidence,created_by,updated_by
        ) values(
          v_target,'same_nid_fingerprint','open','no_action',
          'Possible customer/seller NID reuse detected. This is a review lead only, not a finding of fraud.',
          jsonb_build_object('document_type','nid','matched_accounts',cardinality(v_matches)+1,
            'review_required',true,'source','customer_identity_submission'),v_user,v_user
        ) on conflict(target_user_id,signal_key) do nothing returning id into v_case_id;
        if v_case_id is not null then
          insert into private.bazarika_fraud_investigation_audit(
            case_id,actor_user_id,action,after_state,reason
          ) values(v_case_id,v_user,'case_created',
            jsonb_build_object('status','open','decision','no_action','signal_key','same_nid_fingerprint'),
            'System-created manual review case from keyed customer NID match.');
          v_case_id:=null;
        end if;
      end loop;
    end if;
  end if;

  insert into private.shopnova_customer_identity_audit(submission_id,actor_user_id,event_type,new_status)
  values(v_id,v_user,'submitted','pending');
  update public.profiles set identity_verification_status='pending',
    identity_verified_at=null,identity_review_note=null where id=v_user;
  return v_id;
end
$function$;

create or replace function public.submit_customer_identity(
  p_document_type text,p_legal_name text,p_document_last4 text,p_front_path text,
  p_back_path text default null,p_document_number text default null
)
returns uuid language sql security invoker set search_path = ''
as $function$
  select private.submit_customer_identity(
    p_document_type,p_legal_name,p_document_last4,p_front_path,p_back_path,p_document_number
  );
$function$;

revoke all on function private.submit_customer_identity(text,text,text,text,text,text) from public,anon;
grant execute on function private.submit_customer_identity(text,text,text,text,text,text) to authenticated;
revoke all on function public.submit_customer_identity(text,text,text,text,text,text) from public,anon;
grant execute on function public.submit_customer_identity(text,text,text,text,text,text) to authenticated;

create or replace function private.bazarika_owner_list_fraud_cases(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.bazarika_is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  if not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Verified MFA and AAL2 session required' using errcode='42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.updated_at desc)
    from (
      select c.id,c.target_user_id,c.signal_key,c.status,c.decision,c.reason,c.evidence,
        c.created_by,c.updated_by,c.created_at,c.updated_at,u.email as target_email,
        coalesce(k.legal_name,ci.legal_name) as legal_name,k.status as kyc_status,
        ci.status as customer_identity_status,ci.document_type as customer_document_type,
        ci.document_last4 as customer_document_last4
      from private.bazarika_fraud_investigation_cases c
      left join auth.users u on u.id=c.target_user_id
      left join public.shopnova_seller_kyc k on k.user_id=c.target_user_id
      left join lateral (
        select s.legal_name,s.status,s.document_type,s.document_last4
        from public.shopnova_customer_identity_submissions s
        where s.user_id=c.target_user_id order by s.submitted_at desc limit 1
      ) ci on true
      order by c.updated_at desc limit greatest(1,least(coalesce(p_limit,100),200))
    ) x
  ),'[]'::jsonb);
end;
$function$;
revoke all on function private.bazarika_owner_list_fraud_cases(integer) from public,anon,authenticated;
grant execute on function private.bazarika_owner_list_fraud_cases(integer) to authenticated;
