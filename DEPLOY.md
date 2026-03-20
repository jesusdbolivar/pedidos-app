# Deploy Guide - ERROR EN PRODUCCIÓN - Pedidos App

## Pre-Deploy Checklist

- [ ] Todas las migraciones de Supabase funcionan
- [ ] Variables de entorno configuradas
- [ ] Seeds de datos de prueba removidos (opcional)
- [ ] Build local exitoso (`npm run build`)
- [ ] Tests pasando (si existen)
- [ ] Imágenes optimizadas
- [ ] Configuración de rate limiting (si necesario)

## Opción 1: Deploy en Vercel (Recomendado)

### Ventajas
- Deploy automático desde GitHub
- Edge network global
- Serverless functions automáticas
- Zero config
- Free tier generoso

### Pasos

#### 1. Preparar Repositorio
```bash
# Asegurar que todo está commiteado
git status
git add .
git commit -m "Preparar para deploy"

# Push a GitHub
git push origin main
```

#### 2. Configurar Supabase en Producción

```bash
# Crear proyecto en Supabase dashboard
# https://app.supabase.com

# Link proyecto local con producción
npx supabase link --project-ref <tu-project-ref>

# Push migraciones a producción
npx supabase db push

# Push storage buckets
# Esto debe hacerse manualmente en Supabase dashboard
```

#### 3. Crear Storage Bucket en Supabase Dashboard
1. Ir a Storage en Supabase dashboard
2. Crear bucket "products"
3. Configurar como público
4. Agregar políticas RLS (copiar de migración)

#### 4. Deploy en Vercel

```bash
# Instalar Vercel CLI (opcional)
npm i -g vercel

# O usar dashboard web
# https://vercel.com/new
```

**En Vercel Dashboard:**
1. Click "Add New Project"
2. Import tu repositorio de GitHub
3. Configurar Build Settings:
   - Framework Preset: Next.js
   - Build Command: `npm run build`
   - Output Directory: `.next`
4. Agregar Environment Variables:

```
NEXT_PUBLIC_SUPABASE_URL=https://[tu-proyecto].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[tu-anon-key]
SUPABASE_SERVICE_ROLE_KEY=[tu-service-role-key]
GOOGLE_SERVICE_ACCOUNT_CREDENTIALS=[json-completo]
```

5. Click "Deploy"

#### 5. Post-Deploy

```bash
# Verificar que el build fue exitoso
# Abrir https://[tu-app].vercel.app

# Crear primer usuario admin
# En Supabase SQL Editor:
```

```sql
-- Registrar usuario en la app primero
-- Luego ejecutar:
INSERT INTO admin_users (user_id, is_super_admin)
VALUES (
  (SELECT id FROM auth.users WHERE email = 'admin@tuapp.com'),
  true
);
```

#### 6. Configurar Dominio Personalizado (Opcional)

1. En Vercel → Settings → Domains
2. Agregar dominio personalizado
3. Configurar DNS según instrucciones
4. Agregar redirect de www a apex (o viceversa)

## Opción 2: Deploy en Docker

### Preparar Dockerfile

Ya existe en el README principal.

### Build y Deploy

```bash
# Build imagen
docker build -t pedidos-app:latest .

# Test local
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_SUPABASE_URL=[url] \
  -e NEXT_PUBLIC_SUPABASE_ANON_KEY=[key] \
  -e SUPABASE_SERVICE_ROLE_KEY=[key] \
  pedidos-app:latest

# Push a registry
docker tag pedidos-app:latest [registry]/pedidos-app:latest
docker push [registry]/pedidos-app:latest

# Deploy a tu servidor
ssh [server]
docker pull [registry]/pedidos-app:latest
docker-compose up -d
```

### Docker Compose

```yaml
version: '3.8'

services:
  app:
    image: pedidos-app:latest
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - NEXT_PUBLIC_SUPABASE_URL=${SUPABASE_URL}
      - NEXT_PUBLIC_SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
      - GOOGLE_SERVICE_ACCOUNT_CREDENTIALS=${GOOGLE_CREDENTIALS}
    restart: unless-stopped
    networks:
      - app-network

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - app
    networks:
      - app-network

networks:
  app-network:
    driver: bridge
```

## Opción 3: Deploy en Railway

### Pasos

1. Conectar GitHub repository
2. Configurar variables de entorno
3. Deploy automático

## Post-Deploy Configuration

### 1. Configurar Autenticación de Supabase

```
# En Supabase Dashboard → Authentication → URL Configuration
Site URL: https://[tu-dominio].com
Redirect URLs:
  - https://[tu-dominio].com
  - https://[tu-dominio].com/auth/callback
```

### 2. Configurar CORS (si necesario)

En Supabase Dashboard → Settings → API:
- Agregar dominios permitidos

### 3. Configurar Rate Limiting

```typescript
// middleware.ts (agregar)
import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, "10 s"),
})
```

