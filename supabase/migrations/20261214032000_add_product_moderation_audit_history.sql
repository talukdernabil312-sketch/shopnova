create table if not exists private.bazarika_product_moderation_audit (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null,
  actor_id uuid,
  old_is_active boolean not null,
  new_is_active boolean not null,
  old_is_featured boolean not null,
  new_is_featured boolean not null,
  changed_at timestamptz not null default now()
);
alter table private.bazarika_product_moderation_audit enable row level security;
revoke all on table private.bazarika_product_moderation_audit from public, anon, authenticated, service_role;
create index if not exists bazarika_product_moderation_audit_product_changed_idx
  on private.bazarika_product_moderation_audit(product_id, changed_at desc);

create or replace function private.bazarika_log_product_moderation_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.is_active is distinct from new.is_active
     or old.is_featured is distinct from new.is_featured then
    insert into private.bazarika_product_moderation_audit
      (product_id, actor_id, old_is_active, new_is_active, old_is_featured, new_is_featured)
    values
      (new.id, auth.uid(), old.is_active, new.is_active, old.is_featured, new.is_featured);
  end if;
  return new;
end
$function$;

drop trigger if exists bazarika_log_product_moderation_change on public.products;
create trigger bazarika_log_product_moderation_change
after update of is_active, is_featured on public.products
for each row execute function private.bazarika_log_product_moderation_change();

create or replace function private.bazarika_owner_product_moderation_history(p_product_id uuid, p_limit integer default 50)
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
  if p_product_id is null then
    raise exception 'Product ID is required' using errcode='22023';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.changed_at desc)
    from (
      select id,product_id,actor_id,old_is_active,new_is_active,old_is_featured,new_is_featured,changed_at
      from private.bazarika_product_moderation_audit
      where product_id=p_product_id
      order by changed_at desc
      limit greatest(1,least(coalesce(p_limit,50),100))
    ) x
  ),'[]'::jsonb);
end
$function$;

create or replace function public.bazarika_owner_product_moderation_history(p_product_id uuid, p_limit integer default 50)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select private.bazarika_owner_product_moderation_history(p_product_id,p_limit)
$function$;

revoke all on function private.bazarika_log_product_moderation_change() from public, anon, authenticated, service_role;
revoke all on function private.bazarika_owner_product_moderation_history(uuid,integer) from public, anon, authenticated, service_role;
grant execute on function private.bazarika_owner_product_moderation_history(uuid,integer) to authenticated;
revoke all on function public.bazarika_owner_product_moderation_history(uuid,integer) from public, anon;
grant execute on function public.bazarika_owner_product_moderation_history(uuid,integer) to authenticated;
