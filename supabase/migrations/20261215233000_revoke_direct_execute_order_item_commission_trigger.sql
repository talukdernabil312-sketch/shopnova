-- This function is a trigger implementation only. The trigger continues
-- to invoke it; API roles must not receive direct EXECUTE privileges.
REVOKE ALL ON FUNCTION public.shopnova_set_order_item_commission() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.shopnova_set_order_item_commission() FROM anon, authenticated;
