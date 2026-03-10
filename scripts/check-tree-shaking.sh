#!/bin/bash

# Script para verificar tree shaking en el proyecto
# Analiza el bundle y detecta problemas de optimización

echo "🌲 Analizando Tree Shaking en el proyecto..."
echo ""

# Verificar que existe el build
if [ ! -d ".next" ]; then
  echo "❌ No se encontró .next/. Ejecuta 'npm run build' primero."
  exit 1
fi

echo "1️⃣  Verificando configuración de Next.js..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if grep -q "sideEffects" package.json; then
  echo "✅ package.json tiene 'sideEffects' configurado"
else
  echo "⚠️  package.json NO tiene 'sideEffects' (se asume true)"
fi
echo ""

echo "2️⃣  Analizando importaciones problemáticas..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Buscar import * (malo para tree shaking)
STAR_IMPORTS=$(grep -r "import \* as" --include="*.tsx" --include="*.ts" --exclude-dir=node_modules --exclude-dir=.next . 2>/dev/null | wc -l)
echo "⚠️  Importaciones con 'import * as': $STAR_IMPORTS"
if [ "$STAR_IMPORTS" -gt 5 ]; then
  echo "   (Impide tree shaking - considera named imports)"
fi
echo ""

echo "3️⃣  Librerías grandes en el bundle del servidor..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
find .next/server -type f -name "*.js" ! -name "*.map" -exec grep -l "recharts\|@supabase\|nodemailer" {} \; 2>/dev/null | head -5 | while read file; do
  SIZE=$(du -h "$file" | awk '{print $1}')
  echo "  $SIZE  $file"
done
echo ""

echo "4️⃣  Chunks del cliente (tree shaking aplicado)..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
find .next/static -type f -name "*.js" ! -name "*.map" | head -5 | while read file; do
  SIZE=$(du -h "$file" | awk '{print $1}')
  echo "  $SIZE  $file"
done
echo ""

echo "5️⃣  Verificando node_modules de dependencias..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Verificar si las dependencias grandes tienen sideEffects
check_side_effects() {
  local pkg=$1
  if [ -f "node_modules/$pkg/package.json" ]; then
    if grep -q '"sideEffects"' "node_modules/$pkg/package.json"; then
      local value=$(grep '"sideEffects"' "node_modules/$pkg/package.json" | head -1)
      echo "  ✅ $pkg: $value"
    else
      echo "  ⚠️  $pkg: sideEffects no especificado (no optimizable)"
    fi
  fi
}

check_side_effects "recharts"
check_side_effects "@supabase/supabase-js"
check_side_effects "nodemailer"
check_side_effects "lucide-react"
echo ""

echo "📊 Resumen de Tree Shaking:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ "$STAR_IMPORTS" -gt 10 ]; then
  echo "❌ Tree shaking LIMITADO - muchas importaciones con *"
elif [ "$STAR_IMPORTS" -gt 5 ]; then
  echo "⚠️  Tree shaking PARCIAL - algunas optimizaciones posibles"
else
  echo "✅ Tree shaking BUENO - pocas importaciones problemáticas"
fi

echo ""
echo "💡 Recomendaciones:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1. Reemplaza 'import * as X' por importaciones específicas"
echo "2. Usa dynamic imports para componentes pesados"
echo "3. Configura 'sideEffects: false' en package.json"
echo "4. Verifica que librerías grandes soporten tree shaking"
echo ""
echo "📖 Más info en TREE_SHAKING.md"
