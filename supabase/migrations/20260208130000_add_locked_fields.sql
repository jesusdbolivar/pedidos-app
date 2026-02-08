-- ============================================
-- MIGRACIÓN: Agregar soporte para campos bloqueados y condicionales
-- ============================================

-- Agregar columna para indicar si un campo está bloqueado
ALTER TABLE form_fields 
ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT false;

-- Agregar columna para indicar si es un campo condicional
ALTER TABLE form_fields
ADD COLUMN IF NOT EXISTS is_conditional BOOLEAN DEFAULT false;

-- Agregar columna para el campo padre en caso de ser condicional
ALTER TABLE form_fields
ADD COLUMN IF NOT EXISTS conditional_parent_field VARCHAR(100);

-- Comentarios
COMMENT ON COLUMN form_fields.is_locked IS 'Indica si el campo es predefinido y no puede editarse';
COMMENT ON COLUMN form_fields.is_conditional IS 'Indica si el campo se muestra condicionalmente';
COMMENT ON COLUMN form_fields.conditional_parent_field IS 'Nombre del campo padre que controla la visibilidad';

-- Crear índices
CREATE INDEX IF NOT EXISTS idx_form_fields_locked ON form_fields(is_locked);
CREATE INDEX IF NOT EXISTS idx_form_fields_conditional ON form_fields(is_conditional, conditional_parent_field);

-- Verificar que delivery_price existe en form_templates (por si acaso)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'form_templates' AND column_name = 'delivery_price'
  ) THEN
    ALTER TABLE form_templates ADD COLUMN delivery_price DECIMAL(10,2) DEFAULT 0;
    COMMENT ON COLUMN form_templates.delivery_price IS 'Precio del servicio de domicilio';
  END IF;
END $$;
