-- Añadir columna notification_threshold a la tabla tenants
ALTER TABLE public.tenants
ADD COLUMN IF NOT EXISTS notification_threshold integer DEFAULT 100;

-- Actualizar valores existentes (opcional): establecer en 100 donde sea NULL
UPDATE public.tenants SET notification_threshold = 100 WHERE notification_threshold IS NULL;
