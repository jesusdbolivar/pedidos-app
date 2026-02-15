-- ============================================
-- Agregar soft delete a tenants
-- ============================================

-- Agregar columna deleted_at a tenants
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- Crear índice para mejorar performance
CREATE INDEX IF NOT EXISTS idx_tenants_deleted_at ON public.tenants(deleted_at);

-- Comentario descriptivo
COMMENT ON COLUMN public.tenants.deleted_at IS 'Fecha de eliminación lógica del tenant (soft delete)';
