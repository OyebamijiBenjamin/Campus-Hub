-- Keep login accounts and staff profiles linked by UUID.
-- A normal user's auth.users.id must match the staff.id they upload for.
-- Admins can still upload and manage documents for any staff profile.

DROP POLICY IF EXISTS "Users can upload own documents" ON public.documents;
DROP POLICY IF EXISTS "Admins can upload documents for anyone" ON public.documents;
DROP POLICY IF EXISTS "Users can update own documents" ON public.documents;
DROP POLICY IF EXISTS "Admins can update documents for anyone" ON public.documents;

CREATE POLICY "Users can upload documents to own staff profile" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = uploaded_by
    AND staff_id = auth.uid()
  );

CREATE POLICY "Admins can upload documents for anyone" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can update own staff documents" ON public.documents
  FOR UPDATE TO authenticated
  USING (
    auth.uid() = uploaded_by
    AND staff_id = auth.uid()
  )
  WITH CHECK (
    auth.uid() = uploaded_by
    AND staff_id = auth.uid()
  );

CREATE POLICY "Admins can update documents for anyone" ON public.documents
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Authenticated can upload staff documents" ON storage.objects;

CREATE POLICY "Users can upload own staff documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'staff-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Admins can upload staff documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'staff-documents'
    AND public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Users can replace own staff documents" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'staff-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'staff-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Admins can replace staff documents" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'staff-documents'
    AND public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    bucket_id = 'staff-documents'
    AND public.has_role(auth.uid(), 'admin')
  );
