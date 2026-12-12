-- Secure customer identity submission and owner-only review workflow.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('bazarika-customer-identity','bazarika-customer-identity',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

create table if not exists public.shopnova_customer_identity_submissions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 document_type text not null check(document_type in ('nid','passport','birth_certificate')),
 legal_name text not null check(length(btrim(legal_name)) between 2 and 160),
 document_last4 text not null check(document_last4 ~ '^[0-9A-Za-z]{4}$'),
 document_front_path text not null, document_back_path text,
 status text not null default 'pending' check(status in ('pending','under_review','verified','rejected')),
 admin_note text, submitted_at timestamptz not null default now(), reviewed_at timestamptz,
 reviewed_by uuid references auth.users(id), updated_at timestamptz not null default now(),
 constraint customer_identity_front_path_owner check(split_part(document_front_path,'/',1)=user_id::text),
 constraint customer_identity_back_path_owner check(document_back_path is null or split_part(document_back_path,'/',1)=user_id::text)
);
create index if not exists customer_identity_user_status_idx on public.shopnova_customer_identity_submissions(user_id,status,submitted_at desc);
alter table public.shopnova_customer_identity_submissions enable row level security;
revoke all on public.shopnova_customer_identity_submissions from public,anon,authenticated;
grant select on public.shopnova_customer_identity_submissions to authenticated;
drop policy if exists customer_identity_owner_read on public.shopnova_customer_identity_submissions;
create policy customer_identity_owner_read on public.shopnova_customer_identity_submissions for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists customer_identity_admin_read on public.shopnova_customer_identity_submissions;
create policy customer_identity_admin_read on public.shopnova_customer_identity_submissions for select to authenticated using(coalesce((select auth.jwt())->'app_metadata'->>'role','')='admin');

create table if not exists private.shopnova_customer_identity_audit (
 id bigint generated always as identity primary key, submission_id uuid not null references public.shopnova_customer_identity_submissions(id) on delete cascade,
 actor_user_id uuid, event_type text not null check(event_type in ('submitted','review_started','verified','rejected','resubmitted')),
 old_status text, new_status text not null, admin_note text, created_at timestamptz not null default now()
);
alter table private.shopnova_customer_identity_audit enable row level security;
revoke all on private.shopnova_customer_identity_audit from public,anon,authenticated;

create or replace function private.submit_customer_identity(p_document_type text,p_legal_name text,p_document_last4 text,p_front_path text,p_back_path text default null)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid; v_user uuid:=auth.uid();
begin
 if v_user is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_document_type not in ('nid','passport','birth_certificate') or length(btrim(coalesce(p_legal_name,''))) not between 2 and 160
 or p_document_last4 !~ '^[0-9A-Za-z]{4}$' or split_part(coalesce(p_front_path,''),'/',1)<>v_user::text
 or (p_back_path is not null and split_part(p_back_path,'/',1)<>v_user::text)
 or length(p_front_path)>500 or length(coalesce(p_back_path,''))>500 then
 raise exception 'Invalid identity submission details' using errcode='22023'; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='bazarika-customer-identity' and o.name=p_front_path and o.owner_id=v_user::text) then
 raise exception 'Upload the front document to your private identity folder first' using errcode='22023'; end if;
 if p_back_path is not null and not exists(select 1 from storage.objects o where o.bucket_id='bazarika-customer-identity' and o.name=p_back_path and o.owner_id=v_user::text) then
 raise exception 'Back document upload is not owned by this account' using errcode='22023'; end if;
 if exists(select 1 from public.shopnova_customer_identity_submissions where user_id=v_user and status in ('pending','under_review')) then
 raise exception 'An identity submission is already awaiting review' using errcode='23505'; end if;
 insert into public.shopnova_customer_identity_submissions(user_id,document_type,legal_name,document_last4,document_front_path,document_back_path,status)
 values(v_user,p_document_type,btrim(p_legal_name),p_document_last4,p_front_path,p_back_path,'pending') returning id into v_id;
 insert into private.shopnova_customer_identity_audit(submission_id,actor_user_id,event_type,new_status) values(v_id,v_user,'submitted','pending');
 update public.profiles set identity_verification_status='pending',identity_verified_at=null,identity_review_note=null where id=v_user;
 return v_id;
end $$;

create or replace function private.review_customer_identity(p_submission_id uuid,p_status text,p_admin_note text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_row public.shopnova_customer_identity_submissions%rowtype; v_event text;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if p_status not in ('under_review','verified','rejected') or length(btrim(coalesce(p_admin_note,''))) not between 3 and 1000 then raise exception 'Invalid review status or note' using errcode='22023'; end if;
 select * into v_row from public.shopnova_customer_identity_submissions where id=p_submission_id for update;
 if not found then raise exception 'Submission not found' using errcode='P0002'; end if;
 if v_row.status in ('verified','rejected') then raise exception 'Finalized submission cannot be changed; request a new submission' using errcode='23514'; end if;
 update public.shopnova_customer_identity_submissions set status=p_status,admin_note=btrim(p_admin_note),reviewed_at=case when p_status in ('verified','rejected') then now() else reviewed_at end,reviewed_by=auth.uid(),updated_at=now() where id=p_submission_id;
 update public.profiles set identity_verification_status=case when p_status='under_review' then 'pending' else p_status end,identity_verified_at=case when p_status='verified' then now() else null end,identity_review_note=btrim(p_admin_note) where id=v_row.user_id;
 v_event:=case p_status when 'under_review' then 'review_started' when 'verified' then 'verified' else 'rejected' end;
 insert into private.shopnova_customer_identity_audit(submission_id,actor_user_id,event_type,old_status,new_status,admin_note) values(p_submission_id,auth.uid(),v_event,v_row.status,p_status,btrim(p_admin_note));
 return jsonb_build_object('success',true,'status',p_status);
end $$;

revoke all on function private.submit_customer_identity(text,text,text,text,text) from public,anon,authenticated;
grant execute on function private.submit_customer_identity(text,text,text,text,text) to authenticated;
revoke all on function private.review_customer_identity(uuid,text,text) from public,anon,authenticated;
grant execute on function private.review_customer_identity(uuid,text,text) to service_role;
create or replace function public.submit_customer_identity(p_document_type text,p_legal_name text,p_document_last4 text,p_front_path text,p_back_path text default null)
returns uuid language sql security invoker set search_path='' as $$ select private.submit_customer_identity(p_document_type,p_legal_name,p_document_last4,p_front_path,p_back_path); $$;
create or replace function public.review_customer_identity(p_submission_id uuid,p_status text,p_admin_note text)
returns jsonb language sql security invoker set search_path='' as $$ select private.review_customer_identity(p_submission_id,p_status,p_admin_note); $$;
revoke all on function public.submit_customer_identity(text,text,text,text,text) from public,anon;
grant execute on function public.submit_customer_identity(text,text,text,text,text) to authenticated;
revoke all on function public.review_customer_identity(uuid,text,text) from public,anon,authenticated;

drop policy if exists customer_identity_upload_own on storage.objects;
create policy customer_identity_upload_own on storage.objects for insert to authenticated with check(bucket_id='bazarika-customer-identity' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists customer_identity_read_own on storage.objects;
create policy customer_identity_read_own on storage.objects for select to authenticated using(bucket_id='bazarika-customer-identity' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists customer_identity_admin_read on storage.objects;
create policy customer_identity_admin_read on storage.objects for select to authenticated using(bucket_id='bazarika-customer-identity' and coalesce((select auth.jwt())->'app_metadata'->>'role','')='admin');
