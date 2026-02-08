# Sistema de Gestión de Pedidos - SaaS Multitenant

Sistema completo de gestión de pedidos con formularios personalizables, notificaciones automáticas e integración con Google Drive.

## 🚀 Características Principales

### ✅ Sistema Multitenant
- Aislamiento completo entre usuarios (RLS Policies)
- Feature flags configurables por tenant
- Límites personalizables por plan
- Panel de superadministrador

### ✅ Gestión de Negocios
- Múltiples negocios por usuario
- Información detallada por negocio
- Gestión de productos con imágenes
- Precios normales y por mayor

### ✅ Form Builder Dinámico
- Constructor visual con drag & drop
- 5 tipos de campos: text, textarea, email, datetime-local, file
- Organización por secciones
- Configuración de horarios de entrega
- Restricciones de anticipación
- Vista previa en vivo
- URLs personalizadas con slug

### ✅ Formularios Públicos
- Acceso sin autenticación
- Selección de productos con cantidades
- Cálculo automático de totales
- Validación de cantidades mínimas (mayoristas)
- Subida de comprobantes de pago
- Diseño responsivo y atractivo

### ✅ Sistema de Notificaciones
- **Telegram**: Mensajes instantáneos con Markdown
- **Google Chat**: Webhooks con cards estructuradas
- **Email**: Preparado para integración
- Configuración por canal
- Botones de prueba
- Envío automático al recibir pedidos

### ✅ Integración Google Drive
- Subida automática de comprobantes
- Organización por carpetas
- Service Account authentication
- Doble respaldo (Storage + Drive)

### ✅ Gestión de Pedidos
- Lista completa con filtros
- Estados: pending, confirmed, preparing, ready, delivered, cancelled
- Cambio de estado en línea
- Detalles completos por pedido
- Acceso a comprobantes
- Información de cliente

### ✅ Base de Clientes
- Extracción automática desde pedidos
- Búsqueda y filtrado
- Estadísticas por cliente
- Historial de compras
- Datos de contacto

### ✅ Panel de Administración
- Solo accesible para superadmin
- Métricas globales de la plataforma
- Gestión de límites por tenant
- Activar/desactivar features
- Vista consolidada de usuarios

## 🛠️ Stack Tecnológico

### Frontend
- **Next.js 14+** - App Router con Server Components
- **TypeScript** - Tipado fuerte
- **Tailwind CSS v4** - Estilos utilitarios
- **shadcn/ui** - Componentes UI
- **React Hook Form** - Manejo de formularios
- **Zod** - Validación de esquemas
- **@dnd-kit** - Drag & drop
- **date-fns** - Manejo de fechas
- **lucide-react** - Iconos
- **sonner** - Notificaciones toast

### Backend
- **Supabase** - Backend as a Service
  - PostgreSQL con RLS
  - Authentication
  - Storage
  - Real-time capabilities
- **Node.js** - Runtime
- **Google APIs** - Integración con Drive

### Desarrollo
- **ESLint** - Linting
- **TypeScript** - Transpilación
- **Git** - Control de versiones

## 📦 Instalación

### Prerrequisitos
- Node.js 18+
- npm o yarn
- Cuenta de Supabase
- Docker (opcional, para desarrollo local)

### Configuración Local

1. **Clonar repositorio**
```bash
git clone <repository-url>
cd pedidos-app
```

2. **Instalar dependencias**
```bash
npm install
```

3. **Configurar Supabase Local**
```bash
# Instalar Supabase CLI
npm install -g supabase

# Iniciar Supabase local
npx supabase start

# Aplicar migraciones
npx supabase db reset
```

4. **Configurar variables de entorno**
```bash
# Copiar archivo de ejemplo
cp .env.example .env.local

# Editar .env.local con tus credenciales
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<tu-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<tu-service-role-key>
GOOGLE_SERVICE_ACCOUNT_CREDENTIALS=<json-credentials>
```

