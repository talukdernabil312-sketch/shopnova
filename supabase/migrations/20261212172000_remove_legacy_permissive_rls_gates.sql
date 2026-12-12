DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT DISTINCT tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname = 'bazarika_legacy_admin_owner_gate'
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I',
      'bazarika_legacy_admin_owner_gate', 'public', r.tablename);
  END LOOP;
END
$$;
