import type { OrderEmailData } from '@/types/smtp';

export function generateOrderConfirmationEmail(data: OrderEmailData): string {
  const {
    order,
    customer,
    products,
    costs,
    payment_proof_url,
    business,
    paymentMethod,
  } = data;

  // Formatear fecha
  const deliveryDate = order.delivery_date_type === 'date'
    ? new Date(order.delivery_date).toLocaleString('es-CO', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : new Date(order.delivery_date).toLocaleString('es-CO', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirmación de Pedido #${order.order_number}</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f4f4;">
  
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #f4f4f4; padding: 20px 0;">
    <tr>
      <td align="center">
        
        <!-- Contenedor principal -->
        <table cellpadding="0" cellspacing="0" border="0" width="600" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
          
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px 40px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 600;">
                ✅ Pedido Confirmado
              </h1>
              <p style="margin: 10px 0 0 0; color: #ffffff; font-size: 16px; opacity: 0.9;">
                ${business.name}
              </p>
            </td>
          </tr>

          <!-- Número de pedido -->
          <tr>
            <td style="padding: 30px 40px; text-align: center; background-color: #f8f9fa;">
              <p style="margin: 0; color: #666; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">
                Número de Pedido
              </p>
              <p style="margin: 8px 0 0 0; color: #333; font-size: 24px; font-weight: 700;">
                #${order.order_number}
              </p>
            </td>
          </tr>

          <!-- Mensaje de bienvenida -->
          <tr>
            <td style="padding: 30px 40px;">
              <p style="margin: 0; color: #333; font-size: 16px; line-height: 1.6;">
                Hola <strong>${customer.nombre}</strong>,
              </p>
              <p style="margin: 15px 0 0 0; color: #666; font-size: 15px; line-height: 1.6;">
                Gracias por tu pedido. A continuación encontrarás el resumen detallado:
              </p>
            </td>
          </tr>

          <!-- Productos -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <h2 style="margin: 0 0 20px 0; color: #333; font-size: 18px; font-weight: 600; border-bottom: 2px solid #667eea; padding-bottom: 10px;">
                📦 Productos
              </h2>
              
              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse: collapse;">
                ${products.map(product => `
                  <tr>
                    <td style="padding: 12px 0; border-bottom: 1px solid #eee;">
                      <p style="margin: 0; color: #333; font-size: 15px; font-weight: 500;">
                        ${product.name}
                      </p>
                      <p style="margin: 4px 0 0 0; color: #999; font-size: 13px;">
                        Cantidad: ${product.quantity} × $${product.unit_price.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </p>
                    </td>
                    <td align="right" style="padding: 12px 0; border-bottom: 1px solid #eee;">
                      <p style="margin: 0; color: #333; font-size: 15px; font-weight: 600;">
                        $${product.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </p>
                    </td>
                  </tr>
                `).join('')}
              </table>

              <!-- Totales -->
              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top: 20px;">
                <tr>
                  <td style="padding: 8px 0;">
                    <p style="margin: 0; color: #666; font-size: 15px;">Subtotal:</p>
                  </td>
                  <td align="right" style="padding: 8px 0;">
                    <p style="margin: 0; color: #666; font-size: 15px;">
                      $${costs.subtotal.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </p>
                  </td>
                </tr>
                
                ${costs.delivery_cost > 0 ? `
                  <tr>
                    <td style="padding: 8px 0;">
                      <p style="margin: 0; color: #666; font-size: 15px;">Domicilio:</p>
                    </td>
                    <td align="right" style="padding: 8px 0;">
                      <p style="margin: 0; color: #666; font-size: 15px;">
                        $${costs.delivery_cost.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </p>
                    </td>
                  </tr>
                  <!-- Nota costo variable para domicilio -->
                  <tr>
                    <td colspan="2" style="padding: 8px 0;">
                      <p style="margin: 0; color: #92400e; font-size: 14px; line-height: 1.6;">
                        <strong>Importante:</strong> El costo del envio puede variar según la zona de entrega, el horario u otras condiciones, nos pondremos en contacto contigo para confirmar.
                      </p>
                    </td>
                  </tr>
                ` : ''}

                <tr style="border-top: 2px solid #667eea;">
                  <td style="padding: 15px 0 0 0;">
                    <p style="margin: 0; color: #333; font-size: 18px; font-weight: 700;">Total:</p>
                  </td>
                  <td align="right" style="padding: 15px 0 0 0;">
                    <p style="margin: 0; color: #667eea; font-size: 20px; font-weight: 700;">
                      $${costs.total.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Información de entrega -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <h2 style="margin: 0 0 20px 0; color: #333; font-size: 18px; font-weight: 600; border-bottom: 2px solid #667eea; padding-bottom: 10px;">
                📍 Información de Entrega
              </h2>
              
              <table cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="padding: 10px 0;">
                    <p style="margin: 0; color: #999; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">
                      Fecha y Hora
                    </p>
                    <p style="margin: 5px 0 0 0; color: #333; font-size: 15px; font-weight: 500;">
                      ${deliveryDate}
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 10px 0;">
                    <p style="margin: 0; color: #999; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">
                      Dirección
                    </p>
                    <p style="margin: 5px 0 0 0; color: #333; font-size: 15px; font-weight: 500;">
                      ${customer.direccion}
                    </p>
                  </td>
                </tr>
                ${paymentMethod ? `
                <tr>
                  <td style="padding: 10px 0;">
                    <p style="margin: 0; color: #999; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">
                      Forma de pago
                    </p>
                    <p style="margin: 5px 0 0 0; color: #333; font-size: 15px; font-weight: 500;">
                      ${paymentMethod}
                    </p>
                  </td>
                </tr>
                ` : ''}
                <tr>
                  <td style="padding: 10px 0;">
                    <p style="margin: 0; color: #999; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">
                      WhatsApp
                    </p>
                    <p style="margin: 5px 0 0 0; color: #333; font-size: 15px; font-weight: 500;">
                      ${customer.whatsapp}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${data.observaciones ? `
            <!-- Observaciones -->
            <tr>
              <td style="padding: 0 40px 30px 40px;">
                <h2 style="margin: 0 0 20px 0; color: #333; font-size: 18px; font-weight: 600; border-bottom: 2px solid #667eea; padding-bottom: 10px;">
                  📝 Observaciones
                </h2>
                <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 20px; border-radius: 4px;">
                  <p style="margin: 0; color: #78350f; font-size: 14px; line-height: 1.6; white-space: pre-line; word-break: break-word;">
                    ${data.observaciones}
                  </p>
                </div>
              </td>
            </tr>
          ` : ''}

          ${payment_proof_url ? `
            <!-- Comprobante de pago -->
            <tr>
              <td style="padding: 0 40px 30px 40px;">
                <div style="background-color: #f0f9ff; border-left: 4px solid #3b82f6; padding: 20px; border-radius: 4px;">
                  <p style="margin: 0; color: #1e40af; font-size: 15px; font-weight: 600;">
                    💳 Comprobante de Pago
                  </p>
                  <p style="margin: 10px 0 15px 0; color: #64748b; font-size: 14px; line-height: 1.5;">
                    Has adjuntado un comprobante de pago. Puedes verlo en el siguiente enlace:
                  </p>
                  <a href="${payment_proof_url}" 
                     target="_blank"
                     style="display: inline-block; background-color: #3b82f6; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-size: 14px; font-weight: 600;">
                    Ver Comprobante
                  </a>
                </div>
              </td>
            </tr>
          ` : ''}

          <!-- Nota importante -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 20px; border-radius: 4px;">
                <p style="margin: 0; color: #92400e; font-size: 14px; line-height: 1.6;">
                  <strong>📌 Nota importante:</strong> Nos pondremos en contacto contigo para confirmar tu pedido y coordinar los detalles finales de la entrega.
                </p>
              </div>
            </td>
          </tr>

          <!-- Tracking Link -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <div style="background-color: #f0f9ff; border: 2px solid #3b82f6; padding: 20px; border-radius: 8px; text-align: center;">
                <p style="margin: 0 0 15px 0; color: #1e40af; font-size: 16px; font-weight: 600;">
                  📦 Rastrea tu Pedido
                </p>
                <p style="margin: 0 0 15px 0; color: #64748b; font-size: 14px; line-height: 1.5;">
                  Puedes seguir el estado de tu pedido en tiempo real haciendo clic en el siguiente botón:
                </p>
                <a href="${process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://example.com'}/track/${order.order_number}" 
                   target="_blank"
                   style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600; box-shadow: 0 4px 6px rgba(102, 126, 234, 0.3);">
                  Ver Estado del Pedido
                </a>
                <p style="margin: 15px 0 0 0; color: #94a3b8; font-size: 12px;">
                  O copia este enlace: ${process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://example.com'}/track/${order.order_number}
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 30px 40px; background-color: #f8f9fa; text-align: center; border-top: 1px solid #eee;">
              <p style="margin: 0 0 10px 0; color: #333; font-size: 16px; font-weight: 600;">
                ${business.name}
              </p>
              ${business.contact_email || business.contact_phone ? `
                <p style="margin: 0; color: #666; font-size: 14px;">
                  ${business.contact_email ? `📧 ${business.contact_email}` : ''}
                  ${business.contact_email && business.contact_phone ? ' • ' : ''}
                  ${business.contact_phone ? `📱 ${business.contact_phone}` : ''}
                </p>
              ` : `
                <p style="margin: 0; color: #999; font-size: 13px; font-style: italic;">
                  💡 Tip: Configura el email y teléfono de contacto de tu negocio en la sección "Editar Negocio" para que aparezcan aquí
                </p>
              `}
              <p style="margin: 15px 0 0 0; color: #999; font-size: 12px;">
                Este es un email automático. Por favor no respondas a este mensaje.
              </p>
            </td>
          </tr>

        </table>
        
      </td>
    </tr>
  </table>

</body>
</html>
  `;
}
