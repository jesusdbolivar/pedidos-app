-- Add status column to tenants table
DO $$ BEGIN
  CREATE TYPE tenant_status AS ENUM ('active', 'suspended', 'inactive');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE tenants 
ADD COLUMN IF NOT EXISTS status tenant_status DEFAULT 'active' NOT NULL;

-- Set all existing tenants to active
UPDATE tenants SET status = 'active' WHERE status IS NULL;

CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants(status);
