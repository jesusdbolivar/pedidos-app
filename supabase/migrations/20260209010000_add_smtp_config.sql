-- Tabla para configuración SMTP por negocio
CREATE TABLE smtp_configs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  
  -- Configuración SMTP
  smtp_host VARCHAR(255) NOT NULL,
  smtp_port INTEGER NOT NULL DEFAULT 587,
  smtp_secure BOOLEAN DEFAULT false, -- true para SSL (465), false para TLS (587)
  smtp_user VARCHAR(255) NOT NULL,
  smtp_password TEXT NOT NULL, -- Encriptado
  smtp_from_email VARCHAR(255) NOT NULL,
  smtp_from_name VARCHAR(255),
  
  -- Estado
  is_active BOOLEAN DEFAULT true,
  is_verified BOOLEAN DEFAULT false, -- Si se verificó que funciona
  last_test_at TIMESTAMP WITH TIME ZONE,
  last_error TEXT,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraint: solo una config activa por negocio
  CONSTRAINT unique_business_smtp UNIQUE(business_id)
);

-- RLS Policies
ALTER TABLE smtp_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their business SMTP configs"
  ON smtp_configs FOR SELECT
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE tenant_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their business SMTP configs"
  ON smtp_configs FOR INSERT
  WITH CHECK (
    business_id IN (
      SELECT id FROM businesses WHERE tenant_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their business SMTP configs"
  ON smtp_configs FOR UPDATE
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE tenant_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their business SMTP configs"
  ON smtp_configs FOR DELETE
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE tenant_id = auth.uid()
    )
  );

-- Índices
CREATE INDEX idx_smtp_configs_business_id ON smtp_configs(business_id);
CREATE INDEX idx_smtp_configs_active ON smtp_configs(is_active) WHERE is_active = true;

-- Trigger para updated_at
CREATE TRIGGER update_smtp_configs_updated_at
  BEFORE UPDATE ON smtp_configs
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Comentarios
COMMENT ON TABLE smtp_configs IS 'Configuración SMTP personalizada por negocio';
COMMENT ON COLUMN smtp_configs.smtp_password IS 'Contraseña encriptada del servidor SMTP';
COMMENT ON COLUMN smtp_configs.is_verified IS 'Indica si la configuración fue probada exitosamente';
