-- Add delivery_date_type column to form_templates table
ALTER TABLE form_templates
ADD COLUMN delivery_date_type TEXT NOT NULL DEFAULT 'date'
CHECK (delivery_date_type IN ('date', 'datetime'));