-- Cambiar el valor por defecto de delivery_min_hours de 72 a 0
ALTER TABLE form_templates 
ALTER COLUMN delivery_min_hours SET DEFAULT 0;
