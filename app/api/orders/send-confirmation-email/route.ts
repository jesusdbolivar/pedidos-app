import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/email/smtp-service'
import { generateOrderConfirmationEmail } from '@/lib/email/templates/order-confirmation'
import type { OrderEmailData } from '@/types/smtp'

export async function POST(request: NextRequest) {
  try {
    const { orderId } = await request.json()

    if (!orderId) {
      return NextResponse.json(
        { error: 'orderId es requerido' },
        { status: 400 }
      )
    }

    const supabase = await createClient()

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
      return NextResponse.json(
        { error: 'Pedido no encontrado' },
        { status: 404 }
      )
    }

    // Verificar si el cliente quiere recibir correo
    const wantsEmail = order.form_data?.contact_enviar_correo === 'Si'
    const customerEmail = order.customer.email || order.form_data?.contact_email

    if (!wantsEmail || !customerEmail) {
      return NextResponse.json({
        success: true,
        message: 'Cliente no solicitó correo o no proporcionó email',
        sent: false
      })
    }

    // Obtener configuración SMTP del negocio
    const { data: smtpConfig } = await supabase
      .from('smtp_configs')
      .select('*')
      .eq('business_id', order.form_template.business.id)
      .eq('is_active', true)
      .single()

    if (!smtpConfig || !smtpConfig.is_verified) {
      console.log('No hay configuración SMTP verificada para este negocio')
      return NextResponse.json({
        success: true,
        message: 'No hay configuración SMTP disponible',
        sent: false
      })
    }

    // Preparar datos para el email
    const emailData: OrderEmailData = {
      order: {
        order_number: order.order_number,
        total_amount: order.total_amount,
        delivery_date: order.delivery_date,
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
      business: {
        name: order.form_template.business.name,
        contact_email: smtpConfig.smtp_from_email,
        contact_phone: undefined,
      },
    }

    // Generar HTML del email
    const htmlContent = generateOrderConfirmationEmail(emailData)

    // Enviar el email
    const result = await sendEmail(smtpConfig, {
      to: customerEmail,
      subject: `Confirmación de Pedido #${order.order_number} - ${order.form_template.business.name}`,
      html: htmlContent
    })

    if (!result.success) {
      console.error('Error al enviar email:', result.error)
      return NextResponse.json({
        success: false,
        error: result.error,
        sent: false
      }, { status: 500 })
    }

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
