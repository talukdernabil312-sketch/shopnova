-- Align private evidence storage reads with verified Owner authorization.
-- Removes legacy app_metadata role checks from Storage SELECT policies.

drop policy if exists "Related parties read delivery proof" on storage.objects;
create policy "Related parties read delivery proof"
on storage.objects for select to authenticated
using (
  bucket_id = 'bazarika-delivery-proofs'
  and (
    private.bazarika_is_owner()
    or (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
      join public.shopnova_seller_fulfillments f on f.order_item_id = oi.id
      where oi.id::text = (storage.foldername(objects.name))[2]
        and o.user_id = (select auth.uid())
        and f.delivery_proof_path = objects.name
    )
  )
);

drop policy if exists "seller kyc read own or verified owner" on storage.objects;
create policy "seller kyc read own or verified owner"
on storage.objects for select to authenticated
using (
  bucket_id = 'bazarika-seller-kyc'
  and (
    private.bazarika_is_owner()
    or (storage.foldername(name))[1] = (select auth.uid())::text
  )
);
