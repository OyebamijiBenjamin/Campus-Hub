-- Diagnostic: print the active policies involved in document upload.

DO $$
DECLARE
  policy_record RECORD;
BEGIN
  FOR policy_record IN
    SELECT schemaname, tablename, policyname, cmd, roles, qual, with_check
    FROM pg_policies
    WHERE (schemaname = 'public' AND tablename = 'documents')
       OR (schemaname = 'storage' AND tablename = 'objects')
    ORDER BY schemaname, tablename, policyname
  LOOP
    RAISE NOTICE 'policy %.% % cmd=% roles=% using=% check=%',
      policy_record.schemaname,
      policy_record.tablename,
      policy_record.policyname,
      policy_record.cmd,
      policy_record.roles,
      policy_record.qual,
      policy_record.with_check;
  END LOOP;
END $$;
