create index if not exists payments_provider_status_created_idx on public.payments (provider, status, created_at desc);
create index if not exists payments_order_created_idx on public.payments (order_id, created_at desc);
create index if not exists payments_provider_reference_idx on public.payments (provider, provider_reference) where provider_reference is not null;
comment on table public.payments is 'ShopNova payment ledger. Gateway credentials and validation payloads must never be stored here; only non-secret transaction references and validation metadata are allowed.';
