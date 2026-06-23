-- Allow authenticated users to manage their own document records and storage objects.

DROP POLICY IF EXISTS "Admins can view documents" ON public.documents;
DROP POLICY IF EXISTS "Authenticated can view documents" ON public.documents;
DROP POLICY IF EXISTS "Authenticated can upload documents" ON public.documents;
DROP POLICY IF EXISTS "Admins can delete documents" ON public.documents;
DROP POLICY IF EXISTS "Users can view own documents" ON public.documents;
DROP POLICY IF EXISTS "Users can delete own documents" ON public.documents;
DROP POLICY IF EXISTS "Users can update own documents" ON public.documents;
DROP POLICY IF EXISTS "Admins can upload documents for anyone" ON public.documents;

CREATE POLICY "Admins can view documents" ON public.documents
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own documents" ON public.documents
  FOR SELECT TO authenticated
  USING (auth.uid() = uploaded_by);

CREATE POLICY "Users can upload own documents" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = uploaded_by);

CREATE POLICY "Admins can upload documents for anyone" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can delete own documents" ON public.documents
  FOR DELETE TO authenticated
  USING (auth.uid() = uploaded_by);

CREATE POLICY "Users can update own documents" ON public.documents
  FOR UPDATE TO authenticated
  USING (auth.uid() = uploaded_by)
  WITH CHECK (auth.uid() = uploaded_by);

CREATE POLICY "Admins can delete documents" ON public.documents
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can read staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can read staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can upload staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can read own staff documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own staff documents" ON storage.objects;

CREATE POLICY "Admins can read staff documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'staff-documents'
    AND public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Users can read own staff documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'staff-documents'
    AND EXISTS (
      SELECT 1 FROM public.documents
      WHERE public.documents.file_path = storage.objects.name
        AND public.documents.uploaded_by = auth.uid()
    )
  );

CREATE POLICY "Authenticated can upload staff documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'staff-documents');

CREATE POLICY "Users can delete own staff documents" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'staff-documents'
    AND EXISTS (
      SELECT 1 FROM public.documents
      WHERE public.documents.file_path = storage.objects.name
        AND public.documents.uploaded_by = auth.uid()
    )
  );

CREATE POLICY "Admins can delete staff documents" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'staff-documents'
    AND public.has_role(auth.uid(), 'admin')
  );
