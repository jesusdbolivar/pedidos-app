import { SupabaseClient, createClient } from '@supabase/supabase-js'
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
  paymentMethod?: string | null
  // internal flags for threshold alerts
  thresholdAlert?: boolean
  remainingOrders?: number
  threshold?: number
}

let _supabaseAdmin: SupabaseClient | null = null
let _webPushConfigured = false

function getSupabaseAdmin() {
  if (_supabaseAdmin) return _supabaseAdmin

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing Supabase admin env vars: NEXT_PUBLIC_SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY')
  }

  _supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)
  return _supabaseAdmin
}

function ensureWebPushConfigured() {
  if (_webPushConfigured) return

  if (process.env.WEB_PUSH_VAPID_PUBLIC && process.env.WEB_PUSH_VAPID_PRIVATE) {
    try {
      webpush.setVapidDetails(
        process.env.WEB_PUSH_VAPID_SUBJECT || 'mailto:admin@example.com',
        process.env.WEB_PUSH_VAPID_PUBLIC,
        process.env.WEB_PUSH_VAPID_PRIVATE
      )
      _webPushConfigured = true
    } catch (_e) {
      console.error('Error configurando VAPID:', _e)
    }
  }
}

export async function sendWebPushNotification(data: NotificationData) {
  // Leer suscripciones para el business
  try {
    const supabaseAdmin = getSupabaseAdmin()
    ensureWebPushConfigured()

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
      title: data.thresholdAlert ? `Alerta: quedan ${data.remainingOrders} pedidos` : `Nuevo pedido en ${business.name} #${data.orderNumber}`,
      body: data.thresholdAlert ? `Quedan ${data.remainingOrders} pedidos disponibles (umbral: ${data.threshold}).` : `${data.customerName} • ${data.products.map(p => `${p.quantity}x ${p.name}`).join(', ')} • $${data.totalAmount.toLocaleString('es-CO')}`,
      data: { orderNumber: data.orderNumber, url: `${process.env.NEXT_PUBLIC_APP_URL || '/'}/track/${data.orderNumber}`, businessName: business.name },
    }

    const results = await Promise.all(subs.map((s: any) => {
      let keys = s.keys
      // keys might be stored as string in some setups
      if (typeof keys === 'string') {
        try { keys = JSON.parse(keys) } catch (_e) { keys = keys }
      }
      const subscription = {
        endpoint: s.endpoint,
        keys,
      }
      return webpush.sendNotification(subscription, JSON.stringify(payload)).catch((err: any) => ({ error: err?.message || err }))
    }))

    return { success: true, results }
  } catch (_e) {
    console.error('Error enviando web push:', _e)
    return { success: false, error: _e instanceof Error ? _e.message : 'Error' }
  }
}

export async function sendTelegramNotification(data: NotificationData) {
  const supabaseAdmin = getSupabaseAdmin()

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

  // parse chat ids (allow comma-separated list)
  const chatIds: string[] = settings.telegram_chat_id
    .split(',')
    .map((id: string) => id.trim())
    .filter(Boolean);

  if (chatIds.length === 0) {
    return { success: false, error: 'Telegram no configurado (sin chat id válido)' }
  }

  // Si es una alerta de umbral, enviar mensaje más corto y específico
  if (data.thresholdAlert) {
    const remaining = data.remainingOrders ?? ''
    const threshold = data.threshold ?? ''
    const alertMessage = `⚠️ *ALERTA DE UMBRAL*: Quedan *${remaining}* pedidos disponibles (umbral: ${threshold}). Revisar límites de plan.`

    try {
      // send alert to all configured chat ids
      await Promise.all(chatIds.map((chat: string) =>
        fetch(`https://api.telegram.org/bot${settings.telegram_bot_token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chat, text: alertMessage, parse_mode: 'Markdown' }),
        }).then(res => {
          if (!res.ok) throw new Error('Error al enviar alerta de Telegram')
        })
      ))

      return { success: true }
    } catch (_error) {
      console.error('Error Telegram (alert):', _error)
      return { success: false, error: _error instanceof Error ? _error.message : 'Error' }
    }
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
  // Enlace de seguimiento público
  const trackingLink = `${process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://example.com'}/track/${data.orderNumber}`
  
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
${data.paymentMethod ? `\n💳 *Método de pago:* ${data.paymentMethod}` : ''}

━━━━━━━━━━━━━━━━━━
📦 *Detalle del pedido:*
${productosDetalle}
📊 *Total unidades:* ${totalUnidades}
💰 *Total a pagar:* $${totalFormateado}
━━━━━━━━━━━━━━━━━━
📋 [Pedido #${data.orderNumber}](${trackingLink})
  `.trim()

  try {
    // dispatch to every chat id individually
    await Promise.all(chatIds.map((chat: string) =>
      fetch(`https://api.telegram.org/bot${settings.telegram_bot_token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chat, text: message, parse_mode: 'Markdown' }),
      }).then(res => {
        if (!res.ok) throw new Error('Error al enviar mensaje de Telegram')
      })
    ))

    return { success: true }
  } catch (_error) {
    console.error('Error Telegram:', _error)
    return { success: false, error: _error instanceof Error ? _error.message : 'Error desconocido' }
  }
}

export async function sendGoogleChatNotification(data: NotificationData) {
  const supabaseAdmin = getSupabaseAdmin()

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

  // Si es alerta de umbral enviar mensaje más corto
  if (data.thresholdAlert) {
    const remaining = data.remainingOrders ?? ''
    const threshold = data.threshold ?? ''
    const mensajeHtml = `<b>⚠️ ALERTA DE UMBRAL</b><br>Quedan <b>${remaining}</b> pedidos disponibles (umbral: ${threshold}).`
    const message = {
      cards: [
        {
          header: { title: 'Alerta de Umbral', subtitle: `Quedan ${remaining} pedidos` },
          sections: [
            {
              widgets: [
                { textParagraph: { text: mensajeHtml } }
              ]
            }
          ]
        }
      ],
    }

    try {
      const response = await fetch(settings.google_chat_webhook_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message),
      })

      if (!response.ok) throw new Error('Error al enviar alerta de Google Chat')
      return { success: true }
    } catch (_error) {
      console.error('Error Google Chat (alert):', _error)
      return { success: false, error: _error instanceof Error ? _error.message : 'Error' }
    }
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
  
  const trackingLink = `${process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://example.com'}/track/${data.orderNumber}`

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
${data.paymentMethod ? `<br><b>💳 Forma de pago:</b> ${data.paymentMethod}<br>` : ''}
<br>
━━━━━━━━━━━━━━━━━━<br>
📦 <b>Detalle del pedido:</b><br>
${productosHtml}<br>
📊 <b>Total unidades:</b> ${totalUnidades}<br>
💰 <b>Total a pagar:</b> $${totalFormateado}<br>
━━━━━━━━━━━━━━━━━━<br>
<a href="${trackingLink}"><b>Pedido #${data.orderNumber}</b></a>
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
  } catch (_error) {
    console.error('Error Google Chat:', _error)
    return { success: false, error: _error instanceof Error ? _error.message : 'Error desconocido' }
  }
}

