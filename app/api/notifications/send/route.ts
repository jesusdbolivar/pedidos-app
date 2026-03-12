import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js' // Use direct client for admin access
import { sendAllNotifications, sendThresholdAlerts } from '@/lib/notifications'
import { sendEmail } from '@/lib/email/smtp-service'
import { generateOrderConfirmationEmail } from '@/lib/email/templates/order-confirmation'
import type { OrderEmailData } from '@/types/smtp'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

// Función helper para desencriptar
function decryptPassword(encrypted: string): string {
  return Buffer.from(encrypted, 'base64').toString('utf-8');
}

// Normalizar valores de formulario a booleano
function parseBooleanFormValue(value: any): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase()
    return v === 'si' || v === 'sí' || v === 'true' || v === '1' || v === 'yes'
  }
  return false
}

export async function POST(request: NextRequest) {
  try {
    const { orderId } = await request.json()

    if (!orderId) {
      return NextResponse.json({ error: 'Order ID requerido' }, { status: 400 })
    }

    // Usar Service Role key para bypass RLS y poder leer el pedido creado por anon
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Obtener datos del pedido
    const { data: order, error } = await supabase
      .from('orders')
      .select(`
        *,
        form_template:form_templates(business_id, whatsapp_message_template, business:businesses(name, contact_email, contact_phone, tenant_id)),
        items:order_items(
          *,
          snapshot_product_name,
          snapshot_product_price,
          product:products(name)
        )
      `)
      .eq('id', orderId)
      .single()

    if (error || !order) {
      console.error('Error fetching order:', error)
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 })
    }

    // Preparar datos para notificaciones usando form_data
    const formData = order.form_data || {}
    const customerName = formData.nombre_completo || 
                        formData.nombre || 
                        formData.name ||
                        'Cliente'

    const deliveryDateStr = order.delivery_date_type === 'date'
      ? format(new Date(order.delivery_date), "EEEE d 'de' MMMM", { locale: es })
      : format(new Date(order.delivery_date), "EEEE d 'de' MMMM 'a las' h:mm a", { locale: es })
    // Capitalizar primera letra
    const formattedDate = deliveryDateStr.charAt(0).toUpperCase() + deliveryDateStr.slice(1)
    
    //delivery_time_slot suele ser redundante con la fecha exacta, pero lo mantenemos si existe
    const deliveryTime = formData.delivery_time_slot ? ` (${formData.delivery_time_slot})` : ''

    const notificationData = {
      businessId: order.form_template?.business_id,
      orderNumber: order.order_number,
      customerName,
      totalAmount: order.total_amount,
      deliveryDate: `${formattedDate}${deliveryTime}`,
      deliveryDateRaw: order.delivery_date,
      deliveryDateType: order.delivery_date_type,
      products: order.items.map((item: any) => ({
        name: item.product?.name ?? item.snapshot_product_name ?? '[Producto]',
        quantity: item.quantity,
      })),
      costs: formData.costs,
      observaciones: formData.observaciones,
      paymentProofUrl: order.payment_proof_url,
      paymentMethod: formData.forma_de_pago || formData.payment_method || null,
      whatsappMessageTemplate: order.form_template?.whatsapp_message_template,
      contact: {
        nombre:
          formData.contact?.nombre ||
          formData.contact_nombre ||
          formData.nombre_completo ||
          formData.nombre ||
          null,
        whatsapp:
          formData.contact?.whatsapp ||
          formData.contact_whatsapp ||
          formData.whatsapp ||
          formData.telefono ||
          null,
        direccion:
          formData.contact?.direccion ||
          formData.contact_direccion ||
          formData.direccion ||
          null,
        email:
          formData.contact_email ||
          formData.contact?.email ||
          formData.email ||
          formData.correo ||
          null,
        requiere_domicilio: parseBooleanFormValue(
          formData.contact?.requiere_domicilio ??
          formData.contact_requiere_domicilio ??
          formData.requiere_domicilio
        ),
      },
    }

    // Enviar notificaciones (Telegram, Google Chat, etc.)
    const results = await sendAllNotifications(notificationData)

    // Enviar alerta de umbral si corresponde (usa tenant_id del negocio)
    const tenantId = order.form_template?.business?.tenant_id
    if (tenantId) {
      try {
        await sendThresholdAlerts(tenantId, notificationData as any)
      } catch (_e) {
        // No bloquear el flujo principal si falla la alerta
        console.error('Error enviando alerta de umbral:', _e)
      }
    }

    // Enviar email al cliente si corresponde
    let emailResult = { success: false, message: 'No enviado' }
    const customerEmail = formData.contact?.email || formData.contact_email || formData.email || formData.correo || null
    const wantsEmail =
      formData.contact?.enviar_correo === 'Si' ||
      formData.enviar_correo === 'Si' ||
      !!customerEmail

    if (customerEmail && wantsEmail) {
      try {
        // Obtener configuración SMTP del negocio
        const { data: smtpConfig } = await supabase
          .from('smtp_configs')
          .select('*')
          .eq('business_id', order.form_template?.business_id)
          .eq('is_active', true)
          .eq('is_verified', true)
          .single()

        if (smtpConfig) {
          // Preparar datos del email
          const emailData: OrderEmailData = {
            order: {
              order_number: order.order_number,
              total_amount: order.total_amount,
              delivery_date: order.delivery_date,
              delivery_date_type: order.delivery_date_type,
            },
            customer: {
              nombre: customerName,
              whatsapp: formData.contact?.whatsapp || formData.whatsapp || '',
              direccion: formData.contact?.direccion || formData.direccion || '',
              email: customerEmail,
            },
            products: order.items.map((item: any) => ({
              name: item.product?.name ?? item.snapshot_product_name ?? '[Producto]',
              quantity: item.quantity,
              unit_price: item.unit_price,
              subtotal: item.subtotal,
            })),
            costs: {
              subtotal: formData.costs?.subtotal || 0,
              delivery_cost: formData.costs?.delivery_cost || 0,
              total: formData.costs?.total || order.total_amount,
            },
            payment_proof_url: order.payment_proof_url,
            observaciones: formData.observaciones,
            paymentMethod: formData.forma_de_pago || formData.payment_method || null,
            business: {
              name: order.form_template?.business?.name || 'Negocio',
              contact_email: order.form_template?.business?.contact_email || smtpConfig.smtp_from_email,
              contact_phone: order.form_template?.business?.contact_phone,
            },
          }

          // Generar HTML del email
          const emailHtml = generateOrderConfirmationEmail(emailData)

          // Desencriptar contraseña
          const decryptedConfig = {
            ...smtpConfig,
            smtp_password: decryptPassword(smtpConfig.smtp_password),
          }

          // Enviar email
          const result = await sendEmail(decryptedConfig, {
            to: customerEmail,
            subject: `Confirmación de Pedido #${order.order_number} - ${order.form_template?.business?.name || 'Negocio'}`,
            html: emailHtml,
          })

          if (result.success) {
            
            emailResult = { success: true, message: 'Email enviado exitosamente' }
          } else {
            console.error('❌ Error enviando email:', result.error)
            emailResult = { success: false, message: result.error || 'Error desconocido' }
          }
        } else {
          
          emailResult = { success: false, message: 'Sin configuración SMTP' }
        }
      } catch (emailError) {
        console.error('Error en proceso de email:', emailError)
        emailResult = { 
          success: false, 
          message: emailError instanceof Error ? emailError.message : 'Error desconocido' 
        }
      }
    }

    return NextResponse.json({
      success: true,
      orderNumber: order.order_number, // Return order number to client
      results: {
        ...results,
        email: emailResult,
      },
    })
  } catch (_error) {
    console.error('Error en notificaciones:', _error)
    return NextResponse.json(
      { error: 'Error al enviar notificaciones' },
      { status: 500 }
    )
  }
}
