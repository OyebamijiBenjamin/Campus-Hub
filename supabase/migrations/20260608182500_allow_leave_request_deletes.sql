-- Allow staff to cancel pending leave and admins to clean up leave requests.

DROP POLICY IF EXISTS "Users can delete own pending leave requests" ON public.leave_requests;
DROP POLICY IF EXISTS "Admins can delete leave requests" ON public.leave_requests;

CREATE POLICY "Users can delete own pending leave requests" ON public.leave_requests
  FOR DELETE TO authenticated
  USING (
    auth.uid() = requester_id
    AND status = 'pending'
  );

CREATE POLICY "Admins can delete leave requests" ON public.leave_requests
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
