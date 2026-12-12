create or replace function private.bazarika_staff_moderate_product_review(p_review_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode='42501';
  end if;

  if private.bazarika_is_owner() then
    if not private.bazarika_mfa_aal2_when_enrolled() then
      raise exception 'Additional MFA verification required' using errcode='42501';
    end if;
  else
    if not private.bazarika_staff_has_permission('products.moderate') then
      raise exception 'Product moderation permission required' using errcode='42501';
    end if;
    if coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then
      raise exception 'Additional MFA verification required' using errcode='42501';
    end if;
  end if;

  if p_review_id is null or p_status not in ('published','rejected') then
    raise exception 'Invalid moderation request' using errcode='22023';
  end if;

  update public.shopnova_product_reviews
  set status=p_status, updated_at=pg_catalog.now()
  where id=p_review_id and status='pending'
  returning id into v_id;

  if v_id is null then
    raise exception 'Pending review not found or already moderated' using errcode='P0002';
  end if;

  return jsonb_build_object('success',true,'review_id',v_id,'status',p_status);
end;
$function$;
