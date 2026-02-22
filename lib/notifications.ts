import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'

interface NotificationData {
  businessId: string
  orderNumber: string
  customerName: string
  totalAmount: number
  deliveryDate: string
  deliveryDateRaw?: string
  deliveryDateType?: 'date' | 'datetime'
  products: Array<{ name: string; quantity: number }>
  contact?: {
    nombre: string
    whatsapp: string
    direccion: string
    requiere_domicilio: boolean
    email?: string | null
  }
  costs?: {
    subtotal: number
    delivery_cost: number
    total: number
  }
  observaciones?: string
  paymentProofUrl?: string | null
  whatsappMessageTemplate?: string | null
}

// Crear cliente admin para leer configuraciones protegidas
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Configurar VAPID si está disponible
if (process.env.WEB_PUSH_VAPID_PUBLIC && process.env.WEB_PUSH_VAPID_PRIVATE) {
  try {
    webpush.setVapidDetails(
      process.env.WEB_PUSH_VAPID_SUBJECT || 'mailto:admin@example.com',
      process.env.WEB_PUSH_VAPID_PUBLIC,
      process.env.WEB_PUSH_VAPID_PRIVATE
    )
  } catch (e) {
    console.error('Error configurando VAPID:', e)
  }
}

export async function sendWebPushNotification(data: NotificationData) {
  // Leer suscripciones para el business
  try {
    // Obtener información del negocio (nombre y tenant_id)
    const { data: business } = await supabaseAdmin
      .from('businesses')
      .select('id, name, tenant_id')
      .eq('id', data.businessId)
      .single()

    if (!business) return { success: false, error: 'Negocio no encontrado' }

    // Leer suscripciones a nivel tenant (global para usuarios del tenant)
    const { data: subs } = await supabaseAdmin
      .from('web_push_subscriptions')
      .select('*')
      .eq('tenant_id', business.tenant_id)

    if (!subs || subs.length === 0) return { success: false, error: 'No subscriptions' }

    const payload = {
      title: `Nuevo pedido en ${business.name} #${data.orderNumber}`,
      body: `${data.customerName} • ${data.products.map(p => `${p.quantity}x ${p.name}`).join(', ')} • $${data.totalAmount.toLocaleString('es-CO')}`,
      data: { orderNumber: data.orderNumber, url: `${process.env.NEXT_PUBLIC_APP_URL || '/'}/track/${data.orderNumber}`, businessName: business.name },
    }

    const results = await Promise.all(subs.map((s: any) => {
      let keys = s.keys
      // keys might be stored as string in some setups
      if (typeof keys === 'string') {
        try { keys = JSON.parse(keys) } catch (e) { keys = keys }
      }
      const subscription = {
        endpoint: s.endpoint,
        keys,
      }
      return webpush.sendNotification(subscription, JSON.stringify(payload)).catch((err: any) => ({ error: err?.message || err }))
    }))

    return { success: true, results }
  } catch (e) {
    console.error('Error enviando web push:', e)
    return { success: false, error: e instanceof Error ? e.message : 'Error' }
  }
}

