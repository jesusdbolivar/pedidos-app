import { NextRequest, NextResponse } from 'next/server'
import { sendTelegramNotification, sendGoogleChatNotification, sendEmailNotification } from '@/lib/notifications'

export async function POST(request: NextRequest) {
  try {
    const { type, businessId } = await request.json()

    if (!type || !businessId) {
      return NextResponse.json({ error: 'Parámetros requeridos' }, { status: 400 })
    }

    // Datos de prueba
    const testData = {
      businessId,
      orderNumber: 'TEST-001',
      customerName: 'Cliente de Prueba',
      totalAmount: 150.0,
      deliveryDate: new Date().toLocaleDateString('es', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      products: [
        { name: 'Producto 1', quantity: 2 },
        { name: 'Producto 2', quantity: 1 },
      ],
    }

    let result
    if (type === 'telegram') {
      result = await sendTelegramNotification(testData)
    } else if (type === 'gchat') {
      result = await sendGoogleChatNotification(testData)
    } else if (type === 'email') {
      result = await sendEmailNotification(testData)
    } else {
      return NextResponse.json({ error: 'Tipo de notificación inválido' }, { status: 400 })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error sending test notification:', error)
    return NextResponse.json(
      { success: false, error: 'Error al enviar notificación' },
      { status: 500 }
    )
  }
}
