drop policy if exists "Admins manage payout requests" on public.shopnova_payout_requests;
revoke update on table public.shopnova_payout_requests from anon,authenticated;
revoke delete on table public.shopnova_payout_requests from anon,authenticated;
revoke insert on table public.shopnova_payout_requests from anon,authenticated;
grant insert (seller_id,amount,payout_method,payout_account) on public.shopnova_payout_requests to authenticated;
create or replace function private.bazarika_owner_review_payout_request(
 p_request_id uuid,p_status text,p_admin_note text default null,p_payout_reference text default null
) returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_result jsonb;
begin
 if auth.uid() is null or nullif(auth.jwt()->>'session_id','') is null
   or not exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid()) then
  raise exception 'Active authenticated session required' using errcode='42501';
 end if;
 if not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if p_status is null or p_status not in ('approved','paid','rejected') then raise exception 'Unsupported payout status' using errcode='22023'; end if;
 if p_admin_note is not null and length(p_admin_note)>1200 then raise exception 'Admin note too long' using errcode='22023'; end if;
 if p_status='rejected' and length(trim(coalesce(p_admin_note,'')))<3 then raise exception 'A rejection reason is required' using errcode='22023'; end if;
 if p_status='paid' and length(trim(coalesce(p_payout_reference,''))) not between 3 and 160 then raise exception 'A valid transfer reference is required' using errcode='22023'; end if;
 update public.shopnova_payout_requests
 set status=p_status,admin_note=nullif(trim(p_admin_note),''),payout_reference=case when p_status='paid' then trim(p_payout_reference) else payout_reference end
 where id=p_request_id and ((p_status in ('approved','rejected') and status='pending') or (p_status='paid' and status='approved'))
 returning jsonb_build_object('id',id,'status',status,'payout_reference',payout_reference) into v_result;
 if v_result is null then raise exception 'Payout request not found or status transition is not allowed' using errcode='P0002'; end if;
 return v_result;
end;
$function$;
revoke all on function private.bazarika_owner_review_payout_request(uuid,text,text,text) from public,anon,authenticated;
grant execute on function private.bazarika_owner_review_payout_request(uuid,text,text,text) to authenticated;
create or replace function public.bazarika_owner_review_payout_request(p_request_id uuid,p_status text,p_admin_note text default null,p_payout_reference text default null)
returns jsonb language sql set search_path to '' as $function$
 select private.bazarika_owner_review_payout_request(p_request_id,p_status,p_admin_note,p_payout_reference);
$function$;
revoke all on function public.bazarika_owner_review_payout_request(uuid,text,text,text) from public,anon;
grant execute on function public.bazarika_owner_review_payout_request(uuid,text,text,text) to authenticated;