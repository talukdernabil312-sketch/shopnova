
-- Keep notification rows protected even for privileged roles subject to RLS.
alter table public.shopnova_notifications force row level security;

-- Users may only change the read flag; they cannot forge or rewrite notification content.
grant update (is_read) on public.shopnova_notifications to authenticated;

-- Harden the internal notification writer with an empty search_path and explicit qualification.
create or replace function private.shopnova_create_notification(
  p_user_id uuid,
  p_title text,
  p_message text,
  p_type text,
  p_related_id uuid default null
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if p_user_id is null
     or nullif(btrim(coalesce(p_title,'')),'') is null
     or nullif(btrim(coalesce(p_message,'')),'') is null
     or nullif(btrim(coalesce(p_type,'')),'') is null then
    return;
  end if;

  insert into public.shopnova_notifications
    (user_id,title,message,notification_type,related_id)
  values
    (p_user_id,left(btrim(p_title),140),left(btrim(p_message),600),left(btrim(p_type),40),p_related_id);
end;
$function$;
