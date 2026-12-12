-- Only persist a customer's phone number in the public profile after Supabase Auth confirms it.
-- Pending phone-change numbers remain in auth.users and are not exposed as verified profile data.

create or replace function private.enforce_bazarika_profile_phone()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $$
declare
  auth_phone text;
  auth_phone_confirmed_at timestamptz;
begin
  select u.phone, u.phone_confirmed_at
    into auth_phone, auth_phone_confirmed_at
    from auth.users u
   where u.id = new.id;

  if auth_phone_confirmed_at is null then
    new.phone := null;
    new.phone_verified_at := null;
  else
    new.phone := auth_phone;
    new.phone_verified_at := auth_phone_confirmed_at;
  end if;
  return new;
end;
$$;

create or replace function private.sync_bazarika_phone_verification()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $$
begin
  if new.phone is distinct from old.phone
     or new.phone_confirmed_at is distinct from old.phone_confirmed_at then
    update public.profiles
       set phone = case when new.phone_confirmed_at is not null then new.phone else null end,
           phone_verified_at = new.phone_confirmed_at,
           updated_at = now()
     where id = new.id;
  end if;
  return new;
end;
$$;
