import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const publicKey = process.env.WEB_PUSH_VAPID_PUBLIC || process.env.WEB_PUSH_PUBLIC_KEY || null
    if (!publicKey) {
      return NextResponse.json({ error: 'VAPID public key not configured' }, { status: 500 })
    }
    return NextResponse.json({ publicKey })
  } catch (_e) {
    console.error('Error returning VAPID public key', _e)
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
