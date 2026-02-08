-- ============================================
-- Agregar campo de precio de domicilio a form_templates
-- ============================================

-- Agregar columna para precio de domicilio
ALTER TABLE public.form_templates 
ADD COLUMN IF NOT EXISTS delivery_price DECIMAL(10,2) DEFAULT 0 NOT NULL;

-- Agregar índice para optimizar consultas
CREATE INDEX IF NOT EXISTS idx_form_templates_delivery_price 
ON public.form_templates(delivery_price);

-- Comentario descriptivo
COMMENT ON COLUMN public.form_templates.delivery_price IS 'Precio del servicio de domicilio. Si es 0, el domicilio es gratis o no aplica';

-- Verificar que se agregó correctamente
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'form_templates' 
AND column_name = 'delivery_price';
