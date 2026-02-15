-- Add delivery_date_type column to orders table
ALTER TABLE orders
ADD COLUMN delivery_date_type TEXT NOT NULL DEFAULT 'date'
CHECK (delivery_date_type IN ('date', 'datetime'));