-- Policies for tenants
DROP POLICY IF EXISTS "Admins can view all tenants" ON public.tenants;
CREATE POLICY "Admins can view all tenants" ON public.tenants
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = auth.uid() AND is_super_admin = true
    )
  );

DROP POLICY IF EXISTS "Admins can update all tenants" ON public.tenants;
CREATE POLICY "Admins can update all tenants" ON public.tenants
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = auth.uid() AND is_super_admin = true
    )
  );

-- Policies for notification_settings
DROP POLICY IF EXISTS "Admins can view all notification settings" ON public.notification_settings;
CREATE POLICY "Admins can view all notification settings" ON public.notification_settings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = auth.uid() AND is_super_admin = true
    )
  );

DROP POLICY IF EXISTS "Admins can update all notification settings" ON public.notification_settings;
CREATE POLICY "Admins can update all notification settings" ON public.notification_settings
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = auth.uid() AND is_super_admin = true
    )
  );
