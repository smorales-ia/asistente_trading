#!/usr/bin/env node
// Secretos de pruebas para el motor de respaldo (ADR-060): baja la config `dev` de la plataforma de secretos
// (plataformas.secretos de la config; su API es api.doppler.com) a `.env.local`, como hace en la nube el hook
// doppler-env.mjs. Node puro, sin dependencias. Lo corre `.github/workflows/fabrica-motor.yml` en un paso propio:
//   DOPPLER_TOKEN_RESPALDO  token de servicio de solo lectura de la config dev (secreto del environment
//                           fabrica-respaldo, distinto del de la nube para revocarlos por separado). Solo en ese paso:
//                           el agente nunca lo ve.
// Escribe `.env.local` (modo 0600) en la carpeta actual y marca cada valor con «::add-mask::» para que GitHub lo tape
// en todo el log. Al final dice solo cuántas variables hay; nunca un nombre con su valor.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'

export const URL_DESCARGA = 'https://api.doppler.com/v3/configs/config/secrets/download?format=json'
const NOMBRE = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Un valor en formato .env: tal cual si es simple; entre comillas dobles (con \\, \" y \n escapados) si no. */
export function valorEnv(v) {
  const s = String(v ?? '')
  if (/^[\w@%+=:,./-]*$/.test(s)) return s
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n').replace(/\$/g, '\\$')}"`
}

/** Texto del .env.local a partir del JSON de la descarga. Nombres raros se descartan. Devuelve { texto, valores, n }. */
export function armarEnv(datos) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Error('la descarga no trajo un objeto de variables')
  const claves = Object.keys(datos).filter((k) => NOMBRE.test(k)).sort()
  const texto = claves.map((k) => `${k}=${valorEnv(datos[k])}`).join('\n') + (claves.length ? '\n' : '')
  const valores = claves.map((k) => String(datos[k] ?? '')).filter((v) => v.trim() !== '')
  return { texto, valores, n: claves.length }
}

export async function principal(env = process.env, {
  fetch: f = globalThis.fetch, escribir = (t) => process.stdout.write(t), destino = path.join(process.cwd(), '.env.local'),
} = {}) {
  const plataforma = configFactory().plataformas.secretos.nombre
  const token = env.DOPPLER_TOKEN_RESPALDO
  if (!token) throw new Error(`falta DOPPLER_TOKEN_RESPALDO (token de solo lectura de la config dev de ${plataforma})`)
  const r = await f(URL_DESCARGA, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) })
  if (!r.ok) throw new Error(`${plataforma} respondió ${r.status} al bajar la config`)
  const { texto, valores, n } = armarEnv(await r.json())
  // Primero las máscaras: así ningún valor aparece en claro aunque algo lo imprima después.
  for (const v of valores) for (const linea of v.split(/\r?\n/)) if (linea.trim()) escribir(`::add-mask::${linea}\n`)
  fs.writeFileSync(destino, texto, { mode: 0o600 })
  try { fs.chmodSync(destino, 0o600) } catch { /* Windows: sin permisos POSIX */ }
  escribir(`${plataforma}: ${n} variables en .env.local\n`)
  return n
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) principal().catch((err) => { console.error(`ERROR: ${err.message}`); process.exit(1) })
