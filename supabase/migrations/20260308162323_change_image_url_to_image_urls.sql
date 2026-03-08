-- Agregar nueva columna image_urls como text[]
ALTER TABLE products ADD COLUMN image_urls text[];

-- Migrar datos existentes: convertir image_url (text) a image_urls (text[])
UPDATE products
SET image_urls = ARRAY[image_url]
WHERE image_url IS NOT NULL;

-- Eliminar columna antigua
ALTER TABLE products DROP COLUMN image_url;
