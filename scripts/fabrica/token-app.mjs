#!/usr/bin/env node
// Token de instalación de la GitHub App del motor de respaldo (ADR-060). Node puro, sin dependencias.
// Lo corre `.github/workflows/fabrica-motor.yml` en un paso propio, con la llave de la App solo en el env de ese paso:
//   RESPALDO_APP_ID   (variable del repo: el App ID, no es secreto)
//   RESPALDO_APP_KEY  (secreto del environment fabrica-respaldo: la llave privada .pem)
//   GITHUB_OUTPUT     (archivo de salidas del paso; ahí deja token=<token>)
// Arma un JWT RS256 (node:crypto), pide la instalación de la App en el repo de la config y saca un token de 1 h
// limitado a ese repo, con permisos de contenido, pull requests e issues (nunca workflows ni administración).
// El token NUNCA se imprime: solo «::add-mask::» (para que GitHub lo tape en todo el log) y la salida del paso.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { configFactory } from './config.mjs'

const API = 'https://api.github.com'
export const PERMISOS = Object.freeze({ contents: 'write', pull_requests: 'write', issues: 'write' })

const b64url = (b) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')

/** JWT RS256 de la App: válido 10 min (iat 60 s antes por el reloj del runner, exp 9 min después). */
export function jwtDeApp({ appId, llave, ahora = Math.floor(Date.now() / 1000) }) {
  if (!/^\d+$/.test(String(appId ?? ''))) throw new Error('falta RESPALDO_APP_ID (el número de la App)')
  if (!llave || !/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(llave)) throw new Error('falta RESPALDO_APP_KEY (la llave privada .pem de la App)')
  const cabeza = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const cuerpo = b64url(JSON.stringify({ iat: ahora - 60, exp: ahora + 540, iss: String(appId) }))
  const firma = crypto.createSign('RSA-SHA256').update(`${cabeza}.${cuerpo}`).sign(llave)
  return `${cabeza}.${cuerpo}.${b64url(firma)}`
}

/** Token de instalación del repo `dueño/nombre`. Devuelve { token, expira }. Lanza con un mensaje sin secretos. */
export async function tokenDeInstalacion({ appId, llave, repo, fetch: f = globalThis.fetch, ahora }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('repo inválido')
  const jwt = jwtDeApp({ appId, llave, ahora })
  const cab = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${jwt}`, 'X-GitHub-Api-Version': '2022-11-28' }
  const inst = await f(`${API}/repos/${repo}/installation`, { headers: cab })
  if (!inst.ok) throw new Error(`la App no está instalada en el repo o su llave no sirve (GitHub respondió ${inst.status})`)
  const { id } = await inst.json()
  if (!Number.isInteger(id)) throw new Error('GitHub no devolvió el id de la instalación')
  const r = await f(`${API}/app/installations/${id}/access_tokens`, {
    method: 'POST', headers: { ...cab, 'Content-Type': 'application/json' },
    body: JSON.stringify({ repositories: [repo.split('/')[1]], permissions: PERMISOS }),
  })
  if (!r.ok) throw new Error(`no pude sacar el token de la App (GitHub respondió ${r.status})`)
  const d = await r.json()
  if (typeof d?.token !== 'string' || !d.token) throw new Error('GitHub no devolvió el token')
  return { token: d.token, expira: d.expires_at ?? null }
}

/** Paso del workflow: máscara + salida del paso. Nunca escribe el token en otro lado. */
export async function principal(env = process.env, { fetch: f = globalThis.fetch, escribir = (t) => process.stdout.write(t), anexar = fs.appendFileSync } = {}) {
  if (!env.GITHUB_OUTPUT) throw new Error('falta GITHUB_OUTPUT (este script corre como paso de un workflow)')
  const repo = configFactory().repo.github
  const { token, expira } = await tokenDeInstalacion({ appId: env.RESPALDO_APP_ID, llave: env.RESPALDO_APP_KEY, repo, fetch: f })
  escribir(`::add-mask::${token}\n`)
  anexar(env.GITHUB_OUTPUT, `token=${token}\n`)
  escribir(`Token de la App listo (vence ${expira ?? 'en 1 h'}).\n`)
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (esPrincipal) principal().catch((err) => { console.error(`ERROR: ${err.message}`); process.exit(1) })
