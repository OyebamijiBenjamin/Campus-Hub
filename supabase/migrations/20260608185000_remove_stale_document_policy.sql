-- Remove an older policy that still required staff_id = auth.uid().
-- Also stamp document ownership from the active JWT so user uploads cannot
-- fail because the client supplied uploaded_by incorrectly.

DROP POLICY IF EXISTS "Authenticated can upload documents" ON public.documents;
DROP POLICY IF EXISTS "Users can upload documents" ON public.documents;

CREATE OR REPLACE FUNCTION public.set_document_uploaded_by()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.uploaded_by = auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS documents_set_uploaded_by ON public.documents;
CREATE TRIGGER documents_set_uploaded_by
  BEFORE INSERT ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_document_uploaded_by();

CREATE POLICY "Users can upload documents" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid());

NOTIFY pgrst, 'reload schema';
