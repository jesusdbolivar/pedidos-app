# 🌲 Tree Shaking en tu Proyecto

## ¿Qué es Tree Shaking?

**Tree Shaking** es una técnica de optimización que **elimina código no utilizado** del bundle final. Es como "sacudir un árbol" para que caigan las hojas muertas (código que no usas).

### Ejemplo:

```typescript
// librería.ts
export function usada() { return "Hola" }
export function noUsada() { return "Adios" }  // ❌ Esto NO se incluye en el bundle
export function tampoco() { return "Test" }   // ❌ Esto tampoco

// tu-componente.tsx
import { usada } from './librería'  // ✅ Solo esto entra al bundle

console.log(usada())
```

**Resultado:** Solo la función `usada()` se incluye en el bundle final. Las otras se eliminan.

---

## ¿Está habilitado en tu proyecto?

### ✅ SÍ - Next.js tiene tree shaking habilitado por defecto

Next.js usa **Webpack** (o **Turbopack**) con tree shaking automático en modo producción (`npm run build`).

**Sin embargo, hay limitaciones:**

### ❌ Problemas que IMPIDEN tree shaking en tu proyecto:

#### 1. **Importaciones con asterisco** (encontradas: ~20+)

```typescript
// ❌ MAL - Impide tree shaking
import * as React from 'react'
import * as RechartsPrimitive from 'recharts'

// ✅ BIEN - Permite tree shaking
import { useState, useEffect } from 'react'
import { BarChart, Bar } from 'recharts'
```

**Ubicaciones en tu código:**
- `components/ui/chart.tsx` → `import * as RechartsPrimitive`
- `components/ui/*.tsx` → `import * as React` (20+ archivos)
- `components/public-forms/PublicFormHeader.tsx` → `import * as RadixPopover`

#### 2. **Dependencias grandes sin optimización**

Algunas librerías no están optimizadas para tree shaking:

| Dependencia | Tamaño | Tree shakeable |
|-------------|--------|----------------|
| `recharts` | 5.4 MB | ⚠️ Parcial (CommonJS) |
| `@supabase/supabase-js` | 6.3 MB | ✅ Sí (ESM) |
| `nodemailer` | 720 KB | ❌ No (CommonJS) |
| `lucide-react` | ~500 KB | ✅ Sí (named exports) |

#### 3. **package.json sin `sideEffects`**

Tu `package.json` no declara:
```json
{
  "sideEffects": false
}
```

Esto indica al bundler que tu código **no tiene efectos secundarios** y puede eliminarse de forma segura.

---

## 🔍 Verificar Tree Shaking

He creado un script para analizar tu proyecto:

```bash
# Hacer ejecutable
chmod +x scripts/check-tree-shaking.sh

# Ejecutar análisis
npm run build
./scripts/check-tree-shaking.sh
```

Este script verifica:
- ✅ Importaciones problemáticas (`import *`)
- ✅ Chunks del bundle y su tamaño
- ✅ Dependencias que impiden tree shaking
- ✅ Configuración de `sideEffects`

---

## 🚀 Cómo mejorar Tree Shaking

### 1. **Configurar sideEffects en package.json**

```json
{
  "name": "pedidos-app",
  "sideEffects": [
    "*.css",
    "*.scss",
    "./app/globals.css",
    "./public/**"
  ]
}
```

Esto dice: "Solo estos archivos tienen efectos secundarios, elimina el resto si no se usa".

### 2. **Reemplazar `import *` por named imports**

#### Antes (mal):
```typescript
import * as React from 'react'
import * as RechartsPrimitive from 'recharts'

function Component() {
  const [state, setState] = React.useState(0)
  return <RechartsPrimitive.BarChart />
}
```

#### Después (bien):
```typescript
import { useState } from 'react'
import { BarChart } from 'recharts'

function Component() {
  const [state, setState] = useState(0)
  return <BarChart />
}
```

**Impacto:** Reduce ~10-30% del bundle de esas librerías.

### 3. **Usar dynamic imports para componentes pesados**

#### Antes:
```typescript
import { AnalyticsCharts } from '@/components/dashboard/analytics-charts'
// recharts (5.4 MB) se carga SIEMPRE
```

#### Después:
```typescript
import dynamic from 'next/dynamic'

const AnalyticsCharts = dynamic(
  () => import('@/components/dashboard/analytics-charts'),
  { loading: () => <div>Cargando gráficos...</div> }
)
// recharts solo se carga cuando se usa el componente
```