### 4. Configurar Monitoring

#### Sentry

```bash
npm install @sentry/nextjs

npx @sentry/wizard@latest -i nextjs
```

```typescript
// sentry.client.config.ts
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 1.0,
});
```

#### Vercel Analytics

```bash
npm install @vercel/analytics

// app/layout.tsx
import { Analytics } from '@vercel/analytics/react'

export default function RootLayout() {
  return (
    <html>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
```

## Configuraciones de Producción

### Environment Variables Requeridas

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://[proyecto].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[key]
SUPABASE_SERVICE_ROLE_KEY=[key]

# Google Drive (opcional)
GOOGLE_SERVICE_ACCOUNT_CREDENTIALS=[json]

# Monitoring (opcional)
NEXT_PUBLIC_SENTRY_DSN=[dsn]
```

### Secrets Management

**Vercel:**
- Variables de entorno encriptadas automáticamente
- Acceso solo en build time y runtime

**Docker:**
- Usar Docker secrets
- O archivos .env protegidos

### SSL/TLS

**Vercel:**
- SSL automático con Let's Encrypt
- HTTP/2 habilitado por defecto

**Docker/VPS:**
```bash
# Certbot para Let's Encrypt
sudo certbot --nginx -d [tu-dominio].com -d www.[tu-dominio].com
```

## Rollback Strategy

### Vercel
1. Dashboard → Deployments
2. Seleccionar deployment anterior
3. Click "Promote to Production"

### Docker
```bash
# Tag previous version
docker tag pedidos-app:latest pedidos-app:rollback

# Pull previous image
docker pull [registry]/pedidos-app:[version-anterior]

# Restart
docker-compose up -d
```

## Performance Optimization en Producción

### 1. Enable Caching

```typescript
// next.config.ts
const nextConfig = {
  images: {
    domains: ['[proyecto].supabase.co'],
  },
  compress: true,
  poweredByHeader: false,
}
```

### 2. CDN Configuration

Vercel CDN está habilitado por defecto.

Para otros providers:
- Configurar Cloudflare como proxy
- O usar CDN específico del proveedor

### 3. Database Optimizations

```sql
-- Connection pooling en Supabase (automático)
-- Pero limitar concurrent connections:

-- En app config
const supabase = createClient(url, key, {
  auth: { persistSession: false }, // Si es server-side
  db: {
    schema: 'public',
  },
  global: {
    headers: { 'x-my-custom-header': 'value' },
  },
})
```

## Maintenance Mode

Crear página `app/maintenance/page.tsx`:

```typescript
export default function Maintenance() {
  return (
    <div>
      <h1>Mantenimiento Programado</h1>
      <p>Estaremos de vuelta pronto</p>
    </div>
  )
}
```

Redirect en middleware:

```typescript
// middleware.ts
export async function middleware(request: NextRequest) {
  const isMaintenanceMode = process.env.MAINTENANCE_MODE === 'true'
  
  if (isMaintenanceMode && !request.nextUrl.pathname.startsWith('/maintenance')) {
    return NextResponse.redirect(new URL('/maintenance', request.url))
  }
  
  // ... resto del middleware
}
```

## Troubleshooting

### Build Errors

```bash
# Limpiar cache
rm -rf .next
npm run build

# Verificar node version
node -v  # Debe ser 18+

# Verificar dependencias
npm ci
```

### Runtime Errors

```bash
# Verificar logs en Vercel
vercel logs [deployment-url]

# O en Docker
docker logs [container-id]
```

### Database Connection Issues

```bash
# Verificar conexión a Supabase
curl https://[proyecto].supabase.co/rest/v1/

# Verificar service role key
# En Supabase Dashboard → Settings → API
```

## Backup Strategy

### Database

```bash
# Backup automático de Supabase (daily)
# O manual:
pg_dump -h [host] -U postgres -d [database] > backup.sql

# Restore
psql -h [host] -U postgres -d [database] < backup.sql
```

### Storage

```bash
# Backup de Storage bucket
# Usar Supabase CLI
npx supabase storage cp products/ backup/ --recursive
```

## CI/CD Pipeline (Opcional)

### GitHub Actions

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build
        run: npm run build
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
      
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'
```

## Post-Launch Checklist

- [ ] Todos los endpoints funcionan
- [ ] Autenticación funciona correctamente
- [ ] Formularios públicos accesibles
- [ ] Notificaciones se envían
- [ ] Google Drive funciona (si configurado)
- [ ] Upload de imágenes funciona
- [ ] Panel admin accesible
- [ ] Monitoring configurado
- [ ] Backups automáticos habilitados
- [ ] SSL/HTTPS funcionando
- [ ] DNS configurado correctamente
- [ ] Rate limiting habilitado (si necesario)
- [ ] Error tracking funcionando
- [ ] Performance acceptable (Lighthouse > 90)

¡Listo para producción! 🚀
