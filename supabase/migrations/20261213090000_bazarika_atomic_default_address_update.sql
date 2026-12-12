create or replace function public.bazarika_set_default_address(p_address_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_exists boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_address_id is null then
    raise exception 'Address ID is required' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  select exists (
    select 1 from public.addresses
    where id = p_address_id and user_id = v_user_id
    for update
  ) into v_exists;

  if not v_exists then
    raise exception 'Address not found or not owned by this account' using errcode = '42501';
  end if;

  update public.addresses
  set is_default = false, updated_at = pg_catalog.now()
  where user_id = v_user_id and is_default = true and id <> p_address_id;

  update public.addresses
  set is_default = true, updated_at = pg_catalog.now()
  where id = p_address_id and user_id = v_user_id;

  return true;
end;
$function$;

revoke all on function public.bazarika_set_default_address(uuid) from public, anon;
grant execute on function public.bazarika_set_default_address(uuid) to authenticated;
