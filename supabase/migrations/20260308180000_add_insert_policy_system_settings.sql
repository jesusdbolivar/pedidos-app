-- Agregar política de INSERT faltante en system_settings para permitir UPSERT
-- Los súper admins ahora pueden insertar nuevos registros en system_settings

CREATE POLICY "Super admins can insert system settings"
  ON public.system_settings FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = auth.uid() AND is_super_admin = true
    )
  );
