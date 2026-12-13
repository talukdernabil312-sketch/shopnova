-- Rate-limit rejected Seller KYC resubmissions to reduce identity-document spam.
-- Per-user transaction lock serializes concurrent attempts; audit event is written by lifecycle trigger.
create or replace function private.bazarika_resubmit_seller_kyc_v2(
 p_legal_name text,p_business_type text,p_business_address text,p_nid_number text,
 p_nid_document_path text,p_trade_license_path text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_row public.shopnova_seller_kyc%rowtype; v_digits text; v_fp bytea; v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text,0));
 if exists(
  select 1 from private.account_audit_events e
  where e.user_id=v_uid and e.event_type='seller_kyc_resubmitted'
    and e.created_at > now()-interval '10 minutes'
 ) then
  raise exception 'Please wait 10 minutes before resubmitting seller identity documents' using errcode='P0001';
 end if;
 v_digits:=regexp_replace(coalesce(p_nid_number,''),'[^0-9]','','g');
 if length(btrim(coalesce(p_legal_name,''))) not between 2 and 120
  or length(btrim(coalesce(p_business_address,''))) not between 8 and 500
  or p_business_type not in ('individual','sole_proprietor','company')
  or length(v_digits) not in (10,13,17)
  or p_nid_document_path is null
  or split_part(p_nid_document_path,'/',1)<>v_uid::text
  or (p_trade_license_path is not null and split_part(p_trade_license_path,'/',1)<>v_uid::text) then
  raise exception 'Invalid seller KYC resubmission details or file paths' using errcode='22023';
 end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='bazarika-seller-kyc' and o.name=p_nid_document_path and o.owner_id=v_uid::text) then
  raise exception 'Uploaded identity document was not found in your private folder' using errcode='22023';
 end if;
 if p_trade_license_path is not null and not exists(select 1 from storage.objects o where o.bucket_id='bazarika-seller-kyc' and o.name=p_trade_license_path and o.owner_id=v_uid::text) then
  raise exception 'Uploaded trade license was not found in your private folder' using errcode='22023';
 end if;
 select * into v_row from public.shopnova_seller_kyc where user_id=v_uid for update;
 if not found or v_row.status<>'rejected' then
  raise exception 'Only a rejected KYC submission can be resubmitted' using errcode='22023';
 end if;
 v_fp:=private.bazarika_nid_fingerprint(v_digits);
 insert into public.shopnova_seller_kyc_history(user_id,submission_version,legal_name,business_type,business_address,nid_last4,nid_document_path,trade_license_path,status,admin_note,submitted_at,reviewed_at)
 values(v_row.user_id,v_row.submission_version,v_row.legal_name,v_row.business_type,v_row.business_address,v_row.nid_last4,v_row.nid_document_path,v_row.trade_license_path,v_row.status,v_row.admin_note,v_row.submitted_at,v_row.reviewed_at);
 perform set_config('bazarika.kyc_resubmission',v_uid::text,true);
 update public.shopnova_seller_kyc set legal_name=btrim(p_legal_name),business_type=p_business_type,business_address=btrim(p_business_address),
  nid_last4=right(v_digits,4),nid_document_path=p_nid_document_path,trade_license_path=p_trade_license_path,
  status='pending',admin_note=null,submitted_at=now(),reviewed_at=null,submission_version=v_row.submission_version+1,updated_at=now()
 where user_id=v_uid;
 insert into private.bazarika_identity_fingerprints(user_id,submission_version,nid_fingerprint)
 values(v_uid,v_row.submission_version+1,v_fp)
 on conflict(user_id) do update set submission_version=excluded.submission_version,nid_fingerprint=excluded.nid_fingerprint,created_at=now();
 return jsonb_build_object('success',true,'submission_version',v_row.submission_version+1,'status','pending');
end;
$function$;
