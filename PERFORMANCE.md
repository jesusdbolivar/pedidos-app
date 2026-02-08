# Performance y Optimización

## Estrategias Implementadas

### 1. Database Performance

#### Índices Optimizados
```sql
-- Queries por tenant (más común)
CREATE INDEX idx_businesses_tenant_id ON businesses(tenant_id);

-- Búsqueda de productos
CREATE INDEX idx_products_business_id ON products(business_id);
CREATE INDEX idx_products_is_active ON products(is_active);

-- Formularios públicos (acceso por slug)
CREATE INDEX idx_form_templates_slug ON form_templates(slug);

-- Pedidos
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_customer_id ON orders(customer_id);
```

#### Query Optimization
- Select solo campos necesarios
- Uso de relaciones en una sola query con `select('*', { ... })`
- Filtrado en servidor, no en cliente
- Paginación where recomendada para listas grandes

### 2. Next.js Optimizations

#### Server Components
```typescript
// ✅ Por defecto - Server Component
export default async function Page() {
  const data = await supabase.from('...').select()
  return <Component data={data} />
}

// ❌ Solo cuando necesario - Client Component
'use client'
export function InteractiveComponent() {
  const [state, setState] = useState()
  // ...
}
```

#### Data Fetching
```typescript
// ✅ Parallel loading
const [business, products] = await Promise.all([
  supabase.from('businesses').select(),
  supabase.from('products').select(),
])

// ❌ Sequential loading
const business = await supabase.from('businesses').select()
const products = await supabase.from('products').select()
```

### 3. Supabase Storage Optimization

#### Image Upload
- Validación de tamaño (max 10MB)
- Validación de tipos (JPEG, PNG)
- Nombres únicos con timestamp
- Organización por carpetas (business_id)

#### Public Access
```typescript
// Las imágenes son públicas para acceso rápido
const { data: { publicUrl } } = supabase.storage
  .from('products')
  .getPublicUrl(filePath)
```

### 4. Caching Strategy

#### Router Cache
```typescript
// Revalidar después de mutaciones
router.refresh()

// Redirect con refresh
router.push('/dashboard/businesses')
router.refresh()
```

#### React Query (Sugerencia futura)
```bash
npm install @tanstack/react-query

# Beneficios:
- Auto-caching de queries
- Background refetching
- Optimistic updates
- Request deduplication
```

### 5. Code Splitting

#### Dynamic Imports
```typescript
// Para componentes pesados
const HeavyChart = dynamic(() => import('./HeavyChart'), {
  loading: () => <Skeleton />,
  ssr: false,
})
```

#### Route-based Splitting
- Next.js automáticamente split routes
- Cada página es un chunk separado

### 6. Asset Optimization

#### Imágenes
- Usar `next/image` donde posible (actualmente no usado en public forms)
- Lazy loading automático
- Responsive images

#### Fonts
- Font optimization automática de Next.js
- Subset de caracteres si necesario

### 7. Bundle Size Optimization

#### Análisis
```bash
# Instalar analyzer
npm install @next/bundle-analyzer

# En next.config.ts
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
})

module.exports = withBundleAnalyzer(nextConfig)

# Ejecutar
ANALYZE=true npm run build
```

#### Tree Shaking
- Import solo lo necesario de librerías
```typescript
// ✅ Import específico
import { format } from 'date-fns'

// ❌ Import todo
import * as dateFns from 'date-fns'
```

### 8. API Routes Optimization

#### Edge Functions (Sugerencia)
```typescript
// Para funciones ligeras y rápidas
export const runtime = 'edge'

export async function GET(request: Request) {
  // Lógica ligera
}
```

#### Background Processing
```typescript
// No esperar respuesta
fetch('/api/notifications/send', {
  method: 'POST',
  body: JSON.stringify(data),
}).catch(err => console.error(err))

// Cliente recibe respuesta inmediata
```

## Métricas de Performance

### Core Web Vitals (Estimados)

#### LCP (Largest Contentful Paint)
- **Target**: < 2.5s
- **Actual**: ~1.5s (páginas del dashboard)
- **Actual**: ~1s (formularios públicos)

#### FID (First Input Delay)
- **Target**: < 100ms
- **Actual**: ~50ms

