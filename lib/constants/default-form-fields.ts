export const DEFAULT_CONTACT_SECTION = {
  id: 'contact-section',
  section_name: 'Información de Contacto',
  is_locked: true,
  order_index: 0,
  fields: [
    {
      id: 'contact-nombre',
      field_type: 'text' as const,
      field_label: 'Nombre Completo',
      field_name: 'contact_nombre',
      is_required: true,
      order_index: 1,
      placeholder: 'Ej: Juan Pérez',
      validation_rules: {
        minLength: 3
      },
      is_locked: true
    },
    {
      id: 'contact-whatsapp',
      field_type: 'text' as const,
      field_label: 'Número de WhatsApp',
      field_name: 'contact_whatsapp',
      is_required: true,
      order_index: 2,
      placeholder: '3001234567',
      validation_rules: {
        pattern: '^3[0-9]{9}$',
        message: 'El número debe empezar por 3 y tener exactamente 10 dígitos'
      },
      is_locked: true
    },
    {
      id: 'contact-direccion',
      field_type: 'text' as const,
      field_label: 'Dirección de Entrega',
      field_name: 'contact_direccion',
      is_required: true,
      order_index: 3,
      placeholder: 'Calle 123 #45-67, Apto 101',
      is_locked: true
    },
    {
      id: 'contact-tipo-evento',
      field_type: 'select' as const,
      field_label: 'Tipo de Evento',
      field_name: 'contact_tipo_evento',
      is_required: true,
      order_index: 4,
      validation_rules: {
        options: [
          { value: 'cumpleanos', label: 'Cumpleaños' },
          { value: 'reuniones_familiares', label: 'Reuniones familiares' },
          { value: 'eventos_corporativos', label: 'Eventos corporativos' },
          { value: 'ventas_negocio', label: 'Ventas para negocio' },
          { value: 'otros', label: 'Otros' }
        ]
      },
      is_locked: true
    },
    {
      id: 'contact-fecha-entrega',
      field_type: 'datetime-local' as const,
      field_label: 'Fecha y Hora de Entrega',
      field_name: 'contact_fecha_entrega',
      is_required: true,
      order_index: 5,
      placeholder: '',
      validation_rules: {
        isDynamic: true
      },
      is_locked: true
    },
    {
      id: 'contact-requiere-domicilio',
      field_type: 'select' as const,
      field_label: '¿Requiere Domicilio?',
      field_name: 'contact_requiere_domicilio',
      is_required: true,
      order_index: 6,
      validation_rules: {
        options: [
          { value: 'No', label: 'No, lo recojo' },
          { value: 'Si', label: 'Sí, por favor' }
        ],
        affectsCost: true
      },
      is_locked: true
    },
    {
      id: 'contact-enviar-correo',
      field_type: 'select' as const,
      field_label: '¿Desea recibir resumen por correo?',
      field_name: 'contact_enviar_correo',
      is_required: false,
      order_index: 7,
      validation_rules: {
        options: [
          { value: 'No', label: 'No, gracias' },
          { value: 'Si', label: 'Sí, por favor' }
        ],
        conditionalField: 'contact-email'
      },
      is_locked: true
    },
    {
      id: 'contact-email',
      field_type: 'email' as const,
      field_label: 'Correo Electrónico',
      field_name: 'contact_email',
      is_required: false,
      order_index: 8,
      placeholder: 'ejemplo@correo.com',
      validation_rules: {
        conditionalRequired: 'contact_enviar_correo',
        pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
        message: 'Ingrese un correo electrónico válido'
      },
      is_locked: true,
      is_conditional: true
    }
  ]
} as const;

// Tipos TypeScript
export type DefaultContactField = typeof DEFAULT_CONTACT_SECTION.fields[number];
export type ContactSectionData = typeof DEFAULT_CONTACT_SECTION;
