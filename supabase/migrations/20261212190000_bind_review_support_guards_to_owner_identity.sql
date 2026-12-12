-- Bind legacy review/support trigger authorization to the immutable Owner identity.
-- Staff access remains controlled by the database-backed permission catalog and AAL2.
create or replace function private.bazarika_log_staff_action()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_action text;
  v_target uuid;
  v_before jsonb := '{}'::jsonb;
  v_after jsonb := '{}'::jsonb;
begin
  if v_actor is null then return new; end if;
  if tg_table_name = 'shopnova_product_reviews' then
    if not (private.bazarika_staff_has_permission('products.moderate') or private.bazarika_is_owner()) then return new; end if;
    if old.status is not distinct from new.status then return new; end if;
    v_action := 'product_review.' || new.status; v_target := new.id;
    v_before := jsonb_build_object('status',old.status);
    v_after := jsonb_build_object('status',new.status,'product_id',new.product_id);
  elsif tg_table_name = 'shopnova_support_tickets' then
    if not (private.bazarika_staff_has_permission('support.reply') or private.bazarika_is_owner()) then return new; end if;
    if old.admin_reply is not distinct from new.admin_reply and old.status is not distinct from new.status then return new; end if;
    v_action := 'support_ticket.reply_or_status'; v_target := new.id;
    v_before := jsonb_build_object('status',old.status,'had_reply',old.admin_reply is not null);
    v_after := jsonb_build_object('status',new.status,'has_reply',new.admin_reply is not null);
  else return new;
  end if;
  insert into private.bazarika_staff_action_audit(actor_user_id,action,target_table,target_id,before_state,after_state)
  values(v_actor,v_action,tg_table_name,v_target,v_before,v_after);
  return new;
end;
$function$;

create or replace function private.shopnova_guard_product_review_update()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare v_staff boolean := false;
begin
  if exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified')
     and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then
    raise exception 'Additional MFA verification required' using errcode='42501';
  end if;
  if not private.bazarika_is_owner() then
    v_staff:=private.bazarika_staff_has_permission('products.moderate');
    if not v_staff then raise exception 'Product moderation permission required' using errcode='42501'; end if;
    if coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then
      raise exception 'Additional MFA verification required' using errcode='42501';
    end if;
  end if;
  if new.order_item_id is distinct from old.order_item_id or new.order_id is distinct from old.order_id
     or new.product_id is distinct from old.product_id or new.user_id is distinct from old.user_id
     or new.rating is distinct from old.rating or new.review_text is distinct from old.review_text then
    raise exception 'Review content and ownership cannot be changed by moderation';
  end if;
  if new.status is distinct from old.status and not (
    (old.status='pending' and new.status in ('published','rejected')) or
    (old.status='published' and new.status='rejected') or
    (old.status='rejected' and new.status='published')
  ) then raise exception 'Invalid review status transition'; end if;
  new.updated_at:=now(); return new;
end;
$function$;

create or replace function private.shopnova_guard_support_ticket_update()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare v_is_staff boolean := false;
begin
  if not private.bazarika_is_owner() then
    v_is_staff:=private.bazarika_staff_has_permission('support.reply');
    if not v_is_staff then raise exception 'Support reply permission required' using errcode='42501'; end if;
    if coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then
      raise exception 'Additional MFA verification required' using errcode='42501';
    end if;
  elsif exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified')
        and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then
    raise exception 'Additional MFA verification required' using errcode='42501';
  end if;
  if new.user_id is distinct from old.user_id or new.subject is distinct from old.subject
     or new.category is distinct from old.category or new.message is distinct from old.message
     or new.created_at is distinct from old.created_at then
    raise exception 'Ticket customer details cannot be changed';
  end if;
  if new.status is distinct from old.status and not (
    (old.status='open' and new.status in ('in_progress','answered','closed')) or
    (old.status='in_progress' and new.status in ('answered','closed','open')) or
    (old.status='answered' and new.status in ('in_progress','closed','open'))
  ) then raise exception 'Invalid support ticket status transition'; end if;
  if new.status not in ('open','in_progress','answered','closed') then raise exception 'Invalid support ticket status'; end if;
  if new.admin_reply is not null then
    new.admin_reply:=trim(new.admin_reply);
    if length(new.admin_reply)>3000 then raise exception 'Admin reply must be 3000 characters or fewer'; end if;
  end if;
  if new.status='answered' and coalesce(length(trim(new.admin_reply)),0)=0 then
    raise exception 'An answered ticket must include an admin reply';
  end if;
  new.updated_at:=now(); return new;
end;
$function$;

revoke all on function private.bazarika_log_staff_action() from public,anon,authenticated;
revoke all on function private.shopnova_guard_product_review_update() from public,anon,authenticated;
revoke all on function private.shopnova_guard_support_ticket_update() from public,anon,authenticated;