export async function sendEmailNotification(data: NotificationData) {
  const supabaseAdmin = getSupabaseAdmin()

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

async function getRemainingAndThreshold(tenantId: string) {
  const supabaseAdmin = getSupabaseAdmin()

  // Obtener feature flags (incluyendo max_orders_per_month y additional_orders)
  const { data: flags } = await supabaseAdmin
    .from('feature_flags')
    .select('max_orders_per_month, additional_orders')
    .eq('tenant_id', tenantId)
    .single()

  const maxOrders = flags?.max_orders_per_month ?? 500
  const additional = flags?.additional_orders ?? 0

  // Obtener contador de pedidos del mes desde la vista tenant_usage_stats
  const { data: stats } = await supabaseAdmin
    .from('tenant_usage_stats')
    .select('orders_month_count')
    .eq('tenant_id', tenantId)
    .single()

  const used = stats?.orders_month_count ?? 0

  // Obtener umbral desde tenants (si existe)
  const { data: tenant } = await supabaseAdmin
    .from('tenants')
    .select('id, notification_threshold')
    .eq('id', tenantId)
    .single()

  const threshold = tenant?.notification_threshold ?? 100

  // Cálculo corregido según especificación:
  // - `additional` representa el pool adicional restante: si es > 0, ese es el valor restante.
  // - Si `additional` es 0, entonces el restante es `maxOrders - used` (si maxOrders === 0 => ilimitado).
  let remaining: number | typeof Infinity

  if ((additional ?? 0) > 0) {
    remaining = additional
  } else {
    if (maxOrders === 0) {
      remaining = Infinity
    } else {
      remaining = Math.max((maxOrders ?? 0) - used, 0)
    }
  }

  const allowedTotal = maxOrders === 0 ? Infinity : (maxOrders + additional)

  // Debug log
  console.log('[notifications] getRemainingAndThreshold', { tenantId, maxOrders, additional, used, threshold, allowedTotal, remaining })

  return { remaining, threshold, debug: { tenantId, maxOrders, additional, used, threshold, allowedTotal } }
}

export async function sendThresholdAlerts(tenantId: string, data: NotificationData) {
  const res = await getRemainingAndThreshold(tenantId)
  const remaining = res.remaining as number
  const threshold = res.threshold as number

  // Log full debug info
  console.log('[notifications] sendThresholdAlerts debug', { tenantId, remaining, threshold, debug: (res as any).debug })

  if (!Number.isFinite(remaining)) return { success: false, reason: 'Ilimitado', debug: (res as any).debug }
  if (remaining > threshold) return { success: false, reason: 'Above threshold', debug: (res as any).debug }

  const alertData = { ...data, thresholdAlert: true, remainingOrders: remaining, threshold }

  const results = await Promise.allSettled([
    sendTelegramNotification(alertData),
    sendGoogleChatNotification(alertData),
    sendWebPushNotification(alertData),
  ])

  return {
    telegram: results[0].status === 'fulfilled' ? results[0].value : { success: false, error: 'Error' },
    googleChat: results[1].status === 'fulfilled' ? results[1].value : { success: false, error: 'Error' },
    webPush: results[2].status === 'fulfilled' ? results[2].value : { success: false, error: 'Error' },
  }
}