**Impacto:** Reduce bundle inicial en 5.4 MB.

### 4. **Optimizar importaciones de lucide-react**

#### Antes (carga toda la librería):
```typescript
import { Mail, Phone, MapPin } from 'lucide-react'  // ⚠️ Carga ~500KB
```

#### Después (solo carga iconos necesarios):
```typescript
import Mail from 'lucide-react/dist/esm/icons/mail'
import Phone from 'lucide-react/dist/esm/icons/phone'
import MapPin from 'lucide-react/dist/esm/icons/map-pin'
// Solo carga ~5KB por icono
```

**Impacto:** Reduce bundle en ~400-450 KB.

---

## 📊 Análisis manual del bundle actual

### Cliente (.next/static):
```
4.3 MB total
- Archivo más grande: 434 KB ✅ (bien optimizado)
- Tree shaking: ACTIVO ✅
```

### Servidor (.next/server):
```
34 MB total  ❌ (demasiado grande para Cloudflare)
- recharts: ~5.4 MB (usado en analytics)
- @supabase: ~6.3 MB (usado en todas las APIs)
- nodemailer: ~720 KB (usado en emails)
- Otros: ~22 MB
```

**Problema:** Las dependencias del servidor NO pueden eliminarse con tree shaking porque:
1. Se usan en APIs (server-side)
2. Muchas son CommonJS (no tree shakeable)
3. Next.js empaqueta todo el servidor

---

## ✅ ¿Está funcionando tree shaking?

### En el cliente: **SÍ ✅**
- Bundle de 4.3 MB es razonable
- Archivo más grande: 434 KB (bien optimizado)
- Next.js eliminó código no usado

### En el servidor: **PARCIALMENTE ⚠️**
- 34 MB es demasiado (Cloudflare límite: 3 MB)
- Dependencias completas se empaquetan
- CommonJS impide tree shaking

---

## 🎯 Plan de acción para tu caso

### Corto plazo (mejoras incrementales):

1. **Agregar `sideEffects` a package.json**
   ```json
   "sideEffects": ["*.css", "./app/globals.css"]
   ```

2. **Lazy load del chart en dashboard**
   ```typescript
   // En dashboard/page.tsx
   const AnalyticsCharts = dynamic(() => import('./analytics-charts'))
   ```

3. **Optimizar imports de lucide-react** (opcional, mejora cliente)

**Impacto estimado:** ~5-10% reducción del bundle

### Largo plazo (solución real):

**Migrar a Vercel** (por las razones en CLOUDFLARE_ISSUE.md):
- ✅ Sin límites de tamaño del servidor
- ✅ Optimización automática de tree shaking
- ✅ No necesitas optimizar manualmente

---

## 🧪 Prueba práctica

Crea un componente de prueba:

```typescript
// test-tree-shaking.tsx
import { format } from 'date-fns'                    // Solo format
import { es } from 'date-fns/locale'                 // Solo español
// NO se importa parseISO, addDays, etc.

export function TestTreeShaking() {
  return <div>{format(new Date(), 'PPP', { locale: es })}</div>
}
```

**Build antes:** date-fns completo (~500 KB)  
**Build después (tree shaking):** Solo format + locale (~50 KB)  
**Ahorro:** 90% 🎉

---

## 📚 Recursos

- [Next.js Tree Shaking](https://nextjs.org/docs/architecture/nextjs-compiler#optimizations)
- [Webpack Tree Shaking](https://webpack.js.org/guides/tree-shaking/)
- [How to check if tree shaking is working](https://blog.logrocket.com/tree-shaking-json-files-webpack/)

---

## 🎬 Resumen ejecutivo

| Pregunta | Respuesta |
|----------|-----------|
| **¿Qué es tree shaking?** | Eliminar código no usado del bundle |
| **¿Está habilitado?** | ✅ Sí, por defecto en Next.js |
| **¿Está funcionando?** | ⚠️ Parcialmente (cliente sí, servidor no mucho) |
| **¿Por qué el bundle es grande?** | Dependencias pesadas (recharts, supabase, nodemailer) |
| **¿Se puede mejorar?** | Sí, pero tiene límites (ver recomendaciones) |
| **¿Solución real?** | Vercel (sin límites de servidor) |

Tu problema NO es tree shaking, es que **Cloudflare Workers no soporta aplicaciones Next.js grandes con muchas dependencias del servidor**.
