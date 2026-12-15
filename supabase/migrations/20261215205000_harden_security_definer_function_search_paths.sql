-- Keep privileged RPC name resolution pinned to pg_catalog only.
-- All application objects referenced by these functions are schema-qualified.
ALTER FUNCTION private.shopnova_request_return(uuid, text, text) SET search_path = '';
ALTER FUNCTION private.shopnova_submit_product_review(uuid, integer, text) SET search_path = '';
ALTER FUNCTION private.bazarika_my_seller_order_workspace() SET search_path = '';
