-- Tabla para almacenar posiciones de productos por formulario
CREATE TABLE product_form_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  form_template_id UUID NOT NULL REFERENCES form_templates(id) ON DELETE CASCADE,
  order_index INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT unique_product_form UNIQUE(product_id, form_template_id)
);

-- Habilitar RLS y políticas similares a otras tablas (solo el dueño del negocio puede CRUD)
ALTER TABLE public.product_form_positions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their product form positions"
  ON public.product_form_positions FOR SELECT
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE tenant_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their product form positions"
  ON public.product_form_positions FOR INSERT
  WITH CHECK (
    business_id IN (
      SELECT id FROM businesses WHERE tenant_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their product form positions"
  ON public.product_form_positions FOR UPDATE
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE tenant_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their product form positions"
  ON public.product_form_positions FOR DELETE
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE tenant_id = auth.uid()
    )
  );

-- Índices
CREATE INDEX idx_product_form_positions_business_form ON public.product_form_positions(business_id, form_template_id);
CREATE INDEX idx_product_form_positions_product ON public.product_form_positions(product_id);

-- Trigger para updated_at
CREATE TRIGGER update_product_form_positions_updated_at
  BEFORE UPDATE ON public.product_form_positions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE public.product_form_positions IS 'Posiciones personalizadas de productos por formulario por negocio';
