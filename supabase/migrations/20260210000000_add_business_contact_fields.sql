-- Agregar columnas de contacto a la tabla businesses
ALTER TABLE businesses 
ADD COLUMN IF NOT EXISTS contact_email TEXT,
ADD COLUMN IF NOT EXISTS contact_phone TEXT;

-- Agregar comentarios para documentación
COMMENT ON COLUMN businesses.contact_email IS 'Email de contacto del negocio que aparece en correos de confirmación';
COMMENT ON COLUMN businesses.contact_phone IS 'Teléfono de contacto del negocio que aparece en correos de confirmación';
