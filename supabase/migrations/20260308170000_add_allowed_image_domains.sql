-- Agregar configuración de dominios permitidos para URLs de imágenes externas
-- Inicializar con image2url.com como dominio único en un array JSON

INSERT INTO system_settings (key, value, description)
VALUES (
  'allowed_image_domains',
  '["https://image2url.com"]'::jsonb,
  'Dominios permitidos para URLs externas de imágenes (como JSON array de strings, ej: ["https://image2url.com", "https://otro.com"])'
)
ON CONFLICT (key) DO NOTHING;
