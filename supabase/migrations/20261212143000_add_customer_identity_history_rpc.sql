create or replace function private.my_customer_identity_history()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_result jsonb;
begin
 if v_user is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',s.id,'document_type',s.document_type,'document_last4',s.document_last4,
  'legal_name',s.legal_name,'status',s.status,'admin_note',s.admin_note,
  'submitted_at',s.submitted_at,'reviewed_at',s.reviewed_at,
  'events',coalesce((select jsonb_agg(jsonb_build_object(
   'event_type',a.event_type,'old_status',a.old_status,'new_status',a.new_status,
   'admin_note',a.admin_note,'created_at',a.created_at
  ) order by a.created_at asc) from private.shopnova_customer_identity_audit a where a.submission_id=s.id),'[]'::jsonb)
 ) order by s.submitted_at desc),'[]'::jsonb) into v_result
 from public.shopnova_customer_identity_submissions s where s.user_id=v_user;
 return v_result;
end $$;
revoke all on function private.my_customer_identity_history() from public, anon, authenticated;
grant execute on function private.my_customer_identity_history() to authenticated;
create or replace function public.my_customer_identity_history()
returns jsonb language sql set search_path=''
as $$ select private.my_customer_identity_history(); $$;
revoke all on function public.my_customer_identity_history() from public, anon;
grant execute on function public.my_customer_identity_history() to authenticated;