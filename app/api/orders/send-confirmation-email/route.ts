import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/email/smtp-service'
import { generateOrderConfirmationEmail } from '@/lib/email/templates/order-confirmation'
import type { OrderEmailData } from '@/types/smtp'

// Función para desencriptar contraseña
function decryptPassword(encrypted: string): string {
  return Buffer.from(encrypted, 'base64').toString('utf-8')
}

export async function POST(request: NextRequest) {
  try {
    const { orderId } = await request.json()

    if (!orderId) {
      return NextResponse.json(
        { error: 'orderId es requerido' },
        { status: 400 }
      )
    }

    // Usar cliente de servicio para bypassear RLS
    const supabase = createServiceClient()

    // Obtener los datos del pedido con todas las relaciones necesarias
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select(`
        *,
        customer:customers(*),
        form_template:form_templates(
          *,
          business:businesses(*)
        ),
        order_items(
          *,
          product:products(*)
        )
      `)
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      console.error('Error al obtener pedido:', orderError)
      return NextResponse.json(
        { error: 'Pedido no encontrado' },
        { status: 404 }
      )
    }

    console.log('📧 [EMAIL] Procesando envío de correo para pedido:', orderId)
    console.log('📧 [EMAIL] form_data:', JSON.stringify(order.form_data, null, 2))
    console.log('📧 [EMAIL] customer.email:', order.customer.email)
    console.log('📧 [EMAIL] customer.custom_data:', JSON.stringify(order.customer.custom_data, null, 2))

    // Verificar si el cliente quiere recibir correo
    const wantsEmail = order.form_data?.contact_enviar_correo === 'Si'
    const customerEmail = order.customer.email || order.form_data?.contact_email

    console.log('📧 [EMAIL] wantsEmail:', wantsEmail)
    console.log('📧 [EMAIL] contact_enviar_correo:', order.form_data?.contact_enviar_correo)
    console.log('📧 [EMAIL] customerEmail:', customerEmail)

    if (!wantsEmail || !customerEmail) {
      console.log('❌ [EMAIL] No se enviará correo. wantsEmail:', wantsEmail, 'customerEmail:', customerEmail)
      return NextResponse.json({
        success: true,
        message: 'Cliente no solicitó correo o no proporcionó email',
        sent: false,
        debug: {
          wantsEmail,
          customerEmail,
          contact_enviar_correo: order.form_data?.contact_enviar_correo,
          form_data_keys: Object.keys(order.form_data || {})
        }
      })
    }

    console.log('✅ [EMAIL] Validaciones pasadas, procediendo a enviar correo')

    // Obtener configuración SMTP del negocio
    const { data: smtpConfig } = await supabase
      .from('smtp_configs')
      .select('*')
      .eq('business_id', order.form_template.business.id)
      .eq('is_active', true)
      .single()

    if (!smtpConfig) {
      console.log('⚠️ [EMAIL] No hay configuración SMTP activa para este negocio')
      console.log('⚠️ [EMAIL] Business ID:', order.form_template.business.id)
      return NextResponse.json({
        success: false,
        message: 'No hay configuración SMTP configurada para este negocio',
        sent: false,
        debug: {
          businessId: order.form_template.business.id,
          businessName: order.form_template.business.name
        }
      })
    }

    if (!smtpConfig.is_verified) {
      console.log('⚠️ [EMAIL] Configuración SMTP no verificada para este negocio')
      console.log('⚠️ [EMAIL] Last error:', smtpConfig.last_error)
      return NextResponse.json({
        success: false,
        message: 'La configuración SMTP no está verificada. Por favor, prueba la conexión en el panel de administración.',
        sent: false,
        debug: {
          isVerified: false,
          lastError: smtpConfig.last_error,
          lastTestAt: smtpConfig.last_test_at
        }
      })
    }

    console.log('✅ [EMAIL] Configuración SMTP encontrada y verificada')
    console.log('📧 [EMAIL] Enviando a:', customerEmail)
    console.log('📧 [EMAIL] Desde:', smtpConfig.smtp_from_email)

    // Preparar datos para el email
    const emailData: OrderEmailData = {
      order: {
        order_number: order.order_number,
        total_amount: order.total_amount,
        delivery_date: order.delivery_date,
        delivery_date_type: order.delivery_date_type || 'date',
      },
      customer: {
        nombre: order.form_data?.contact_nombre || order.customer.custom_data?.nombre || 'Cliente',
        whatsapp: order.form_data?.contact_whatsapp || order.customer.phone || '',
        direccion: order.form_data?.contact_direccion || 'No especificada',
        email: customerEmail,
      },
      products: order.order_items.map((item: any) => ({
        name: item.product.name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        subtotal: item.subtotal,
      })),
      costs: {
        subtotal: order.form_data?.costs?.subtotal || order.total_amount,
        delivery_cost: order.form_data?.costs?.delivery_cost || 0,
        total: order.total_amount,
      },
      payment_proof_url: order.payment_proof_url,
      observaciones: order.form_data?.observaciones,
      business: {
        name: order.form_template.business.name,
        contact_email: order.form_template.business.contact_email || smtpConfig.smtp_from_email,
        contact_phone: order.form_template.business.contact_phone,
      },
    }

    // Generar HTML del email
    const htmlContent = generateOrderConfirmationEmail(emailData)

    // Desencriptar contraseña antes de enviar
    const decryptedConfig = {
      ...smtpConfig,
      smtp_password: decryptPassword(smtpConfig.smtp_password)
    }

    // Enviar el email
    const result = await sendEmail(decryptedConfig, {
      to: customerEmail,
      subject: `Confirmación de Pedido #${order.order_number} - ${order.form_template.business.name}`,
      html: htmlContent
    })

    if (!result.success) {
      console.error('❌ [EMAIL] Error al enviar email:', result.error)
      
      // Detectar error de autenticación SMTP
      if (result.error?.includes('Username and Password not accepted') || 
          result.error?.includes('Invalid login') ||
          result.error?.includes('BadCredentials')) {
        return NextResponse.json({
          success: false,
          error: 'Error de autenticación SMTP: Las credenciales de correo no son válidas. Por favor, actualiza la contraseña de aplicación en la configuración SMTP.',
          sent: false,
          errorType: 'SMTP_AUTH_ERROR'
        }, { status: 401 })
      }
      
      return NextResponse.json({
        success: false,
        error: result.error,
        sent: false
      }, { status: 500 })
    }

    console.log('✅ [EMAIL] Email enviado exitosamente. MessageId:', result.messageId)

    return NextResponse.json({
      success: true,
      message: 'Email enviado exitosamente',
      sent: true,
      messageId: result.messageId
    })

  } catch (error) {
    console.error('Error en send-confirmation-email:', error)
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Error al enviar email',
        sent: false
      },
      { status: 500 }
    )
  }
}
