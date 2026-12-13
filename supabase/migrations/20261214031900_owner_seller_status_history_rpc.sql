-- Owner-only, MFA-gated read path for immutable seller status history.
create or replace function private.bazarika_owner_seller_status_history(p_seller_id uuid, p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.bazarika_is_owner() then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  if not private.bazarika_mfa_aal2_when_enrolled() then
    raise exception 'Additional MFA verification required' using errcode='42501';
  end if;
  if p_seller_id is null then
    raise exception 'Seller ID is required' using errcode='22023';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.changed_at desc)
    from (
      select a.id,a.seller_id,s.store_name,a.old_status,a.new_status,a.actor_id,a.changed_at
      from private.bazarika_seller_status_audit a
      left join public.shopnova_sellers s on s.user_id=a.seller_id
      where a.seller_id=p_seller_id
      order by a.changed_at desc
      limit greatest(1,least(coalesce(p_limit,50),100))
    ) x
  ),'[]'::jsonb);
end
$function$;

create or replace function public.bazarika_owner_seller_status_history(p_seller_id uuid, p_limit integer default 50)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.bazarika_owner_seller_status_history(p_seller_id,p_limit)
$function$;

revoke all on function private.bazarika_owner_seller_status_history(uuid,integer) from public, anon, authenticated, service_role;
grant execute on function private.bazarika_owner_seller_status_history(uuid,integer) to authenticated;
revoke all on function public.bazarika_owner_seller_status_history(uuid,integer) from public, anon;
grant execute on function public.bazarika_owner_seller_status_history(uuid,integer) to authenticated;
