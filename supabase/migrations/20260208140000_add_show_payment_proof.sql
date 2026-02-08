-- Agregar campo para controlar si se muestra el comprobante de pago
ALTER TABLE form_templates
ADD COLUMN IF NOT EXISTS show_payment_proof BOOLEAN DEFAULT true;

COMMENT ON COLUMN form_templates.show_payment_proof IS 'Indica si se debe mostrar el campo de comprobante de pago en el formulario público';
