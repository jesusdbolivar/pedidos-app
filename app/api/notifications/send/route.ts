import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js' // Use direct client for admin access
import { sendAllNotifications } from '@/lib/notifications'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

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
        form_template:form_templates(business_id),
        items:order_items(
          *,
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

    const deliveryDateStr = format(new Date(order.delivery_date), "d 'de' MMMM, yyyy", { locale: es })
    const deliveryTime = formData.delivery_time_slot || ''

    const notificationData = {
      businessId: order.form_template?.business_id,
      orderNumber: order.order_number,
      customerName,
      totalAmount: order.total_amount,
      deliveryDate: `${deliveryDateStr} ${deliveryTime}`,
      products: order.items.map((item: any) => ({
        name: item.product.name,
        quantity: item.quantity,
      })),
      contact: formData.contact,
      costs: formData.costs,
    }

    // Enviar notificaciones
    const results = await sendAllNotifications(notificationData)

    return NextResponse.json({
      success: true,
      orderNumber: order.order_number, // Return order number to client
      results,
    })
  } catch (error) {
    console.error('Error en notificaciones:', error)
    return NextResponse.json(
      { error: 'Error al enviar notificaciones' },
      { status: 500 }
    )
  }
}
