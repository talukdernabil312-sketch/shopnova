-- Product reports are private customer moderation records.
-- RLS already blocks anonymous rows; remove the unnecessary API table grant as defense in depth.
REVOKE ALL PRIVILEGES ON TABLE public.shopnova_product_reports FROM anon;
