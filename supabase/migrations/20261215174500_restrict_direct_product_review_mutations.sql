-- All review creation and moderation must pass through guarded SECURITY DEFINER RPCs.
revoke insert, update, delete on public.shopnova_product_reviews
  from anon, authenticated;

-- The legacy review table is read-only for API roles.
revoke insert, update, delete on public.reviews
  from anon, authenticated;
