-- Keep the immutable order-item financial split mathematically consistent.
-- The commission trigger calculates the split; this constraint protects it from
-- any future privileged write path that might bypass that trigger.
alter table public.order_items
  add constraint order_items_financial_split_matches_line_total
  check (
    platform_commission >= 0
    and seller_net_amount >= 0
    and platform_commission + seller_net_amount = line_total
  );