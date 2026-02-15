-- Agregar el tipo 'select' al enum field_type
ALTER TYPE field_type ADD VALUE IF NOT EXISTS 'select';