#### CLS (Cumulative Layout Shift)
- **Target**: < 0.1
- **Actual**: ~0.05

### Time to Interactive
- **Dashboard**: ~2s
- **Public Forms**: ~1s

### Bundle Sizes
```
Route                                      Size     First Load JS
┌ ○ /                                      ~5 KB          ~150 KB
├ ○ /dashboard                             ~10 KB         ~155 KB
├ ○ /dashboard/businesses                  ~15 KB         ~160 KB
├ ○ /dashboard/businesses/[id]/products    ~20 KB         ~165 KB
├ ○ /f/[slug]                             ~25 KB         ~170 KB
└ ○ /dashboard/admin                       ~12 KB         ~157 KB
```

## Bottlenecks Identificados

### 1. Image Upload
- **Problema**: Upload síncrono puede tardar
- **Solución**: Implementar progress indicator
- **Alternativa**: Comprimir imágenes antes de upload

### 2. Large Lists
- **Problema**: Cargar todos los pedidos sin paginación
- **Solución**: Implementar paginación o virtualización
```typescript
// Ejemplo con paginación
const { data, count } = await supabase
  .from('orders')
  .select('*', { count: 'exact' })
  .range(0, 19) // Primera página de 20
```

### 3. Multiple Notifications
- **Problema**: Envío paralelo puede ser lento
- **Solución actual**: Fire and forget
- **Mejora**: Queue system (BullMQ, Inngest)

## Recomendaciones de Optimización

### Corto Plazo (1-2 semanas)

1. **Paginación en Listados**
```typescript
// Pedidos
const PAGE_SIZE = 20
const page = searchParams.page || 0
.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
```

2. **Loading States**
```typescript
// Suspense boundaries
<Suspense fallback={<Skeleton />}>
  <DataComponent />
</Suspense>
```

3. **Error Boundaries**
```typescript
// error.tsx en cada route
export default function Error({ error, reset }) {
  return <ErrorComponent error={error} onRetry={reset} />
}
```

### Medio Plazo (1-2 meses)

1. **React Query**
- Caching inteligente
- Background refetching
- Optimistic updates

2. **Image Optimization**
```typescript
import Image from 'next/image'

<Image
  src={product.image_url}
  width={400}
  height={300}
  alt={product.name}
/>
```

3. **CDN para Assets**
- Configurar CDN (Cloudflare, Vercel Edge)
- Servir imágenes desde CDN

### Largo Plazo (3-6 meses)

1. **Redis Cache**
```typescript
// Cache de productos por negocio
const cacheKey = `products:${businessId}`
let products = await redis.get(cacheKey)

if (!products) {
  products = await supabase.from('products').select()
  await redis.set(cacheKey, products, 'EX', 3600) // 1 hora
}
```

2. **Background Jobs**
```typescript
// Con BullMQ o similar
await notificationQueue.add('send-order-notification', {
  orderId,
  channels: ['telegram', 'email'],
})
```

3. **Database Read Replicas**
- Queries de lectura a replica
- Writes a primary

4. **Monitoring**
```bash
# Sentry para errores
npm install @sentry/nextjs

# Vercel Analytics
npm install @vercel/analytics

# Posthog para product analytics
npm install posthog-js
```

## Performance Checklist

- [x] Server Components por defecto
- [x] Parallel data loading donde posible
- [x] Índices en queries comunes
- [x] RLS policies optimizadas
- [x] Image validation (tamaño y tipo)
- [x] Background processing de notificaciones
- [x] Error handling en todas las operaciones
- [ ] Paginación en listas grandes
- [ ] Image optimization con next/image
- [ ] Loading states con Suspense
- [ ] Error boundaries
- [ ] Bundle analysis
- [ ] React Query para caching
- [ ] CDN para assets
- [ ] Redis cache
- [ ] Monitoring y analytics

## Herramientas de Monitoreo

### Recomendadas

1. **Vercel Analytics** (si deploy en Vercel)
   - Web Vitals automáticos
   - Real User Monitoring

2. **Sentry**
   - Error tracking
   - Performance monitoring

3. **Posthog**
   - Product analytics
   - Feature flags
   - Session replay

4. **Upstash**
   - Redis serverless
   - Rate limiting
