# Validación de Imports y Código No Usado

Este documento describe las herramientas configuradas para detectar y limpiar imports no usados en el proyecto.

## 🛠️ Herramientas Configuradas

### 1. **ESLint** (Recomendado para desarrollo diario)
Detecta imports y variables no usadas en tiempo real.

**Comandos:**
```bash
# Ver todos los problemas de linting (incluye imports no usados)
npm run lint

# Auto-fix de problemas que se pueden corregir automáticamente
npm run lint:fix
```

**Configuración:** [eslint.config.mjs](eslint.config.mjs)
- Regla: `@typescript-eslint/no-unused-vars` configurada para detectar imports no usados
- Auto-fix activado para remover imports innecesarios

**Integración con VS Code:**
- ESLint mostrará warnings/errors en tiempo real mientras codificas
- Puedes configurar auto-fix on save en VS Code

### 2. **TypeScript Compiler** (Validación estricta)
Detección más estricta de código no usado incluyendo parámetros y variables locales.

**Comando:**
```bash
# Verificar imports y variables no usadas
npm run check-unused
```

**Equivalente a:**
```bash
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
```

**Output:**
- Muestra archivo, línea y descripción de cada import/variable no usada
- Más estricto que ESLint (incluye parámetros de funciones)
- No tiene auto-fix, solo reporta

### 3. **Knip** (Análisis de dependencias)
Detecta dependencias npm y archivos completos no usados.

**Comando:**
```bash
# Verificar dependencias y exports no usados
npm run check-deps
```

**Detecta:**
- Dependencias en `package.json` que no se usan
- Exports de módulos que nadie importa
- Archivos completos que no se referencian

**Configuración:** [knip.json](knip.json)

## 📊 Comparación de Herramientas

| Herramienta | Detecta | Auto-fix | Velocidad | Uso Recomendado |
|-------------|---------|----------|-----------|-----------------|
| **ESLint** | Imports, variables | ✅ Sí | ⚡ Rápido | Desarrollo diario |
| **TypeScript** | Imports, variables, parámetros | ❌ No | 🐢 Lento | Build/CI |
| **Knip** | Dependencias, archivos | ❌ No | ⚡ Rápido | Limpieza mensual |

## 🔧 Configuración de VS Code (Recomendado)

Agrega esto a tu `.vscode/settings.json` para auto-fix al guardar:

```json
{
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "eslint.validate": [
    "javascript",
    "javascriptreact",
    "typescript",
    "typescriptreact"
  ]
}
```

## 🚀 Workflow Recomendado

### Durante desarrollo:
1. ESLint se ejecutará automáticamente y mostrará warnings
2. Usa `npm run lint:fix` ocasionalmente para limpiar imports

### Antes de commit:
```bash
npm run lint
```

### Antes de PR/deploy:
```bash
npm run check-unused  # Validación estricta
npm run build         # Asegura que compila
```

### Limpieza mensual:
```bash
npm run check-deps    # Verifica dependencias no usadas
```

## 📋 Ejemplos de Detección

### Imports no usados:
```typescript
// ❌ Detectado por ESLint y TypeScript
import { useState, useEffect } from 'react'  // useEffect no usado

export function Component() {
  const [count, setCount] = useState(0)
  return <div>{count}</div>
}
```

### Variables no usadas:
```typescript
// ❌ Detectado por TypeScript (más estricto)
function hello(name: string, age: number) {  // age no usado
  console.log(name)
}
```

### Dependencias no usadas:
```bash
# ❌ Detectado por Knip
# "lodash" en package.json pero no se importa en ningún archivo
npm run check-deps
```

## 🎯 Reglas de ESLint Configuradas

```javascript
"@typescript-eslint/no-unused-vars": [
  "error",
  {
    "argsIgnorePattern": "^_",      // Ignora args que empiecen con _
    "varsIgnorePattern": "^_",       // Ignora vars que empiecen con _
    "caughtErrorsIgnorePattern": "^_", // Ignora catch(_e) → catch(_e)
    "ignoreRestSiblings": true       // Permite ...rest patterns
  }
]
```

## 💡 Tips

1. **Prefija con `_` para ignorar:**
   ```typescript
   // Si necesitas declarar pero no usar
   function handler(_event: Event, data: Data) {
     console.log(data)
   }
   ```

2. **Usa type imports cuando sea posible:**
   ```typescript
   // Mejor para tree-shaking
   import type { User } from './types'
   import { createUser } from './api'
   ```

3. **Ejecuta validaciones antes de commits grandes:**
   ```bash
   npm run lint:fix && npm run check-unused
   ```

## 📈 Métricas del Proyecto

Después de la limpieza inicial:
- ✅ **0** dependencias npm no usadas (verificado por Knip)
- ✅ **0** import statements con `import * as` (mejor tree-shaking)
- ⚠️ **~300** imports/variables no usadas detectadas por ESLint (en proceso de limpieza)

## 🔗 Referencias

- [ESLint no-unused-vars](https://typescript-eslint.io/rules/no-unused-vars/)
- [TypeScript Compiler Options](https://www.typescriptlang.org/tsconfig#noUnusedLocals)
- [Knip Documentation](https://knip.dev/)