5. **Iniciar servidor de desarrollo**
```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000)

## 🗄️ Estructura del Proyecto

```
pedidos-app/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Rutas de autenticación
│   │   ├── login/
│   │   └── register/
│   ├── (dashboard)/              # Rutas protegidas
│   │   └── dashboard/
│   │       ├── businesses/       # Gestión de negocios
│   │       │   └── [businessId]/
│   │       │       ├── products/
│   │       │       ├── forms/
│   │       │       ├── orders/
│   │       │       ├── customers/
│   │       │       └── notifications/
│   │       └── admin/            # Panel de administración
│   ├── (public)/                 # Rutas públicas
│   │   └── f/[slug]/             # Formularios públicos
│   ├── api/                      # API Routes
│   │   ├── notifications/
│   │   └── google-drive/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/                   # Componentes React
│   ├── admin/
│   ├── businesses/
│   ├── customers/
│   ├── forms/
│   │   └── FormBuilder/
│   ├── layout/
│   ├── notifications/
│   ├── orders/
│   ├── products/
│   ├── public-forms/
│   └── ui/                       # shadcn/ui components
├── lib/                          # Utilidades y lógica
│   ├── supabase/
│   │   ├── client.ts
│   │   ├── server.ts
│   │   └── middleware.ts
│   ├── validations/              # Esquemas Zod
│   ├── auth.ts
│   ├── notifications.ts
│   ├── google-drive.ts
│   └── utils.ts
├── supabase/                     # Supabase config
│   ├── migrations/               # Migraciones SQL
│   └── seed.sql                  # Datos de ejemplo
├── types/                        # TypeScript types
│   └── database.ts
├── middleware.ts                 # Next.js middleware
└── package.json
```

## 🚀 Deploy

Ver [DEPLOY.md](./DEPLOY.md) para instrucciones detalladas de deployment en:
- Vercel (recomendado)
- Docker
- Railway

## ⚙️ Configuración

### Supabase

1. **Crear proyecto en Supabase**
2. **Aplicar migraciones**
3. **Configurar Storage bucket**
4. **Habilitar Auth providers**

### Telegram Bot

1. Hablar con @BotFather
2. Crear nuevo bot: `/newbot`
3. Copiar token
4. Enviar mensaje al bot
5. Obtener chat_id: `https://api.telegram.org/bot<TOKEN>/getUpdates`

### Google Chat

1. Crear espacio en Google Chat
2. Configurar webhook:
   - Espacio → Gestionar webhooks → Nuevo webhook
3. Copiar URL del webhook

### Google Drive

1. Ir a [Google Cloud Console](https://console.cloud.google.com)
2. Crear proyecto
3. Habilitar Google Drive API
4. Crear Service Account
5. Generar clave JSON
6. Compartir carpeta de Drive con email del Service Account
7. Copiar folder ID desde URL

### Superadmin

Para crear un superadmin:

```sql
-- En Supabase SQL Editor
INSERT INTO admin_users (user_id, is_super_admin)
VALUES ('<user-uuid>', true);
```

## 📚 Documentación Adicional

- [DEPLOY.md](./DEPLOY.md) - Guía de deployment
- [TESTING.md](./TESTING.md) - Guía de testing
- [PERFORMANCE.md](./PERFORMANCE.md) - Optimización y performance

## 🔒 Seguridad

- ✅ RLS Policies en todas las tablas
- ✅ Tenant isolation completo
- ✅ Middleware de autenticación
- ✅ Validación de formularios (Zod)
- ✅ Feature flags por tenant
- ✅ Protección de rutas admin
- ✅ Storage con políticas de acceso
- ✅ Variables de entorno para secrets
- ✅ HTTPS en producción

## 📈 Monitoreo (Recomendado)

- **Vercel Analytics** - Web Vitals y RUM
- **Sentry** - Error tracking
- **Posthog** - Product analytics
- **Uptime Robot** - Monitoring de disponibilidad

## 🤝 Contribución

1. Fork el proyecto
2. Crear rama de feature (`git checkout -b feature/AmazingFeature`)
3. Commit cambios (`git commit -m 'Add AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abrir Pull Request

## 📝 Licencia

Este proyecto es privado y propietario.

## 👥 Autores

- **Tu Nombre** - *Desarrollo inicial*

## 🙏 Agradecimientos

- Next.js team
- Supabase team
- shadcn/ui
- Comunidad open source
