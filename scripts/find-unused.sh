#!/bin/bash

echo "🔍 Buscando variables, funciones e imports no usados (TS6133)..."
echo ""

# Ejecutar TypeScript compiler y filtrar solo errores TS6133
OUTPUT=$(npx tsc --noEmit --noUnusedLocals --noUnusedParameters 2>&1 | grep "TS6133")

if [ -z "$OUTPUT" ]; then
  echo "✅ No se encontraron variables no usadas!"
  exit 0
fi

# Contar errores
COUNT=$(echo "$OUTPUT" | wc -l)
echo "⚠️  Encontrados $COUNT items no usados:"
echo ""

# Agrupar por tipo de archivo
echo "📊 Por tipo de archivo:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "$OUTPUT" | awk -F'(' '{print $1}' | awk -F'/' '{
  if ($1 == "app") print "app/"
  else if ($1 == "components") print "components/"
  else if ($1 == "lib") print "lib/"
  else print "otros/"
}' | sort | uniq -c | sort -rn

echo ""
echo "📝 Top 10 archivos con más problemas:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "$OUTPUT" | awk -F'(' '{print $1}' | sort | uniq -c | sort -rn | head -10

echo ""
echo "🔧 Lista completa de errores:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "$OUTPUT"

echo ""
echo "💡 Tips:"
echo "  - Para ver el detalle de un archivo específico:"
echo "    npm run check-unused 2>&1 | grep 'ruta/del/archivo.tsx'"
echo ""
echo "  - Para auto-remover algunos imports no usados:"
echo "    npm run lint:fix"
echo ""
echo "  - Si necesitas mantener una variable, prefijala con _:"
echo "    const _unusedVar = value"
