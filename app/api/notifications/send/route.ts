import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sendAllNotifications } from '@/lib/notifications'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

export async function POST(request: NextRequest) {
  try {
    const { orderId } = await request.json()

    if (!orderId) {
      return NextResponse.json({ error: 'Order ID requerido' }, { status: 400 })
    }

    const supabase = await createClient()

    // Obtener datos del pedido
    const { data: order } = await supabase
      .from('orders')
      .select(`
        *,
        business:businesses(*),
        items:order_items(
          *,
          product:products(name)
        )
      `)
      .eq('id', orderId)
      .single()

    if (!order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 })
    }

    // Preparar datos para notificaciones
    const customerName = order.customer_data?.nombre_completo || 
                        order.customer_data?.nombre || 
                        order.customer_data?.name ||
                        'Cliente'

    const deliveryDate = format(new Date(order.delivery_date), "d 'de' MMMM, yyyy HH:mm", { locale: es })

    const notificationData = {
      businessId: order.business_id,
      orderNumber: order.order_number,
      customerName,
      totalAmount: order.total_amount,
      deliveryDate: `${deliveryDate} (${order.delivery_time_slot})`,
      products: order.items.map((item: any) => ({
        name: item.product.name,
        quantity: item.quantity,
      })),
    }

    // Enviar notificaciones
    const results = await sendAllNotifications(notificationData)

    return NextResponse.json({
      success: true,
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
