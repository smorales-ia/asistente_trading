// Cliente mínimo de Supabase para `pnpm backtest corrida` (RF-18): API REST y Storage por un `fetch` inyectable, con la
// clave del service role que entrega el environment de GitHub (`SUPABASE_SECRET_KEY`, solo en Actions).
// Ningún error lleva la clave ni el cuerpo de una respuesta del servicio (RNF-06): solo la operación y el código HTTP.
import type { Resultado } from '../prereg.ts'

export const VARIABLES = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'] as const

/** Opciones comunes de las subórdenes de `corrida` (todas inyectables en los tests). */
export interface OpcionesCorrida {
  /** Lo que sigue a la subórden (`['--firmado-por', 'cuenta']`). */
  argv: readonly string[]
  /** Raíz del paquete backtest: `config/`, `data/` y `results/`. */
  raiz: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
  sleep: (ms: number) => Promise<void>
  ahora: () => Date
  /** Corre otra orden de la misma CLI (`['correr', '--bloque', 'base']`) y devuelve su código de salida. */
  ejecutar: (argv: readonly string[]) => Promise<number>
  /**
   * Imprime un tramo del log de la corrida **apenas pasa**. En `backtest-corrida.yml` el paso grande es uno solo y
   * Actions muestra lo que el proceso escribe en el momento: sin esto el log del orquestador aparecía recién al final y
   * un corte duro (timeout del job, OOM) se lo llevaba entero, que es justo cuando hace falta saber dónde murió.
   * Sin `registrar` (los tests), los tramos se juntan y vuelven en `stdout`.
   */
  registrar?: (tramo: string) => void
}

export interface Cliente {
  url: string
  clave: string
  fetch: typeof fetch
}

/** Error con un mensaje que se puede imprimir (sin clave ni cuerpo). */
export class ErrorCorrida extends Error {}

export const fallo = (stdout: string, mensaje: string): Resultado => ({ codigo: 1, stdout, stderr: `corrida: ${mensaje}\n` })

/**
 * ¿La URL tiene un host completo? En `backtest-corrida.yml`, `SUPABASE_URL` se arma como
 * `https://${{ secrets.SUPABASE_PROJECT_REF }}.supabase.co`: si ese secreto falta en el environment, la variable NO
 * queda vacía —queda `https://.supabase.co`, con una etiqueta vacía al principio— y pasaba el control de arriba. La
 * corrida moría mucho después con un error de red opaco, en vez de decir que falta el secreto (RF-18 S1).
 */
function hostIncompleto(url: string): boolean {
  let host: string
  try {
    host = new URL(url).hostname
  } catch {
    return true
  }
  return host === '' || host.split('.').some((etiqueta) => etiqueta === '')
}

/** Arma el cliente desde el entorno; si falta una variable, devuelve el mensaje que las nombra. */
export function crearCliente(env: OpcionesCorrida['env'], f: typeof fetch): Cliente | string {
  const faltan = VARIABLES.filter((v) => !env[v])
  if (faltan.length) return `faltan las variables de entorno ${faltan.join(' y ')}; no se hizo nada`
  const url = String(env['SUPABASE_URL']).replace(/\/+$/, '')
  if (hostIncompleto(url))
    return 'SUPABASE_URL no tiene un host completo (¿falta el secreto SUPABASE_PROJECT_REF en el environment?); no se hizo nada'
  return { url, clave: String(env['SUPABASE_SECRET_KEY']), fetch: f }
}

export function cabeceras(c: Cliente, extra: Record<string, string> = {}): Record<string, string> {
  return { apikey: c.clave, Authorization: `Bearer ${c.clave}`, ...extra }
}

interface Pedido {
  metodo?: string
  cuerpo?: NonNullable<RequestInit['body']>
  extra?: Record<string, string>
}

/** Hace la llamada; un fallo de red se vuelve ErrorCorrida sin el detalle del entorno. */
export async function llamar(c: Cliente, ruta: string, que: string, p: Pedido = {}): Promise<Response> {
  try {
    const init: RequestInit = { method: p.metodo ?? 'GET', headers: cabeceras(c, p.extra) }
    if (p.cuerpo !== undefined) init.body = p.cuerpo
    return await c.fetch(`${c.url}${ruta}`, init)
  } catch {
    throw new ErrorCorrida(`no se pudo ${que} (error de red)`)
  }
}

/** Como `llamar`, pero exige una respuesta 2xx. */
export async function pedir(c: Cliente, ruta: string, que: string, p: Pedido = {}): Promise<Response> {
  const r = await llamar(c, ruta, que, p)
  if (!r.ok) throw new ErrorCorrida(`la base respondió ${r.status} al ${que}`)
  return r
}

/** GET a la API REST que devuelve un arreglo de filas. */
export async function leerFilas(c: Cliente, ruta: string, que: string): Promise<Record<string, unknown>[]> {
  const r = await pedir(c, ruta, que, { extra: { Accept: 'application/json' } })
  let cuerpo: unknown
  try {
    cuerpo = await r.json()
  } catch {
    throw new ErrorCorrida(`la respuesta al ${que} no es JSON`)
  }
  if (!Array.isArray(cuerpo)) throw new ErrorCorrida(`la respuesta al ${que} no es una lista de filas`)
  return cuerpo.filter((f): f is Record<string, unknown> => f !== null && typeof f === 'object' && !Array.isArray(f))
}

/** POST con cuerpo JSON (tabla o RPC) que exige 2xx. */
export async function escribir(c: Cliente, ruta: string, que: string, cuerpo: unknown): Promise<void> {
  await pedir(c, ruta, que, {
    metodo: 'POST',
    cuerpo: JSON.stringify(cuerpo),
    extra: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
  })
}

