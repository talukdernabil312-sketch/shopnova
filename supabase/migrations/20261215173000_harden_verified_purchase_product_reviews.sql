-- Reviews must be created only by the authenticated purchaser for a delivered order item.
create or replace function private.bazarika_guard_verified_product_review_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order_status text;
  v_item_product_id uuid;
begin
  if auth.uid() is null or new.user_id is distinct from auth.uid() then
    raise exception 'Review must belong to the signed-in customer'
      using errcode = '42501';
  end if;

  select o.status into v_order_status
  from public.orders o
  where o.id = new.order_id and o.user_id = new.user_id
  for share;

  if not found or v_order_status <> 'delivered' then
    raise exception 'Only a delivered purchase can be reviewed'
      using errcode = '42501';
  end if;

  select oi.product_id into v_item_product_id
  from public.order_items oi
  where oi.id = new.order_item_id and oi.order_id = new.order_id
  for share;

  if not found or v_item_product_id is null
     or v_item_product_id is distinct from new.product_id then
    raise exception 'Review must match the exact purchased order item'
      using errcode = '42501';
  end if;

  if new.rating not between 1 and 5 then
    raise exception 'Rating must be from 1 to 5'
      using errcode = '22023';
  end if;

  if new.review_text is null
     or length(btrim(new.review_text)) not between 5 and 1200 then
    raise exception 'Review must be 5 to 1200 characters'
      using errcode = '22023';
  end if;

  new.review_text := btrim(new.review_text);
  new.status := 'pending';
  new.admin_reply := null;
  new.created_at := pg_catalog.now();
  new.updated_at := new.created_at;
  return new;
end;
$function$;

revoke all on function private.bazarika_guard_verified_product_review_insert()
  from public, anon, authenticated;

drop trigger if exists bazarika_guard_verified_product_review_insert
  on public.shopnova_product_reviews;
create trigger bazarika_guard_verified_product_review_insert
before insert on public.shopnova_product_reviews
for each row execute function private.bazarika_guard_verified_product_review_insert();

drop policy if exists "A.R.T customer review insert" on public.reviews;
drop policy if exists "A.R.T customer unpublished review update" on public.reviews;
revoke insert, update, delete on public.reviews from anon, authenticated;

comment on function private.bazarika_guard_verified_product_review_insert() is
  'Enforces authenticated ownership, exact order-item/product match, delivered order, and pending-only initial review state.';
