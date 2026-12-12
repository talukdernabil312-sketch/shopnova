create or replace function public.shopnova_guard_cancellation_request()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.customer_id is distinct from auth.uid()
       or new.status <> 'pending'
       or new.reviewed_by is not null
       or new.reviewed_at is not null then
      raise exception 'Invalid cancellation request';
    end if;
    if not exists (
      select 1 from public.orders o
      where o.id = new.order_id
        and o.user_id = auth.uid()
        and o.status in ('pending','confirmed')
    ) then
      raise exception 'This order is not eligible for cancellation';
    end if;
  elsif tg_op = 'UPDATE' then
    if not private.bazarika_is_owner() then
      raise exception 'Only the marketplace owner can review cancellation requests';
    end if;
    new.order_id := old.order_id;
    new.customer_id := old.customer_id;
    new.reason := old.reason;
    new.created_at := old.created_at;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
    new.updated_at := now();
  end if;
  return new;
end;
$function$;
grant usage on schema private to authenticated;
grant execute on function private.bazarika_is_owner() to authenticated;
revoke execute on function private.bazarika_is_owner() from anon, public;