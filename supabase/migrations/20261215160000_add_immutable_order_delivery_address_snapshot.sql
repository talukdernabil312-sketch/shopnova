-- Preserve the exact delivery destination used at checkout for historical invoices.
alter table public.orders
  add column if not exists delivery_address_snapshot jsonb;

create or replace function private.bazarika_capture_order_delivery_address()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_snapshot jsonb;
begin
  if tg_op = 'INSERT' then
    select jsonb_build_object(
      'recipient_name', a.recipient_name,
      'phone', a.phone,
      'address_line', a.address_line,
      'area', a.area,
      'city', a.city,
      'postal_code', a.postal_code,
      'country', a.country
    )
    into v_snapshot
    from public.addresses a
    where a.id = new.address_id
      and a.user_id = new.user_id;

    if v_snapshot is null then
      raise exception 'A valid customer-owned delivery address is required'
        using errcode = '42501';
    end if;

    new.delivery_address_snapshot := v_snapshot;
    return new;
  end if;

  if new.delivery_address_snapshot is distinct from old.delivery_address_snapshot then
    raise exception 'Historical delivery address snapshots are immutable'
      using errcode = '42501';
  end if;

  return new;
end;
$function$;

revoke all on function private.bazarika_capture_order_delivery_address() from public, anon, authenticated;

drop trigger if exists bazarika_capture_order_delivery_address on public.orders;
create trigger bazarika_capture_order_delivery_address
before insert or update of delivery_address_snapshot on public.orders
for each row execute function private.bazarika_capture_order_delivery_address();

update public.orders o
set delivery_address_snapshot = jsonb_build_object(
  'recipient_name', a.recipient_name,
  'phone', a.phone,
  'address_line', a.address_line,
  'area', a.area,
  'city', a.city,
  'postal_code', a.postal_code,
  'country', a.country
)
from public.addresses a
where a.id = o.address_id
  and a.user_id = o.user_id
  and o.delivery_address_snapshot is null;

comment on column public.orders.delivery_address_snapshot is
  'Immutable checkout-time delivery address snapshot for customer invoices and historical order records.';
