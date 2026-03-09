-- ============================================================
-- Migración: Permitir lectura de dominios permitidos para todos los usuarios
-- Los usuarios autenticados pueden leer allowed_image_domains sin ser super admin
-- ============================================================

CREATE POLICY "Authenticated users can view allowed image domains"
  ON public.system_settings FOR SELECT
  USING (
    auth.role() = 'authenticated' AND key = 'allowed_image_domains'
  );
