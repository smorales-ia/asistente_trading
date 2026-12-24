import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'yaml'
import { ejecutarFirmar } from './firmar.ts'

// RF-18 · C1 a C8 (`pnpm backtest corrida firmar`).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarFirmar({ argv, raiz, env, fetch, sleep, ahora, ejecutar }): Promise<{ codigo; stdout; stderr }>
//     argv = lo que sigue a `corrida firmar` (`['--firmado-por', 'usuario']`); raiz = carpeta del paquete (config/, data/,
//     results/); env = variables (SUPABASE_URL, SUPABASE_SECRET_KEY, GITHUB_OUTPUT); fetch, sleep y ahora = dobles;
//     ejecutar(argv) corre otra orden de la misma CLI y devuelve su código de salida.
const AQUI = dirname(fileURLToPath(import.meta.url))
const CONFIG = join(AQUI, '..', '..', 'config')
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const PREREG_ID = '00000000-0000-4000-8000-000000000001'
const FILA_FIRMADA = { id: PREREG_ID, firmado_en: '2026-11-27T02:00:00Z' }
const FILA_SIN_FIRMAR = { id: PREREG_ID, firmado_en: null }
const AHORA = new Date('2026-11-27T03:00:00Z')
const ESQUEMA = /\/rest\/v1\/(combinaciones|preregistros|criterios|backtests)\?select=\*&limit=1$/

interface Llamada {
  n: number
  url: string
  metodo: string
  cab: Headers
  cuerpo: unknown
}
type Responder = (l: Llamada) => Response | undefined

const json = (estado: number, cuerpo: unknown): Response => new Response(JSON.stringify(cuerpo), { status: estado })
const esPreVigente = (l: Llamada): boolean =>
  l.metodo === 'GET' && l.url.includes('/rest/v1/preregistros') && l.url.includes('vigente=eq.true')
const esCriteriosVigente = (l: Llamada): boolean =>
  l.metodo === 'GET' && l.url.includes('/rest/v1/criterios') && l.url.includes('vigente=eq.true')

let raiz: string
let salidaGh: string
let seq: number
let llamadas: Llamada[]
let ejecutadas: { n: number; argv: string[] }[]
let globalFetch: ReturnType<typeof vi.fn>

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'firmar-'))
  cpSync(CONFIG, join(raiz, 'config'), { recursive: true })
  mkdirSync(join(raiz, 'data'), { recursive: true })
  mkdirSync(join(raiz, 'results'), { recursive: true })
  salidaGh = join(raiz, 'github-output.txt')
  writeFileSync(salidaGh, '')
  seq = 0
  llamadas = []
  ejecutadas = []
  globalFetch = vi.fn(() => {
    throw new Error('red prohibida en tests')
  })
  vi.stubGlobal('fetch', globalFetch)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const criterios = (): unknown => parse(readFileSync(join(raiz, 'config', 'criteria.yaml'), 'utf8'))
const salidaGithub = (): string => readFileSync(salidaGh, 'utf8')

interface Entorno {
  env?: Record<string, string | undefined>
  responder?: Responder
  prereg?: number
}

async function correr(argv: string[], o: Entorno = {}) {
  const fetchDoble = vi.fn(async (url: string, init?: RequestInit) => {
    const l: Llamada = {
      n: ++seq,
      url: String(url),
      metodo: init?.method ?? 'GET',
      cab: new Headers(init?.headers),
      cuerpo: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    }
    llamadas.push(l)
    const propia = o.responder?.(l)
    if (propia) return propia
    if (l.metodo === 'GET' && ESQUEMA.test(l.url)) return json(200, [])
    if (esPreVigente(l)) return json(200, [FILA_FIRMADA])
    return json(200, [])
  })
  const sleep = vi.fn(async () => {})
  const ejecutar = vi.fn(async (a: readonly string[]) => {
    ejecutadas.push({ n: ++seq, argv: [...a] })
    return o.prereg ?? 0
  })
  const r = await ejecutarFirmar({
    argv,
    raiz,
    env: o.env ?? { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE, GITHUB_OUTPUT: salidaGh },
    fetch: fetchDoble as unknown as typeof fetch,
    sleep,
    ahora: () => AHORA,
    ejecutar,
  })
  return { r, fetchDoble, sleep, ejecutar }
}

