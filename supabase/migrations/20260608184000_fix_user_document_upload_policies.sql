-- Make staff document uploads work for normal authenticated users.
-- Users own rows through uploaded_by; admins can still manage any document.

DROP POLICY IF EXISTS "Users can upload documents" ON public.documents;
DROP POLICY IF EXISTS "Users can upload own documents" ON public.documents;
DROP POLICY IF EXISTS "Users can upload documents to own staff profile" ON public.documents;
DROP POLICY IF EXISTS "Admins can upload documents for anyone" ON public.documents;
DROP POLICY IF EXISTS "Users can update own documents" ON public.documents;
DROP POLICY IF EXISTS "Users can update own staff documents" ON public.documents;
DROP POLICY IF EXISTS "Admins can update documents for anyone" ON public.documents;

CREATE POLICY "Users can upload documents" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid());

CREATE POLICY "Admins can upload documents for anyone" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can update own documents" ON public.documents
  FOR UPDATE TO authenticated
  USING (uploaded_by = auth.uid())
  WITH CHECK (uploaded_by = auth.uid());

CREATE POLICY "Admins can update documents for anyone" ON public.documents
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated can upload staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can replace staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can replace own staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Admins can replace staff documents" ON storage.objects;

CREATE POLICY "Authenticated can upload staff documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'staff-documents');

CREATE POLICY "Authenticated can replace staff documents"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'staff-documents')
  WITH CHECK (bucket_id = 'staff-documents');

NOTIFY pgrst, 'reload schema';
