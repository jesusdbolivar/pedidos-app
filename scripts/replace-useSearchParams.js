#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs').promises
const path = require('path')

const IGNORES = ['node_modules', '.next', '.git', 'dist', 'out', 'build']

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const p = path.join(dir, entry.name)
    if (IGNORES.includes(entry.name)) continue
    if (entry.isDirectory()) await walk(p)
    else {
      if (/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
        await processFile(p)
      }
    }
  }
}

async function processFile(file) {
  const text = await fs.readFile(file, 'utf8')
  if (!text.includes('useSearchParams')) return

  let updated = text

  // 1) Remove useSearchParams from named import from 'next/navigation'
  updated = updated.replace(/import\s*\{([\s\S]*?)\}\s*from\s*['"]next\/navigation['"];?/g, (m, group) => {
    const parts = group.split(',').map(s => s.trim()).filter(Boolean)
    const filtered = parts.filter(p => p !== 'useSearchParams')
    if (filtered.length === 0) return ''
    return `import { ${filtered.join(', ')} } from 'next/navigation'`
  })

  // 2) Replace any call to (typeof window === 'undefined' ? new URLSearchParams('') : new URLSearchParams(window.location.search)) with a safe URLSearchParams fallback
  const replacement = "(typeof window === 'undefined' ? new URLSearchParams('') : new URLSearchParams(window.location.search))"
  updated = updated.split(`(typeof window === 'undefined' ? new URLSearchParams('') : new URLSearchParams(window.location.search))`).join(replacement)

  if (updated !== text) {
    await fs.writeFile(file, updated, 'utf8')
    
  }
}

async function main() {
  const root = process.cwd()
  await walk(root)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
