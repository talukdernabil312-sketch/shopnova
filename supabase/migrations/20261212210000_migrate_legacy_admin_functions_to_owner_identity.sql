do $migration$
declare r record; v_def text; v_new text; v_changed integer:=0;
begin
 for r in
  select p.oid,p.proname
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='private' and p.prokind='f'
    and p.proname in (
      'bazarika_admin_security_summary_v2',
      'bazarika_audit_account_deletion_request',
      'bazarika_guard_seller_product_fields',
      'bazarika_request_account_deletion',
      'bazarika_review_seller_kyc',
      'guard_bazarika_account_deletion_request',
      'guard_bazarika_profile_identity',
      'guard_bazarika_seller_kyc',
      'shopnova_admin_resolve_delivery_dispute',
      'shopnova_admin_review_delivery_proof',
      'shopnova_admin_review_return_request',
      'shopnova_admin_update_order_status',
      'shopnova_guard_payout_update',
      'shopnova_validate_return_update'
    )
 loop
  v_def:=pg_get_functiondef(r.oid);
  v_new:=v_def;
  v_new:=replace(v_new,'coalesce(auth.jwt()->''app_metadata''->>''role'','''')<>''admin''','not private.bazarika_is_owner()');
  v_new:=replace(v_new,'coalesce(auth.jwt()->''app_metadata''->>''role'','''') <> ''admin''','not private.bazarika_is_owner()');
  v_new:=replace(v_new,'coalesce(auth.jwt()->''app_metadata''->>''role'','''') <> ''admin'' THEN','not private.bazarika_is_owner() THEN');
  v_new:=replace(v_new,'coalesce((SELECT auth.jwt()->''app_metadata''->>''role''),'''') <> ''admin''','not private.bazarika_is_owner()');
  v_new:=replace(v_new,'coalesce((SELECT auth.jwt()->''app_metadata''->>''role''),'''')<>''admin''','not private.bazarika_is_owner()');
  v_new:=replace(v_new,'coalesce(auth.jwt()->''app_metadata''->>''role'','''')=''admin''','private.bazarika_is_owner()');
  v_new:=replace(v_new,'coalesce(auth.jwt()->''app_metadata''->>''role'','''') = ''admin''','private.bazarika_is_owner()');
  v_new:=replace(v_new,'v_role text:=coalesce(auth.jwt()->''app_metadata''->>''role'','''');','v_is_owner boolean:=private.bazarika_is_owner();');
  v_new:=replace(v_new,'IF v_role=''admin'' OR v_service THEN','IF v_is_owner OR v_service THEN');
  v_new:=replace(v_new,'if v_role<>''admin'' then','if not v_is_owner then');
  v_new:=replace(v_new,'is_admin boolean := coalesce(auth.jwt()->''app_metadata''->>''role'','''') = ''admin'';','is_admin boolean := private.bazarika_is_owner();');
  v_new:=replace(v_new,'v_role := coalesce((SELECT auth.jwt()->''app_metadata''->>''role''),'''');','v_role := CASE WHEN private.bazarika_is_owner() THEN ''owner'' ELSE '''' END;');
  v_new:=replace(v_new,'IF v_role <> ''admin'' THEN','IF NOT private.bazarika_is_owner() THEN');
  v_new:=replace(v_new,'if not (private.bazarika_is_owner() or (auth.jwt()->''app_metadata''->>''role'') = ''admin'') then','if not private.bazarika_is_owner() then');
  v_new:=replace(v_new,'declare v_role text:=coalesce(auth.jwt()->''app_metadata''->>''role'','''');','declare v_is_owner boolean:=private.bazarika_is_owner();');
  if v_new<>v_def then execute v_new; v_changed:=v_changed+1; end if;
 end loop;
 raise notice 'Updated % owner-gated legacy functions',v_changed;
end;
$migration$;