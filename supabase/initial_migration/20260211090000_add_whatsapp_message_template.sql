-- Add whatsapp_message_template column to form_templates table
ALTER TABLE form_templates 
ADD COLUMN whatsapp_message_template TEXT DEFAULT 'Hola {customer_name}, es sobre tu pedido #{order_number} del {delivery_date}';

COMMENT ON COLUMN form_templates.whatsapp_message_template IS 'Template para el mensaje de WhatsApp. Variables disponibles: {customer_name}, {order_number}, {delivery_date}';
