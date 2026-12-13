-- Authenticated customers may see public seller profile fields but never seller phone numbers.
revoke select on table public.shopnova_sellers from authenticated;
grant select (user_id,store_name,description,status,created_at,updated_at)
on table public.shopnova_sellers to authenticated;
