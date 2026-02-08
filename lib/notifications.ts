import { createClient } from '@/lib/supabase/server'

interface NotificationData {
  businessId: string
  orderNumber: string
  customerName: string
  totalAmount: number
  deliveryDate: string
  products: Array<{ name: string; quantity: number }>
}

export async function sendTelegramNotification(data: NotificationData) {
  const supabase = await createClient()

  // Obtener configuración de notificaciones
  const { data: settings } = await supabase
    .from('notification_settings')
    .select('telegram_enabled, telegram_bot_token, telegram_chat_id')
    .eq('business_id', data.businessId)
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
  const supabase = await createClient()

  const { data: settings } = await supabase
    .from('notification_settings')
    .select('gchat_enabled, gchat_webhook_url')
    .eq('business_id', data.businessId)
    .single()

  if (!settings?.gchat_enabled || !settings.gchat_webhook_url) {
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
    const response = await fetch(settings.gchat_webhook_url, {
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
  const supabase = await createClient()

  const { data: settings } = await supabase
    .from('notification_settings')
    .select('email_enabled, notification_email')
    .eq('business_id', data.businessId)
    .single()

  if (!settings?.email_enabled || !settings.notification_email) {
    return { success: false, error: 'Email no configurado' }
  }

  // En producción, aquí se integraría con un servicio de email (SendGrid, Resend, etc.)
  // Por ahora retornamos éxito simulado
  console.log('Enviando email a:', settings.notification_email)
  console.log('Pedido:', data)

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
