-- Fix feature flags policies to ensure admins can access them correctly
DROP POLICY IF EXISTS "Admins can view all feature flags" ON public.feature_flags;
CREATE POLICY "Admins can view all feature flags" ON public.feature_flags
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = auth.uid() AND is_super_admin = true
    )
  );
