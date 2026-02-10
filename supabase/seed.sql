-- ============================================
-- DATOS DE PRUEBA (SEED)
-- ============================================

-- Insertar un tenant de prueba
INSERT INTO public.tenants (id, email, name) VALUES
('00000000-0000-0000-0000-000000000001', 'demo@pedidos-app.com', 'Empresa Demo');

-- Insertar un negocio de prueba
INSERT INTO public.businesses (id, tenant_id, name, slug, description) VALUES
('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000001', 'Panadería Demo', 'panaderia-demo', 'Panadería artesanal con productos frescos');

-- Insertar productos de prueba
INSERT INTO public.products (business_id, name, description, price_normal, price_wholesale, wholesale_min_quantity, is_active) VALUES
('00000000-0000-0000-0000-000000000010', 'Pan Integral', 'Pan integral de harina de trigo', 3.50, 3.00, 10, true),
('00000000-0000-0000-0000-000000000010', 'Croissant', 'Croissant de mantequilla francés', 4.00, 3.50, 12, true),
('00000000-0000-0000-0000-000000000010', 'Baguette', 'Baguette tradicional', 2.50, 2.00, 15, true),
('00000000-0000-0000-0000-000000000010', 'Pan de Molde', 'Pan de molde blanco', 5.00, 4.50, 8, true),
('00000000-0000-0000-0000-000000000010', 'Galletas Caseras', 'Pack de 6 galletas caseras', 6.50, 6.00, 10, true);

-- Insertar un formulario de ejemplo (tipo normal)
INSERT INTO public.form_templates (id, business_id, name, type, slug, delivery_min_hours, delivery_time_slots, is_active) VALUES
('00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000010', 'Pedido Regular', 'normal', 'pedido-regular-demo', 72, '[{"start": "07:00", "end": "11:00"}, {"start": "14:00", "end": "19:00"}]'::jsonb, true);

-- Insertar campos para el formulario
INSERT INTO public.form_fields (form_template_id, section_name, field_type, field_label, field_name, is_required, order_index, placeholder) VALUES
('00000000-0000-0000-0000-000000000020', 'Datos de Contacto', 'text', 'Nombre Completo', 'nombre', true, 1, 'Ingrese su nombre completo'),
('00000000-0000-0000-0000-000000000020', 'Datos de Contacto', 'email', 'Correo Electrónico', 'email', true, 2, 'ejemplo@correo.com'),
('00000000-0000-0000-0000-000000000020', 'Datos de Contacto', 'text', 'Teléfono', 'telefono', true, 3, '+1234567890'),
('00000000-0000-0000-0000-000000000020', 'Datos de Entrega', 'textarea', 'Dirección de Entrega', 'direccion', true, 4, 'Calle, número, piso, etc.'),
('00000000-0000-0000-0000-000000000020', 'Datos de Entrega', 'datetime-local', 'Fecha y Hora de Entrega', 'fecha_entrega', true, 5, null),
('00000000-0000-0000-0000-000000000020', 'Pago', 'file', 'Comprobante de Pago', 'comprobante', false, 6, null),
('00000000-0000-0000-0000-000000000020', 'Información Adicional', 'textarea', 'Comentarios o Instrucciones Especiales', 'comentarios', false, 7, 'Indique cualquier instrucción especial');

-- Insertar configuración de notificaciones para el tenant
INSERT INTO public.notification_settings (tenant_id, email_enabled) VALUES
('00000000-0000-0000-0000-000000000001', true);
