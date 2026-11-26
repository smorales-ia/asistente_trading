#!/usr/bin/env node
// Validación sin red de `supabase/` (job `validar` de .github/workflows/supabase-deploy.yml; también a mano):
//   node scripts/producto/supabase-validar.mjs
// Revisa lo que se puede ver sin una base: que exista supabase/config.toml, que cada migración se llame
// NNNN_<nombre>.sql con número de 4 dígitos, único y correlativo desde 0001, que no esté vacía ni traiga un secreto
// con forma conocida, y que cada tabla nueva active RLS en la misma migración (skill plataforma-datos).
// Código de salida: 0 = bien · 1 = problemas (los lista).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = process.cwd()
const DIR = join(RAIZ, 'supabase', 'migrations')
const SECRETOS = [
  ['clave secreta de Supabase', /\bsb_secret_[A-Za-z0-9_-]{20,}/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/],
  ['token de Doppler', /\bdp\.(?:st|pt|sa|ct)\.[A-Za-z0-9_-]{20,}/],
  ['contraseña en una URL', /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@/i],
]

export function revisar(raiz = RAIZ) {
  const p = []
  if (!existsSync(join(raiz, 'supabase', 'config.toml'))) p.push('falta supabase/config.toml')
  let nombres = []
  try { nombres = readdirSync(join(raiz, 'supabase', 'migrations')).filter((n) => n.endsWith('.sql')).sort() } catch { p.push('falta supabase/migrations/'); return p }
  if (!nombres.length) p.push('supabase/migrations/ está vacío')
  const numeros = []
  for (const n of nombres) {
    const m = /^(\d{4})_([a-z0-9_]+)\.sql$/.exec(n)
    if (!m) { p.push(`${n}: el nombre debe ser NNNN_<nombre_en_minusculas>.sql`); continue }
    numeros.push(Number(m[1]))
    const texto = readFileSync(join(raiz, 'supabase', 'migrations', n), 'utf8')
    if (!texto.trim()) p.push(`${n}: está vacía`)
    for (const [que, re] of SECRETOS) if (re.test(texto)) p.push(`${n}: parece traer un secreto (${que})`)
    const tablas = [...texto.matchAll(/create table(?: if not exists)?\s+(?:public\.)?([a-z_][a-z0-9_]*)/gi)].map((x) => x[1].toLowerCase())
    for (const t of tablas) {
      const rls = new RegExp(`alter table\\s+(?:public\\.)?${t}\\s+enable row level security`, 'i')
      if (!rls.test(texto)) p.push(`${n}: la tabla «${t}» se crea sin «enable row level security» en la misma migración (RNF-04)`)
    }
  }
  const unicos = new Set(numeros)
  if (unicos.size !== numeros.length) p.push('hay dos migraciones con el mismo número')
  numeros.sort((a, b) => a - b).forEach((n, i) => { if (n !== i + 1) p.push(`numeración no correlativa: se esperaba ${String(i + 1).padStart(4, '0')} y hay ${String(n).padStart(4, '0')}`) })
  return p
}

if (process.argv[1] && /supabase-validar\.mjs$/.test(process.argv[1])) {
  const p = revisar()
  if (p.length) { console.error(`supabase-validar: ${p.length} problema(s)\n- ${p.join('\n- ')}`); process.exit(1) }
  console.log(`OK · supabase/: ${readdirSync(DIR).filter((n) => n.endsWith('.sql')).length} migración(es) bien formadas, con RLS y sin secretos`)
}
