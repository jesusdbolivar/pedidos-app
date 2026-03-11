/* Service Worker para recibir notificaciones push */
'use strict'

self.addEventListener('push', function(event) {
  try {
    const data = event.data ? event.data.json() : {}
    const title = data.title || 'Notificación'
    const options = {
      body: data.body || '',
      icon: data.icon || '/favicon.ico',
      badge: data.badge || '/favicon.ico',
      data: data.data || {},
      tag: data.tag || undefined,
      renotify: !!data.renotify,
    }

    event.waitUntil(self.registration.showNotification(title, options))
  } catch (_e) {
    console.error('Error manejando push event:', _e)
  }
})

self.addEventListener('notificationclick', function(event) {
  event.notification.close()
  const url = event.notification.data?.url || '/'
  event.waitUntil(clients.matchAll({ type: 'window' }).then(windowClients => {
    for (let i = 0; i < windowClients.length; i++) {
      const client = windowClients[i]
      if (client.url === url && 'focus' in client) return client.focus()
    }
    if (clients.openWindow) return clients.openWindow(url)
  }))
})
