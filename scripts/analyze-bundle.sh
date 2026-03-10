#!/bin/bash

echo "📦 Analizando tamaño del bundle..."
echo ""

# Verificar si existe .next
if [ ! -d ".next" ]; then
  echo "❌ No se encontró el directorio .next"
  echo "   Ejecuta 'npm run build' primero"
  exit 1
fi

echo "1️⃣  Tamaño total del build:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
du -sh .next

echo ""
echo "2️⃣  Tamaño por tipo:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📂 Servidor (SSR):"
du -sh .next/server 2>/dev/null || echo "   No hay server bundle"
echo "📂 Cliente (CSR):"
du -sh .next/static 2>/dev/null || echo "   No hay static bundle"

echo ""
echo "3️⃣  Top 10 archivos más grandes (servidor):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
find .next/server -type f -exec du -h {} + 2>/dev/null | sort -rh | head -10

echo ""
echo "4️⃣  Top 10 archivos más grandes (cliente):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
find .next/static -type f -name "*.js" -exec du -h {} + 2>/dev/null | sort -rh | head -10

echo ""
echo "5️⃣  Total de chunks del cliente:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
find .next/static/chunks -name "*.js" | wc -l
echo "   archivos JavaScript"

echo ""
echo "✅ Análisis completado"
