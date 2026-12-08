// `pnpm backtest prereg` (RF-02 · RN-25): hash del pre-registro, línea `canonical_hash:` de `prereg.md` y fila vigente
// en `preregistros`.
//   - Hash = canonicalHash de { params, criteria, instruments, prereg }: los yaml como objetos y `prereg` = texto de
//     `prereg.md` sin su línea `canonical_hash:` (así el orden de las claves no cuenta y cualquier valor sí).
//   - `--solo-archivo`: escribe solo la línea del hash; no lee el entorno ni llama a la base.
//   - Sin esa marca: exige SUPABASE_URL y SUPABASE_SECRET_KEY (las del workflow, RF-18), consulta la fila vigente por
//     la API REST y la crea si no hay (RNF-03: con la misma vigente no escribe; con otra distinta, falla).
// Nunca imprime la clave ni el cuerpo de una respuesta de la base (RNF-06).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { canonicalHash } from 'radar-core'
import { ARCHIVOS, CARPETA_CONFIG, leerConfiguracion } from './config.ts'

const LINEA_HASH = /^canonical_hash:.*$/
const VARIABLES = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'] as const

export interface Resultado {
  codigo: number
  stdout: string
  stderr: string
}

export interface OpcionesPrereg {
  argv: readonly string[]
  carpeta?: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
}

/** Texto de `prereg.md` sin su línea `canonical_hash:`. */
export function sinLineaHash(md: string): string {
  return md
    .split('\n')
    .filter((l) => !LINEA_HASH.test(l))
    .join('\n')
}

/** Hash canónico del pre-registro de `carpeta`. */
export async function hashPrereg(carpeta: string = CARPETA_CONFIG): Promise<string> {
  const c = leerConfiguracion(carpeta)
  return canonicalHash({ params: c.params, criteria: c.criteria, instruments: c.instruments, prereg: sinLineaHash(c.prereg) })
}

/** Reescribe solo la línea `canonical_hash:` de `prereg.md` (si cambió). Devuelve el texto final del archivo. */
function escribirHash(carpeta: string, hash: string): string {
  const ruta = join(carpeta, ARCHIVOS.prereg)
  const md = readFileSync(ruta, 'utf8')
  const lineas = md.split('\n')
  const indices = lineas.flatMap((l, i) => (LINEA_HASH.test(l) ? [i] : []))
  if (indices.length !== 1) throw new Error(`${ARCHIVOS.prereg} debe tener exactamente una línea «canonical_hash:» (tiene ${indices.length})`)
  const nueva = `canonical_hash: ${hash}`
  if (lineas[indices[0] as number] === nueva) return md
  lineas[indices[0] as number] = nueva
  const texto = lineas.join('\n')
  writeFileSync(ruta, texto)
  return texto
}

function cabeceras(clave: string, extra: Record<string, string> = {}): Record<string, string> {
  return { apikey: clave, Authorization: `Bearer ${clave}`, ...extra }
}

const error = (stdout: string, mensaje: string): Resultado => ({ codigo: 1, stdout, stderr: `prereg: ${mensaje}\n` })

export async function ejecutarPrereg(opciones: OpcionesPrereg): Promise<Resultado> {
  const carpeta = opciones.carpeta ?? CARPETA_CONFIG
  const soloArchivo = opciones.argv.includes('--solo-archivo')
  let hash: string
  try {
    hash = await hashPrereg(carpeta)
  } catch (e) {
    return error('', `no se pudo leer la configuración (${(e as Error).message})`)
  }

  if (soloArchivo) {
    try {
      escribirHash(carpeta, hash)
    } catch (e) {
      return error('', (e as Error).message)
    }
    return { codigo: 0, stdout: `canonical_hash: ${hash}\n`, stderr: '' }
  }

  const faltan = VARIABLES.filter((v) => !opciones.env[v])
  if (faltan.length) return error('', `faltan las variables de entorno ${faltan.join(' y ')}; no se escribió nada`)
  const url = String(opciones.env['SUPABASE_URL']).replace(/\/+$/, '')
  const clave = String(opciones.env['SUPABASE_SECRET_KEY'])

  let contenido: string
  try {
    contenido = escribirHash(carpeta, hash)
  } catch (e) {
    return error('', (e as Error).message)
  }
  let out = `canonical_hash: ${hash}\n`
  const tabla = `${url}/rest/v1/preregistros`

  let filas: { canonical_hash?: unknown }[]
  try {
    const r = await opciones.fetch(`${tabla}?select=id,canonical_hash&vigente=eq.true`, {
      method: 'GET',
      headers: cabeceras(clave, { Accept: 'application/json' }),
    })
    if (!r.ok) return error(out, `la base respondió ${r.status} al consultar el pre-registro vigente`)
    const cuerpo: unknown = await r.json()
    filas = Array.isArray(cuerpo) ? (cuerpo as { canonical_hash?: unknown }[]) : []
  } catch {
    return error(out, 'no se pudo consultar el pre-registro vigente en la base')
  }

  if (filas.length) {
    const vigente = String(filas[0]?.canonical_hash ?? '')
    if (vigente === hash) return { codigo: 0, stdout: `${out}la fila vigente de preregistros ya tiene este hash: no se escribe nada\n`, stderr: '' }
    return error(out, `los archivos (${hash}) no coinciden con la fila vigente de preregistros (${vigente}); no se escribió nada`)
  }

  try {
    const r = await opciones.fetch(tabla, {
      method: 'POST',
      headers: cabeceras(clave, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({ canonical_hash: hash, contenido_md: contenido, vigente: true }),
    })
    if (!r.ok) return error(out, `la base respondió ${r.status} al registrar el pre-registro`)
  } catch {
    return error(out, 'no se pudo registrar el pre-registro en la base')
  }
  out += 'fila vigente registrada en preregistros (sin firmar: la firma la hace el workflow de la corrida)\n'
  return { codigo: 0, stdout: out, stderr: '' }
}
