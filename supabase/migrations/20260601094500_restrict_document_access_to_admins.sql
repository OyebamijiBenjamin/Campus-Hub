DROP POLICY IF EXISTS "Authenticated can view documents" ON public.documents;
DROP POLICY IF EXISTS "Authenticated can upload documents" ON public.documents;
DROP POLICY IF EXISTS "Authenticated can read staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can upload staff documents" ON storage.objects;

CREATE POLICY "Admins can view documents" ON public.documents
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can upload documents" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    AND auth.uid() = uploaded_by
  );

CREATE POLICY "Admins can read staff documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'staff-documents'
    AND public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Admins can upload staff documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'staff-documents'
    AND public.has_role(auth.uid(), 'admin')
  );
