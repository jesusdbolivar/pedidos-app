# VAPID & Web Push setup

1. Instalar dependencia (local):

```bash
npm install web-push
```

2. Generar claves VAPID:

```bash
npx web-push generate-vapid-keys --json
```

Copia `publicKey` y `privateKey` del JSON generado.

3. Añadir variables de entorno (ejemplo `.env`):

```
WEB_PUSH_VAPID_PUBLIC=<<publicKey>>
WEB_PUSH_VAPID_PRIVATE=<<privateKey>>
WEB_PUSH_VAPID_SUBJECT=mailto:tu-email@dominio.com
```

4. Crear la tabla en Supabase (ya agregué una migración en `supabase/migrations/001_create_web_push_subscriptions.sql`). Si usas el CLI de Supabase, aplica la migración.

5. En el panel del negocio, en Notificaciones -> Push, haz clic en "Habilitar Push". Esto registrará el Service Worker (`/sw.js`) y guardará la suscripción.

6. Para probar una notificación push de prueba: usa el botón "Enviar prueba Push" en la UI de notificaciones.

Notas:
- Asegúrate que el dominio donde pruebes la app use HTTPS (o `localhost`) para que las suscripciones funcionen.
- Si quieres que el servidor limpie suscripciones inválidas, puedo añadir lógica para eliminar subscriptions que fallen al enviar.