/**
 * Como `escribir`, pero si la base responde 404 (la RPC todavía no existe: `supabase-deploy.yml` aplica la migración en
 * paralelo, o PostgREST aún no recargó su caché de esquema) espera y reintenta, con las rondas y la pausa de
 * `esperarEsquema`. Cualquier otro error corta de inmediato. Corrida 51639396332 (24-dic-2026): la firma llamó
 * `refirmar_preregistro` 25 s antes de que la migración 0011 terminara de aplicarse.
 */
export async function escribirEsperandoRpc(c: Cliente, sleep: (ms: number) => Promise<void>, ruta: string, que: string, cuerpo: unknown): Promise<void> {
  for (let ronda = 1; ronda <= RONDAS_ESQUEMA; ronda++) {
    const r = await llamar(c, ruta, que, {
      metodo: 'POST',
      cuerpo: JSON.stringify(cuerpo),
      extra: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    })
    if (r.ok) return
    if (r.status !== 404) throw new ErrorCorrida(`la base respondió ${r.status} al ${que}`)
    if (ronda < RONDAS_ESQUEMA) await sleep(PAUSA_ESQUEMA_MS)
  }
  throw new ErrorCorrida(
    `la base respondió 404 al ${que} durante ${RONDAS_ESQUEMA} rondas de ${PAUSA_ESQUEMA_MS / 1000} s (¿terminó supabase-deploy con la migración que la crea?); no se escribió nada`,
  )
}

/** Tablas del backtest que deben estar en la base antes de firmar (migraciones 0003 a 0006). */
export const TABLAS_ESQUEMA = ['preregistros', 'criterios', 'backtests', 'combinaciones'] as const
export const RONDAS_ESQUEMA = 20
export const PAUSA_ESQUEMA_MS = 30_000

/**
 * Espera a que el esquema del backtest esté en la base: `supabase-deploy.yml` aplica las migraciones del mismo merge en
 * paralelo (RF-18 S2). Un 404 de una tabla es «todavía no está»: pausa y otra ronda (hasta 20). Otro código, error.
 * Pide `select=*`, no una columna: `criterios` no tiene `id` (su clave es `version`) y PostgREST responde 400 a una
 * columna que no existe (corrida del 5-dic-2026).
 */
export async function esperarEsquema(c: Cliente, sleep: (ms: number) => Promise<void>): Promise<void> {
  for (let ronda = 1; ronda <= RONDAS_ESQUEMA; ronda++) {
    let falta = false
    for (const tabla of TABLAS_ESQUEMA) {
      const que = `revisar la tabla ${tabla}`
      const r = await llamar(c, `/rest/v1/${tabla}?select=*&limit=1`, que, { extra: { Accept: 'application/json' } })
      if (r.status === 404) {
        falta = true
        break
      }
      if (!r.ok) throw new ErrorCorrida(`la base respondió ${r.status} al ${que}`)
    }
    if (!falta) return
    if (ronda < RONDAS_ESQUEMA) await sleep(PAUSA_ESQUEMA_MS)
  }
  throw new ErrorCorrida(
    `el esquema del backtest no está en la base tras ${RONDAS_ESQUEMA} rondas de ${PAUSA_ESQUEMA_MS / 1000} s (¿terminó supabase-deploy?); no se escribió nada`,
  )
}

/**
 * Espera a que `tabla` tenga la columna `columna` (una migración nueva aplicada en paralelo por `supabase-deploy.yml`):
 * PostgREST responde 400 (42703) mientras la columna no exista. Mismas rondas y pausa que `esperarEsquema`.
 */
export async function esperarColumna(c: Cliente, sleep: (ms: number) => Promise<void>, tabla: string, columna: string): Promise<void> {
  const que = `revisar la columna ${tabla}.${columna}`
  for (let ronda = 1; ronda <= RONDAS_ESQUEMA; ronda++) {
    const r = await llamar(c, `/rest/v1/${tabla}?select=${columna}&limit=1`, que, { extra: { Accept: 'application/json' } })
    if (r.ok) return
    if (r.status !== 400 && r.status !== 404) throw new ErrorCorrida(`la base respondió ${r.status} al ${que}`)
    if (ronda < RONDAS_ESQUEMA) await sleep(PAUSA_ESQUEMA_MS)
  }
  throw new ErrorCorrida(
    `la columna ${tabla}.${columna} no está en la base tras ${RONDAS_ESQUEMA} rondas de ${PAUSA_ESQUEMA_MS / 1000} s (¿terminó supabase-deploy con la migración 0010?); no se escribió nada`,
  )
}

/** Fila del pre-registro vigente (id, firmado_en, canonical_hash y oos_corrido) o null si no hay. */
export async function preregistroVigente(
  c: Cliente,
): Promise<{ id: string; firmado: boolean; canonicalHash: string | null; oosCorrido: boolean } | null> {
  const filas = await leerFilas(
    c,
    '/rest/v1/preregistros?select=id,firmado_en,canonical_hash,oos_corrido&vigente=eq.true',
    'consultar el pre-registro vigente',
  )
  const f = filas[0]
  if (!f || typeof f['id'] !== 'string' || f['id'] === '') return null
  return {
    id: f['id'],
    firmado: f['firmado_en'] !== null && f['firmado_en'] !== undefined && f['firmado_en'] !== '',
    canonicalHash: typeof f['canonical_hash'] === 'string' ? f['canonical_hash'] : null,
    oosCorrido: f['oos_corrido'] === true,
  }
}

/** Valor de `--<nombre> <valor>` no vacío, o null. */
export function bandera(argv: readonly string[], nombre: string): string | null {
  const i = argv.indexOf(nombre)
  if (i < 0) return null
  const v = argv[i + 1]
  return v === undefined || v.trim() === '' || v.startsWith('--') ? null : v
}
