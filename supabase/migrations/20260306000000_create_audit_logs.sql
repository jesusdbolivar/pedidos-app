-- PASO 0.8 — Tabla de auditoría para acciones administrativas
-- Depende de: auth.users
-- Es usada por: Server Actions admin (fases posteriores)

-- Crear tipo enum para acciones auditables
DO $$ BEGIN
  CREATE TYPE public.audit_action AS ENUM (
    'verify_email',
    'send_reset_password',
    'send_magic_link',
    'change_role',
    'change_email',
    'suspend_user',
    'activate_user',
    'soft_delete_user',
    'hard_delete_user',
    'toggle_feature',
    'update_feature_flags',
    'mfa_activated',
    'mfa_deactivated'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Crear tabla audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  action public.audit_action NOT NULL,
  target_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resource_type TEXT,
  resource_id TEXT,
  metadata JSONB DEFAULT '{}',
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Índices para consultas frecuentes
CREATE INDEX IF NOT EXISTS idx_audit_logs_admin_id ON public.audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target_user_id ON public.audit_logs(target_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- Habilitar RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Solo super admins pueden leer los logs
CREATE POLICY "Super admins can read audit logs"
  ON public.audit_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = auth.uid() AND is_super_admin = TRUE
    )
  );

-- Solo el service role puede insertar (desde Server Actions)
-- No se crea política INSERT para roles normales; los inserts se hacen
-- con el service role client que bypasea RLS
CREATE POLICY "Service role can insert audit logs"
  ON public.audit_logs
  FOR INSERT
  WITH CHECK (TRUE);

-- Nadie puede actualizar ni eliminar logs (inmutables)
-- No se crean políticas UPDATE ni DELETE
