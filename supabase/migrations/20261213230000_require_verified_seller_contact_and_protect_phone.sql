-- Require verified account contact for seller onboarding and prevent exposing seller phone numbers.
-- Public storefronts use bazarika_public_seller_store(), which returns only non-sensitive fields.

create or replace function private.guard_shopnova_seller_verified_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_phone text;
  v_phone_confirmed_at timestamptz;
  v_email_confirmed_at timestamptz;
  v_is_owner boolean := private.bazarika_is_owner()
    and private.bazarika_mfa_aal2_when_enrolled();
  v_is_service boolean := coalesce(current_setting('request.jwt.claim.role', true),'') = 'service_role';
begin
  if v_is_service then
    return new;
  end if;

  if auth.uid() is null or (new.user_id is distinct from auth.uid() and not v_is_owner) then
    raise exception 'Seller application must belong to the authenticated account'
      using errcode = '42501';
  end if;

  select u.phone,u.phone_confirmed_at,u.email_confirmed_at
    into v_phone,v_phone_confirmed_at,v_email_confirmed_at
    from auth.users u
   where u.id = new.user_id;

  if v_email_confirmed_at is null then
    raise exception 'Verified email is required for a seller application'
      using errcode = '42501';
  end if;
  if v_phone is null or v_phone_confirmed_at is null then
    raise exception 'Verified phone is required for a seller application'
      using errcode = '42501';
  end if;

  new.phone := v_phone;
  return new;
end;
$function$;

drop trigger if exists bazarika_guard_seller_verified_contact on public.shopnova_sellers;
create trigger bazarika_guard_seller_verified_contact
before insert or update on public.shopnova_sellers
for each row execute function private.guard_shopnova_seller_verified_contact();

create or replace function private.require_verified_contact_for_seller_kyc()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_email_confirmed_at timestamptz;
  v_phone_confirmed_at timestamptz;
begin
  if new.status = 'pending' then
    if auth.uid() is null or new.user_id is distinct from auth.uid() then
      if coalesce(current_setting('request.jwt.claim.role', true),'') <> 'service_role' then
        raise exception 'Seller KYC submission must belong to the authenticated account'
          using errcode = '42501';
      end if;
    end if;

    select u.email_confirmed_at,u.phone_confirmed_at
      into v_email_confirmed_at,v_phone_confirmed_at
      from auth.users u
     where u.id = new.user_id;

    if v_email_confirmed_at is null or v_phone_confirmed_at is null then
      raise exception 'Verified email and phone are required before seller KYC submission'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists bazarika_require_verified_contact_for_seller_kyc on public.shopnova_seller_kyc;
create trigger bazarika_require_verified_contact_for_seller_kyc
before insert or update of status on public.shopnova_seller_kyc
for each row execute function private.require_verified_contact_for_seller_kyc();

revoke select (phone) on public.shopnova_sellers from authenticated;