const POR_QUIEN = ['--firmado-por', 'usuario-de-prueba']
const escrituras = (): Llamada[] => llamadas.filter((l) => l.metodo !== 'GET')
const rpcs = (): Llamada[] => llamadas.filter((l) => l.url.includes('/rpc/'))
const posts = (parte: string): Llamada[] => llamadas.filter((l) => l.metodo === 'POST' && l.url.includes(parte))

/** Caso de C5: sin pre-registro vigente la primera vez, uno sin firmar después, y sin fila de criterios. */
function sinFirmar(extra: Responder = () => undefined): Responder {
  let veces = 0
  return (l) => {
    const e = extra(l)
    if (e) return e
    if (esPreVigente(l)) return json(200, ++veces === 1 ? [] : [FILA_SIN_FIRMAR])
    if (esCriteriosVigente(l)) return json(200, [])
    return undefined
  }
}

describe('corrida firmar', () => {
  it('C1 · sin variables de la base no hace nada', async () => {
    const { r, fetchDoble, ejecutar } = await correr(POR_QUIEN, { env: { GITHUB_OUTPUT: salidaGh } })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('SUPABASE_URL')
    expect(r.stderr).toContain('SUPABASE_SECRET_KEY')
    expect(fetchDoble).not.toHaveBeenCalled()
    expect(ejecutar).not.toHaveBeenCalled()
    expect(globalFetch).not.toHaveBeenCalled()
  })

  it('C2 · sin quién mergeó no firma', async () => {
    for (const argv of [[], ['--firmado-por', ''], ['--firmado-por']]) {
      const { r, fetchDoble } = await correr(argv)
      expect(r.codigo, JSON.stringify(argv)).toBe(1)
      expect(r.stderr).toContain('--firmado-por')
      expect(fetchDoble).not.toHaveBeenCalled()
    }
    expect(globalFetch).not.toHaveBeenCalled()
  })

  it('C3 · espera el esquema que aplica supabase-deploy', async () => {
    let rondas = 0
    const { r, sleep } = await correr(POR_QUIEN, {
      responder: (l) => {
        if (l.metodo === 'GET' && l.url === `${URL_BASE}/rest/v1/combinaciones?select=*&limit=1`) return json(++rondas <= 2 ? 404 : 200, [])
        return undefined
      },
    })
    expect(r.codigo).toBe(0)
    expect(sleep).toHaveBeenCalledTimes(2)
    expect(sleep.mock.calls.map((c) => (c as unknown[])[0])).toEqual([30000, 30000])
    for (const t of ['preregistros', 'criterios', 'backtests']) {
      expect(llamadas.some((l) => l.url === `${URL_BASE}/rest/v1/${t}?select=*&limit=1`), t).toBe(true)
    }

    // 404 en las 20 rondas: se rinde, sin escribir nada
    llamadas = []
    const nada = await correr(POR_QUIEN, {
      responder: (l) => (l.metodo === 'GET' && l.url === `${URL_BASE}/rest/v1/combinaciones?select=*&limit=1` ? json(404, []) : undefined),
    })
    expect(nada.r.codigo).toBe(1)
    expect(nada.r.stderr).toContain('el esquema del backtest no está en la base')
    expect(nada.sleep).toHaveBeenCalledTimes(19)
    expect(escrituras()).toEqual([])
  })

  it('C4 · segunda entrada a dev no repite', async () => {
    const { r, ejecutar } = await correr(POR_QUIEN)
    expect(r.codigo).toBe(0)
    expect(r.stdout).toContain('Ya hay un pre-registro firmado: la corrida automática no se repite')
    const gh = salidaGithub()
    expect(gh).toContain('ya_firmado=1')
    expect(gh).not.toContain('tag=')
    expect(escrituras()).toEqual([])
    expect(llamadas.some((l) => l.url.includes('/rpc/'))).toBe(false)
    expect(ejecutar).not.toHaveBeenCalled()
    // gemelo de presencia: la consulta del vigente sí se hizo
    expect(llamadas.filter(esPreVigente).length).toBeGreaterThanOrEqual(1)
  })

  it('C5 · firma con quién mergeó y el tag del día', async () => {
    const { r } = await correr(POR_QUIEN, { responder: sinFirmar() })
    expect(r.codigo).toBe(0)
    expect(ejecutadas.map((e) => e.argv)).toEqual([['prereg']])

    const ejec = ejecutadas[0]!.n
    const getDespues = llamadas.find((l) => esPreVigente(l) && l.n > ejec)
    const postCriterios = posts('/rest/v1/criterios')
    const rpc = rpcs()
    expect(getDespues, 'GET del pre-registro vigente tras prereg').toBeDefined()
    expect(postCriterios).toHaveLength(1)
    expect(rpc).toHaveLength(1)
    expect(getDespues!.n).toBeGreaterThan(ejec)
    expect(postCriterios[0]!.n).toBeGreaterThan(getDespues!.n)
    expect(rpc[0]!.n).toBeGreaterThan(postCriterios[0]!.n)

    expect(postCriterios[0]!.url).toBe(`${URL_BASE}/rest/v1/criterios`)
    expect(postCriterios[0]!.cuerpo).toEqual({ version: 1, contenido: criterios(), vigente: true })
    expect(rpc[0]!.metodo).toBe('POST')
    expect(rpc[0]!.url).toBe(`${URL_BASE}/rest/v1/rpc/firmar_preregistro`)
    expect(rpc[0]!.cuerpo).toEqual({ p_id: PREREG_ID, p_firmado_por: 'usuario-de-prueba', p_tag_git: 'prereg-2026-11-27' })
    // dos escrituras en total: criterios y la RPC
    expect(escrituras()).toHaveLength(2)
    for (const l of llamadas) {
      expect(l.cab.get('apikey'), l.url).toBe(CLAVE)
      expect(l.cab.get('authorization'), l.url).toBe(`Bearer ${CLAVE}`)
    }
    const gh = salidaGithub()
    expect(gh).toContain('ya_firmado=0')
    expect(gh).toContain('tag=prereg-2026-11-27')
  })

  it('C6 · criterios vigentes iguales o distintos de criteria.yaml', async () => {
    const igual = await correr(POR_QUIEN, {
      responder: sinFirmar((l) => (esCriteriosVigente(l) ? json(200, [{ version: 1, contenido: criterios(), vigente: true }]) : undefined)),
    })
    expect(igual.r.codigo).toBe(0)
    expect(posts('/rest/v1/criterios')).toHaveLength(0)
    expect(rpcs()).toHaveLength(1)

    llamadas = []
    ejecutadas = []
    const otro = JSON.parse(JSON.stringify(criterios())) as { decision: { puerta1_activos_min: number } }
    otro.decision.puerta1_activos_min = 4
    const distinto = await correr(POR_QUIEN, {
      responder: sinFirmar((l) => (esCriteriosVigente(l) ? json(200, [{ version: 1, contenido: otro, vigente: true }]) : undefined)),
    })
    expect(distinto.r.codigo).toBe(1)
    expect(distinto.r.stderr).toContain('criterios')
    expect(rpcs()).toHaveLength(0)
    expect(posts('/rest/v1/criterios')).toHaveLength(0)
  })

  it('C7 · si prereg falla no firma', async () => {
    const { r } = await correr(POR_QUIEN, { responder: sinFirmar(), prereg: 1 })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('prereg')
    expect(ejecutadas.map((e) => e.argv)).toEqual([['prereg']])
    expect(posts('/rest/v1/criterios')).toHaveLength(0)
    expect(rpcs()).toHaveLength(0)
    expect(salidaGithub()).not.toContain('tag=')
  })

  it('C8 · firma rechazada sin secretos ni tag', async () => {
    const { r } = await correr(POR_QUIEN, {
      responder: sinFirmar((l) => (l.url.includes('/rpc/firmar_preregistro') ? json(400, { message: 'detalle interno' }) : undefined)),
    })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('firmar_preregistro')
    expect(r.stderr).toContain('400')
    for (const t of [r.stdout, r.stderr]) {
      expect(t).not.toContain(CLAVE)
      expect(t).not.toContain('detalle interno')
    }
    expect(salidaGithub()).not.toContain('tag=')
    // gemelo de presencia: sí se intentó la RPC
    expect(rpcs()).toHaveLength(1)
  })

  // RN-25 v1.2.6 · re-firma declarada (`excepciones.refirma` de criteria.yaml, ADR-013).
  const HASH_ORIGINAL = (): string => (criterios() as { excepciones: { refirma: { reemplaza_hash: string } } }).excepciones.refirma.reemplaza_hash
  const vigenteFirmado = (canonical_hash: string, oos_corrido = false): Responder =>
    (l) => (esPreVigente(l) ? json(200, [{ ...FILA_FIRMADA, canonical_hash, oos_corrido }]) : undefined)

  it('C9 · re-firma cuando el vigente firmado es el hash que la declaración reemplaza', async () => {
    const { r, ejecutar } = await correr(POR_QUIEN, { responder: vigenteFirmado(HASH_ORIGINAL()) })
    expect(r.codigo, r.stderr).toBe(0)
    expect(ejecutar).not.toHaveBeenCalled()
    const rpc = rpcs()
    expect(rpc).toHaveLength(1)
    expect(rpc[0]!.url).toBe(`${URL_BASE}/rest/v1/rpc/refirmar_preregistro`)
    // antes de la RPC esperó la columna de la migración 0010
    const columna = llamadas.find((l) => l.metodo === 'GET' && l.url === `${URL_BASE}/rest/v1/preregistros?select=rejuzga_oos&limit=1`)
    expect(columna).toBeDefined()
    expect(columna!.n).toBeLessThan(rpc[0]!.n)
    const cuerpo = rpc[0]!.cuerpo as Record<string, unknown>
    expect(cuerpo['p_reemplaza_hash']).toBe(HASH_ORIGINAL())
    expect(cuerpo['p_canonical_hash']).toMatch(/^[0-9a-f]{64}$/)
    expect(cuerpo['p_canonical_hash']).not.toBe(HASH_ORIGINAL())
    expect(String(cuerpo['p_contenido_md'])).toContain('Puerta abierta de E5')
    expect(String(cuerpo['p_contenido_md'])).not.toMatch(/^canonical_hash:/m)
    expect(cuerpo['p_criterios']).toEqual(criterios())
    expect(cuerpo['p_firmado_por']).toBe('usuario-de-prueba')
    expect(cuerpo['p_tag_git']).toMatch(/^prereg-2026-11-27-[0-9a-f]{8}$/)
    expect(String(cuerpo['p_motivo'])).toBe((criterios() as { excepciones: { refirma: { motivo: string } } }).excepciones.refirma.motivo)
    expect(cuerpo['p_rejuzga_fuera_de_muestra']).toBe(true)
    // la única escritura es la RPC: ni prereg, ni criterios por POST (los registra la RPC)
    expect(escrituras()).toHaveLength(1)
    expect(r.stdout).toContain('re-firmado por usuario-de-prueba')
    const gh = salidaGithub()
    expect(gh).toContain('ya_firmado=0')
    expect(gh).toMatch(/tag=prereg-2026-11-27-[0-9a-f]{8}\n/)
  })

  it('C10 · con otro hash vigente la declaración no calza: no repite (segundo merge)', async () => {
    const { r } = await correr(POR_QUIEN, { responder: vigenteFirmado('9'.repeat(64)) })
    expect(r.codigo).toBe(0)
    expect(r.stdout).toContain('Ya hay un pre-registro firmado')
    expect(escrituras()).toEqual([])
    expect(salidaGithub()).toContain('ya_firmado=1')
  })

  it('C12 · si la migración 0011 aún no llegó, espera la columna y recién entonces re-firma', async () => {
    let veces = 0
    const { r, sleep } = await correr(POR_QUIEN, {
      responder: (l) => {
        if (l.metodo === 'GET' && l.url === `${URL_BASE}/rest/v1/preregistros?select=rejuzga_oos&limit=1`) return json(++veces <= 2 ? 400 : 200, [])
        return vigenteFirmado(HASH_ORIGINAL())(l)
      },
    })
    expect(r.codigo, r.stderr).toBe(0)
    expect(veces).toBe(3)
    expect(sleep).toHaveBeenCalledTimes(2)
    expect(rpcs()).toHaveLength(1)
    expect(salidaGithub()).toContain('ya_firmado=0')
  })

  it('C14 · si la RPC responde 404 (PostgREST sin la migración aún), espera y reintenta; otro error corta', async () => {
    let intentos = 0
    const { r, sleep } = await correr(POR_QUIEN, {
      responder: (l) => {
        if (l.metodo === 'POST' && l.url === `${URL_BASE}/rest/v1/rpc/refirmar_preregistro`) return json(++intentos <= 2 ? 404 : 200, null)
        return vigenteFirmado(HASH_ORIGINAL())(l)
      },
    })
    expect(r.codigo, r.stderr).toBe(0)
    expect(intentos).toBe(3)
    expect(sleep).toHaveBeenCalledTimes(2)
    expect(salidaGithub()).toContain('ya_firmado=0')
    // un 500 no se reintenta
    const b = await correr(POR_QUIEN, {
      responder: (l) => (l.metodo === 'POST' && l.url === `${URL_BASE}/rest/v1/rpc/refirmar_preregistro` ? json(500, null) : vigenteFirmado(HASH_ORIGINAL())(l)),
    })
    expect(b.r.codigo).toBe(1)
    expect(b.r.stderr).toContain('500')
    expect(b.sleep).not.toHaveBeenCalled()
  })

  it('C11 · con el fuera de muestra ya corrido y sin rejuzga_fuera_de_muestra declarado no re-firma', async () => {
    const ruta = join(raiz, 'config', 'criteria.yaml')
    writeFileSync(ruta, readFileSync(ruta, 'utf8').replace(/^\s*rejuzga_fuera_de_muestra:.*\n/m, ''))
    expect((criterios() as { excepciones: { refirma: Record<string, unknown> } }).excepciones.refirma['rejuzga_fuera_de_muestra']).toBeUndefined()
    const { r } = await correr(POR_QUIEN, { responder: vigenteFirmado(HASH_ORIGINAL(), true) })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('fuera de muestra')
    expect(escrituras()).toEqual([])
    expect(salidaGithub()).not.toContain('ya_firmado=0')
  })

  it('C13 · con el fuera de muestra ya corrido y rejuzga_fuera_de_muestra declarado (v1.2.7) sí re-firma', async () => {
    const { r } = await correr(POR_QUIEN, { responder: vigenteFirmado(HASH_ORIGINAL(), true) })
    expect(r.codigo, r.stderr).toBe(0)
    expect(rpcs()).toHaveLength(1)
    expect((rpcs()[0]!.cuerpo as Record<string, unknown>)['p_rejuzga_fuera_de_muestra']).toBe(true)
    expect(salidaGithub()).toContain('ya_firmado=0')
  })
})

