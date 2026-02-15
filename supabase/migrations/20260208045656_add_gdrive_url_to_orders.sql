-- Add gdrive_file_url column to orders table
ALTER TABLE orders ADD COLUMN IF NOT EXISTS gdrive_file_url TEXT;

COMMENT ON COLUMN orders.gdrive_file_url IS 'URL del comprobante de pago en Google Drive';
