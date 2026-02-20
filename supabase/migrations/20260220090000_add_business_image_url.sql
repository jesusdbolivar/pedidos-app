-- Agregar columna image_url a businesses
ALTER TABLE public.businesses
ADD COLUMN IF NOT EXISTS image_url TEXT;
