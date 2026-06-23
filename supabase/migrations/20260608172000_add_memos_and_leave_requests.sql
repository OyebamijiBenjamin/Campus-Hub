-- Memos and leave request workflow.

CREATE TABLE IF NOT EXISTS public.memos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'important', 'urgent')),
  audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'admins')),
  published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.memos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can view published memos" ON public.memos;
DROP POLICY IF EXISTS "Admins can view all memos" ON public.memos;
DROP POLICY IF EXISTS "Admins can create memos" ON public.memos;
DROP POLICY IF EXISTS "Admins can update memos" ON public.memos;
DROP POLICY IF EXISTS "Admins can delete memos" ON public.memos;

CREATE POLICY "Authenticated can view published memos" ON public.memos
  FOR SELECT TO authenticated
  USING (
    published = true
    AND (
      audience = 'all'
      OR public.has_role(auth.uid(), 'admin')
    )
  );

CREATE POLICY "Admins can view all memos" ON public.memos
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can create memos" ON public.memos
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    AND auth.uid() = created_by
  );

CREATE POLICY "Admins can update memos" ON public.memos
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete memos" ON public.memos
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS memos_updated_at ON public.memos;
CREATE TRIGGER memos_updated_at
  BEFORE UPDATE ON public.memos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_memos_created_at ON public.memos (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_memos_published_audience ON public.memos (published, audience);

CREATE TABLE IF NOT EXISTS public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL DEFAULT 'annual' CHECK (leave_type IN ('annual', 'sick', 'personal', 'maternity', 'paternity', 'unpaid', 'other')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 2000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note TEXT CHECK (admin_note IS NULL OR char_length(admin_note) <= 2000),
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date),
  CHECK (
    (status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
    OR (status IN ('approved', 'rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  )
);

ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own leave requests" ON public.leave_requests;
DROP POLICY IF EXISTS "Admins can view all leave requests" ON public.leave_requests;
DROP POLICY IF EXISTS "Users can create own leave requests" ON public.leave_requests;
DROP POLICY IF EXISTS "Admins can review leave requests" ON public.leave_requests;
DROP POLICY IF EXISTS "Users can delete own pending leave requests" ON public.leave_requests;
DROP POLICY IF EXISTS "Admins can delete leave requests" ON public.leave_requests;

CREATE POLICY "Users can view own leave requests" ON public.leave_requests
  FOR SELECT TO authenticated
  USING (auth.uid() = requester_id);

CREATE POLICY "Admins can view all leave requests" ON public.leave_requests
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create own leave requests" ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = requester_id
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

CREATE POLICY "Admins can review leave requests" ON public.leave_requests
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can delete own pending leave requests" ON public.leave_requests
  FOR DELETE TO authenticated
  USING (
    auth.uid() = requester_id
    AND status = 'pending'
  );

CREATE POLICY "Admins can delete leave requests" ON public.leave_requests
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS leave_requests_updated_at ON public.leave_requests;
CREATE TRIGGER leave_requests_updated_at
  BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_leave_requests_requester_created ON public.leave_requests (requester_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status_created ON public.leave_requests (status, created_at DESC);
