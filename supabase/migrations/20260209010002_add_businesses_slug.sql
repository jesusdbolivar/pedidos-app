-- Agregar columna slug a businesses para URLs amigables
ALTER TABLE businesses
ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;

-- Generar slugs automáticos para negocios existentes (basado en nombre + id primeros caracteres)
DO $$
DECLARE
  business RECORD;
  slug_base TEXT;
  final_slug TEXT;
  counter INTEGER;
BEGIN
  FOR business IN SELECT id, name FROM businesses WHERE slug IS NULL
  LOOP
    -- Crear slug base: lowercase, sin espacios, sin caracteres especiales
    slug_base := lower(regexp_replace(business.name, '[^a-zA-Z0-9\s-]', '', 'g'));
    slug_base := regexp_replace(slug_base, '\s+', '-', 'g');
    slug_base := regexp_replace(slug_base, '-+', '-', 'g');
    slug_base := trim(both '-' from slug_base);
    
    -- Si el slug está vacío, usar 'negocio'
    IF slug_base = '' THEN
      slug_base := 'negocio';
    END IF;
    
    -- Verificar si el slug ya existe y agregar sufijo si es necesario
    final_slug := slug_base;
    counter := 1;
    
    WHILE EXISTS (SELECT 1 FROM businesses WHERE slug = final_slug) LOOP
      final_slug := slug_base || '-' || counter;
      counter := counter + 1;
    END LOOP;
    
    -- Actualizar el registro con el slug generado
    UPDATE businesses SET slug = final_slug WHERE id = business.id;
  END LOOP;
END $$;

-- Hacer que slug sea NOT NULL después de generar los valores
ALTER TABLE businesses
ALTER COLUMN slug SET NOT NULL;

-- Crear índice para búsquedas por slug
CREATE INDEX IF NOT EXISTS idx_businesses_slug ON businesses(slug);

COMMENT ON COLUMN businesses.slug IS 'URL amigable única para el negocio';
