-- Prevent rapid repeated customer identity submissions after a rejection.
-- The open-submission unique index remains the primary concurrency guard.
create or replace function private.submit_customer_identity(
  p_document_type text,
  p_legal_name text,
  p_document_last4 text,
  p_front_path text,
  p_back_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;

  if p_document_type not in ('nid','passport','birth_certificate')
     or length(btrim(coalesce(p_legal_name,''))) not between 2 and 160
     or p_document_last4 !~ '^[0-9A-Za-z]{4}$'
     or split_part(coalesce(p_front_path,''),'/',1) <> v_user::text
     or (p_back_path is not null and split_part(p_back_path,'/',1) <> v_user::text)
     or length(p_front_path) > 500
     or length(coalesce(p_back_path,'')) > 500 then
    raise exception 'Invalid identity submission details' using errcode = '22023';
  end if;

  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'bazarika-customer-identity'
      and o.name = p_front_path
      and o.owner_id = v_user::text
  ) then
    raise exception 'Upload the front document to your private identity folder first' using errcode = '22023';
  end if;

  if p_back_path is not null and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'bazarika-customer-identity'
      and o.name = p_back_path
      and o.owner_id = v_user::text
  ) then
    raise exception 'Back document upload is not owned by this account' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.shopnova_customer_identity_submissions
    where user_id = v_user and status in ('pending','under_review')
  ) then
    raise exception 'An identity submission is already awaiting review' using errcode = '23505';
  end if;

  if exists (
    select 1
    from private.shopnova_customer_identity_audit a
    where a.actor_user_id = v_user
      and a.event_type = 'submitted'
      and a.created_at > now() - interval '10 minutes'
  ) then
    raise exception 'Please wait 10 minutes between identity submissions so repeated requests cannot be abused' using errcode = 'P0001';
  end if;

  insert into public.shopnova_customer_identity_submissions(
    user_id,document_type,legal_name,document_last4,
    document_front_path,document_back_path,status,submitted_at,
    reviewed_at,reviewed_by,admin_note
  )
  values(
    v_user,p_document_type,btrim(p_legal_name),p_document_last4,
    p_front_path,p_back_path,'pending',now(),null,null,null
  )
  returning id into v_id;

  insert into private.shopnova_customer_identity_audit(
    submission_id,actor_user_id,event_type,new_status
  )
  values(v_id,v_user,'submitted','pending');

  update public.profiles
     set identity_verification_status = 'pending',
         identity_verified_at = null,
         identity_review_note = null
   where id = v_user;

  return v_id;
end
$function$;

revoke all on function private.submit_customer_identity(text,text,text,text,text) from public, anon, authenticated, service_role;
revoke all on function public.submit_customer_identity(text,text,text,text,text) from public, anon;
grant execute on function public.submit_customer_identity(text,text,text,text,text) to authenticated;
