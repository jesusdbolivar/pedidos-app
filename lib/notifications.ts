import { createClient } from '@supabase/supabase-js'

interface NotificationData {
  businessId: string
  orderNumber: string
  customerName: string
  totalAmount: number
  deliveryDate: string
  products: Array<{ name: string; quantity: number }>
}

// Crear cliente admin para leer configuraciones protegidas
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function sendTelegramNotification(data: NotificationData) {
  // Obtener el tenant_id desde el business_id usando admin client
  const { data: business } = await supabaseAdmin
    .from('businesses')
    .select('tenant_id')
    .eq('id', data.businessId)
    .single()

  if (!business) {
    return { success: false, error: 'Negocio no encontrado' }
  }

  // Verificar feature flags
  const { data: features } = await supabaseAdmin
    .from('feature_flags')
    .select('feature_telegram_notifications')
    .eq('tenant_id', business.tenant_id)
    .single()

  if (!features?.feature_telegram_notifications) {
    return { success: false, error: 'Notificaciones de Telegram no habilitadas en el plan' }
  }

  // Obtener configuración de notificaciones
  const { data: settings } = await supabaseAdmin
    .from('notification_settings')
    .select('telegram_enabled, telegram_bot_token, telegram_chat_id')
    .eq('tenant_id', business.tenant_id)
    .single()

  if (!settings?.telegram_enabled || !settings.telegram_bot_token || !settings.telegram_chat_id) {
    return { success: false, error: 'Telegram no configurado' }
  }

  const message = `
🛍️ *¡Nuevo Pedido Recibido!*

📋 *Pedido:* #${data.orderNumber}
👤 *Cliente:* ${data.customerName}
💰 *Total:* $${data.totalAmount.toFixed(2)}
📅 *Entrega:* ${data.deliveryDate}

*Productos:*
${data.products.map(p => `• ${p.name} x${p.quantity}`).join('\n')}
  `.trim()

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${settings.telegram_bot_token}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: settings.telegram_chat_id,
          text: message,
          parse_mode: 'Markdown',
        }),
      }
    )

    if (!response.ok) {
      throw new Error('Error al enviar mensaje de Telegram')
    }

    return { success: true }
  } catch (error) {
    console.error('Error Telegram:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

export async function sendGoogleChatNotification(data: NotificationData) {
  // Obtener el tenant_id desde el business_id usando admin client
  const { data: business } = await supabaseAdmin
    .from('businesses')
    .select('tenant_id')
    .eq('id', data.businessId)
    .single()

  if (!business) {
    return { success: false, error: 'Negocio no encontrado' }
  }

  // Verificar feature flags
  const { data: features } = await supabaseAdmin
    .from('feature_flags')
    .select('feature_google_chat_notifications')
    .eq('tenant_id', business.tenant_id)
    .single()

  if (!features?.feature_google_chat_notifications) {
      return { success: false, error: 'Notificaciones de Google Chat no habilitadas en el plan' }
  }

  const { data: settings } = await supabaseAdmin
    .from('notification_settings')
    .select('google_chat_enabled, google_chat_webhook_url')
    .eq('tenant_id', business.tenant_id)
    .single()

  if (!settings?.google_chat_enabled || !settings.google_chat_webhook_url) {
    return { success: false, error: 'Google Chat no configurado' }
  }

  const message = {
    text: `🛍️ ¡Nuevo Pedido Recibido!`,
    cards: [
      {
        header: {
          title: `Pedido #${data.orderNumber}`,
          subtitle: data.customerName,
        },
        sections: [
          {
            widgets: [
              {
                keyValue: {
                  topLabel: 'Total',
                  content: `$${data.totalAmount.toFixed(2)}`,
                },
              },
              {
                keyValue: {
                  topLabel: 'Fecha de Entrega',
                  content: data.deliveryDate,
                },
              },
              {
                textParagraph: {
                  text: `<b>Productos:</b><br>${data.products.map(p => `• ${p.name} x${p.quantity}`).join('<br>')}`,
                },
              },
            ],
          },
        ],
      },
    ],
  }

  try {
    const response = await fetch(settings.google_chat_webhook_url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    })

    if (!response.ok) {
      throw new Error('Error al enviar mensaje de Google Chat')
    }

    return { success: true }
  } catch (error) {
    console.error('Error Google Chat:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Error desconocido' }
  }
}

export async function sendEmailNotification(data: NotificationData) {
  // Obtener el tenant_id desde el business_id
  const { data: business } = await supabaseAdmin
    .from('businesses')
    .select('tenant_id')
    .eq('id', data.businessId)
    .single()

  if (!business) {
    return { success: false, error: 'Negocio no encontrado' }
  }

  const { data: settings } = await supabaseAdmin
    .from('notification_settings')
    .select('email_enabled')
    .eq('tenant_id', business.tenant_id)
    .single()

  if (!settings?.email_enabled) {
    return { success: false, error: 'Email no configurado' }
  }

  // En producción, aquí se integraría con un servicio de email (SendGrid, Resend, etc.)
  // Por ahora retornamos éxito simulado
  console.log('Enviando email - Pedido:', data)

  return { success: true }
}

export async function sendAllNotifications(data: NotificationData) {
  const results = await Promise.allSettled([
    sendTelegramNotification(data),
    sendGoogleChatNotification(data),
    sendEmailNotification(data),
  ])

  return {
    telegram: results[0].status === 'fulfilled' ? results[0].value : { success: false, error: 'Error' },
    googleChat: results[1].status === 'fulfilled' ? results[1].value : { success: false, error: 'Error' },
    email: results[2].status === 'fulfilled' ? results[2].value : { success: false, error: 'Error' },
  }
}
