-- Añadir columna additional_orders a feature_flags
ALTER TABLE public.feature_flags
ADD COLUMN IF NOT EXISTS additional_orders integer DEFAULT 0;

-- Asegurar que existe índice/constraint si fuera necesario (opcional)
-- CREATE INDEX IF NOT EXISTS idx_feature_flags_tenant_id ON public.feature_flags(tenant_id);
