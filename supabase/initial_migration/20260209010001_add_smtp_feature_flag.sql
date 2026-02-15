-- Agregar feature flag para configuración SMTP personalizada
ALTER TABLE feature_flags
ADD COLUMN IF NOT EXISTS feature_custom_smtp BOOLEAN DEFAULT true;

COMMENT ON COLUMN feature_flags.feature_custom_smtp IS 'Permite configurar servidor SMTP propio por negocio';
