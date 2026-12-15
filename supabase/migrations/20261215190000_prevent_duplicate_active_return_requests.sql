-- One active return/refund workflow per order prevents repeated claims racing in parallel.
create unique index if not exists shopnova_one_active_return_per_order
on public.shopnova_return_requests(order_id)
where status in ('requested','approved','received');

comment on index public.shopnova_one_active_return_per_order is
'Prevents duplicate concurrent return/refund claims for the same order; a new claim may be made after a prior claim is rejected or refunded.';