export async function sendTelegramNotification(data: NotificationData) {
  // Obtener el tenant_id desde el business_id usando admin client
  const { data: business } = await supabaseAdmin
    .from('businesses')
    .select('tenant_id, name')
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

  // Priorizar configuración por negocio; fallback a tenant
  let { data: settings } = await supabaseAdmin
    .from('notification_settings')
    .select('telegram_enabled, telegram_bot_token, telegram_chat_id, business_id, tenant_id')
    .eq('business_id', data.businessId)
    .single()

  if (!settings) {
    const res = await supabaseAdmin
      .from('notification_settings')
      .select('telegram_enabled, telegram_bot_token, telegram_chat_id, business_id, tenant_id')
      .eq('tenant_id', business.tenant_id)
      .single()

    settings = res.data
  }

  if (!settings?.telegram_enabled || !settings.telegram_bot_token || !settings.telegram_chat_id) {
    return { success: false, error: 'Telegram no configurado' }
  }

  // Calcular total de unidades
  const totalUnidades = data.products.reduce((acc, p) => acc + p.quantity, 0)
  
  // Formatear lista de productos
  const productosDetalle = data.products.map(p => 
    `• ${p.name} x${p.quantity}`
  ).join('\n')
  
  // Determinar si requiere domicilio
  const domicilio = data.contact?.requiere_domicilio ? 'Sí' : 'No'
  
  // Formatear el total con separadores de miles
  const totalFormateado = data.totalAmount.toLocaleString('es-CO')
  
  // Crear enlace de WhatsApp con mensaje personalizado
  let whatsappLink = ''
  if (data.contact?.whatsapp) {
    const messageTemplate = (data.whatsappMessageTemplate && data.whatsappMessageTemplate.trim()) || 
      'Hola {customer_name}, \n\nTe contactamos sobre tu pedido #{order_number} programado para el {delivery_date}.\n\nPuedes ver el estado de tu pedido aquí: {tracking_link}\n\n¿Tienes alguna pregunta?'
    
    const trackingLink = `${process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://example.com'}/track/${data.orderNumber}`
    
    const whatsappMessage = messageTemplate
      .replace(/{customer_name}/g, data.customerName)
      .replace(/{order_number}/g, data.orderNumber)
      .replace(/{delivery_date}/g, data.deliveryDateType === 'date'
        ? new Date(data.deliveryDateRaw || data.deliveryDate).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
        : new Date(data.deliveryDateRaw || data.deliveryDate).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' }) + ' a las ' + new Date(data.deliveryDateRaw || data.deliveryDate).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true })
      )
      .replace(/{tracking_link}/g, trackingLink)
    
    const encodedMessage = encodeURIComponent(whatsappMessage)
    const cleanWhatsapp = data.contact.whatsapp.replace(/\D/g, '')
    whatsappLink = `[WhatsApp: ${data.contact.whatsapp}](https://wa.me/57${cleanWhatsapp}?text=${encodedMessage})`
  }
  
  const message = `
🛍️ *NUEVO PEDIDO en ${business.name}* 🛍️

🏷️ *Negocio:* ${business.name}

👤 *Cliente:* ${data.customerName}
${data.contact ? `📱 ${whatsappLink || `*WhatsApp:* ${data.contact.whatsapp}`} 
${data.contact.email ? `✉️ *Email:* ${data.contact.email}
` : ''}📍 *Dirección:* ${data.contact.direccion}
` : ''}📅 *Fecha de entrega:* ${data.deliveryDate}
🚚 *Domicilio:* ${domicilio}
${data.observaciones ? `📝 *Observaciones:* ${data.observaciones}` : ''}
${data.paymentProofUrl ? `📎 *Comprobante de pago:* [Ver archivo](${data.paymentProofUrl})` : ''}

━━━━━━━━━━━━━━━━━━
📦 *Detalle del pedido:*
${productosDetalle}
📊 *Total unidades:* ${totalUnidades}
💰 *Total a pagar:* $${totalFormateado}
━━━━━━━━━━━━━━━━━━
📋 *Pedido #${data.orderNumber}*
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
    .select('tenant_id, name')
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

  // Priorizar configuración por negocio; fallback a tenant
  let { data: settings } = await supabaseAdmin
    .from('notification_settings')
    .select('google_chat_enabled, google_chat_webhook_url, business_id, tenant_id')
    .eq('business_id', data.businessId)
    .single()

  if (!settings) {
    const res = await supabaseAdmin
      .from('notification_settings')
      .select('google_chat_enabled, google_chat_webhook_url, business_id, tenant_id')
      .eq('tenant_id', business.tenant_id)
      .single()

    settings = res.data
  }

  if (!settings?.google_chat_enabled || !settings.google_chat_webhook_url) {
    return { success: false, error: 'Google Chat no configurado' }
  }

  // Calcular total de unidades
  const totalUnidades = data.products.reduce((acc, p) => acc + p.quantity, 0)
  const totalFormateado = data.totalAmount.toLocaleString('es-CO')
  const domicilio = data.contact?.requiere_domicilio ? 'Sí' : 'No'
  
  // Construir enlace de WhatsApp
  let whatsappHtml = ''
  if (data.contact?.whatsapp) {
    const messageTemplate = (data.whatsappMessageTemplate && data.whatsappMessageTemplate.trim()) || 
      'Hola {customer_name}, \n\nTe contactamos sobre tu pedido #{order_number} programado para el {delivery_date}.\n\nPuedes ver el estado de tu pedido aquí: {tracking_link}\n\n¿Tienes alguna pregunta?'
    
    const trackingLink = `${process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://example.com'}/track/${data.orderNumber}`
    
    const whatsappMessage = messageTemplate
      .replace(/{customer_name}/g, data.customerName)
      .replace(/{order_number}/g, data.orderNumber)
      .replace(/{delivery_date}/g, data.deliveryDateType === 'date'
        ? new Date(data.deliveryDateRaw || data.deliveryDate).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
        : new Date(data.deliveryDateRaw || data.deliveryDate).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' }) + ' a las ' + new Date(data.deliveryDateRaw || data.deliveryDate).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true })
      )
      .replace(/{tracking_link}/g, trackingLink)
    
    const encodedMessage = encodeURIComponent(whatsappMessage)
    const cleanWhatsapp = data.contact.whatsapp.replace(/\D/g, '')
    whatsappHtml = `<a href="https://wa.me/57${cleanWhatsapp}?text=${encodedMessage}">${data.contact.whatsapp}</a>`
  }
  
  // Construir mensaje HTML para Google Chat (usando formato similar a Telegram)
  const productosHtml = data.products.map(p => 
    `• ${p.name} x${p.quantity}`
  ).join('<br>')

  const mensajeHtml = `
🛍️ <b>NUEVO PEDIDO en ${business.name}</b> 🛍️<br>
<br>
<b>🏷️ Negocio:</b> ${business.name}<br>
<br>
👤 <b>Cliente:</b> ${data.customerName}<br>
${data.contact ? `📱 <b>WhatsApp:</b> ${whatsappHtml || data.contact.whatsapp}<br>
${data.contact.email ? `📧 <b>Email:</b> ${data.contact.email}<br>
` : ''}📍 <b>Dirección:</b> ${data.contact.direccion}<br>
` : ''}📅 <b>Fecha de entrega:</b> ${data.deliveryDate}<br>
🚚 <b>Domicilio:</b> ${domicilio}<br>
${data.observaciones ? `📝 <b>Observaciones:</b> ${data.observaciones}<br>` : ''}
${data.paymentProofUrl ? `📎 <a href="${data.paymentProofUrl}">Ver comprobante de pago</a><br>` : ''}
<br>
━━━━━━━━━━━━━━━━━━<br>
📦 <b>Detalle del pedido:</b><br>
${productosHtml}<br>
📊 <b>Total unidades:</b> ${totalUnidades}<br>
💰 <b>Total a pagar:</b> $${totalFormateado}<br>
━━━━━━━━━━━━━━━━━━<br>
📋 <b>Pedido #${data.orderNumber}</b>
  `.trim()

  const message = {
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
                textParagraph: {
                  text: mensajeHtml
                }
              }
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
    .select('tenant_id, name')
    .eq('id', data.businessId)
    .single()

  if (!business) {
    return { success: false, error: 'Negocio no encontrado' }
  }

  // Priorizar configuración por negocio; fallback a tenant
  let { data: settings } = await supabaseAdmin
    .from('notification_settings')
    .select('email_enabled, business_id, tenant_id')
    .eq('business_id', data.businessId)
    .single()

  if (!settings) {
    const res = await supabaseAdmin
      .from('notification_settings')
      .select('email_enabled, business_id, tenant_id')
      .eq('tenant_id', business.tenant_id)
      .single()

    settings = res.data
  }

  if (!settings?.email_enabled) {
    return { success: false, error: 'Email no configurado' }
  }

  // En producción, aquí se integraría con un servicio de email (SendGrid, Resend, etc.)
  // Por ahora retornamos éxito simulado
  

  return { success: true }
}

export async function sendAllNotifications(data: NotificationData) {
  const results = await Promise.allSettled([
    sendTelegramNotification(data),
    sendGoogleChatNotification(data),
    sendEmailNotification(data),
    sendWebPushNotification(data),
  ])

  return {
    telegram: results[0].status === 'fulfilled' ? results[0].value : { success: false, error: 'Error' },
    googleChat: results[1].status === 'fulfilled' ? results[1].value : { success: false, error: 'Error' },
    email: results[2].status === 'fulfilled' ? results[2].value : { success: false, error: 'Error' },
    webPush: results[3].status === 'fulfilled' ? results[3].value : { success: false, error: 'Error' },
  }
}
