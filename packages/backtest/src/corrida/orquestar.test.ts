import { cpSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sha256 } from '../datos/manifiesto.ts'
import { hashPrereg } from '../prereg.ts'
import { huellaCodigo } from './huella.ts'
import { ejecutarCorrida } from './orquestar.ts'

// RF-18 · C9 a C13, C20 y C21 (subórdenes `automatica` y `manual`, errores y enrutado de `corrida`).
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   ejecutarCorrida({ argv, raiz, env, fetch, sleep, ahora, ejecutar }): Promise<{ codigo; stdout; stderr }>
//     = el despachador de `corrida <firmar|automatica|manual>`; argv = lo que sigue a `corrida`
//     (`['automatica', '--mencion', 'x']`); raiz = carpeta del paquete (config/, data/, results/); env = variables;
//     fetch, sleep y ahora = dobles; ejecutar(argv) corre otra orden de la misma CLI y devuelve su código de salida.
const AQUI = dirname(fileURLToPath(import.meta.url))
const CONFIG = join(AQUI, '..', '..', 'config')
const URL_BASE = 'https://ejemplo.invalid'
const CLAVE = 'clave-de-prueba-123'
const OBJETOS = `${URL_BASE}/storage/v1/object/datos-mercado`
const COMBINACIONES = `${URL_BASE}/rest/v1/combinaciones?select=estrategia_id,activo_id,timeframe,decision,motivo&order=estrategia_id,activo_id,timeframe`
const ESQUEMA = /\/rest\/v1\/(combinaciones|preregistros|criterios|backtests)\?select=\*&limit=1$/
const FILA_FIRMADA = { id: '00000000-0000-4000-8000-000000000001', firmado_en: '2026-11-27T02:00:00Z' }
const FILA_SIN_FIRMAR = { id: '00000000-0000-4000-8000-000000000001', firmado_en: null }
const BLOQUES = ['base', 'gestion', 'veto', 'sesgo', 'robustez', 'no_vistos', 'portafolio', 'prueba']
const P1 = 'data/raw/yahoo/GSPC_1d_2024-01.csv'
const P2 = 'data/raw/fred/DGS10_2024-01.csv'
const entrada = (path: string) => ({
  path,
  source_url: 'https://ejemplo.invalid/origen',
  downloaded_at_utc: '2026-11-01T00:00:00Z',
  rows: 2,
  first_ts: '2024-01-02T00:00:00Z',
  last_ts: '2024-01-03T00:00:00Z',
  sha256: 'a'.repeat(64),
})
const MANIFIESTO = JSON.stringify([entrada(P1), entrada(P2)])

type Responder = (url: string, metodo: string) => Response | undefined
const json = (estado: number, cuerpo: unknown): Response => new Response(JSON.stringify(cuerpo), { status: estado })
const esPreVigente = (url: string, metodo: string): boolean => metodo === 'GET' && url.includes('/rest/v1/preregistros') && url.includes('vigente=eq.true')
const esCriteriosVigente = (url: string, metodo: string): boolean => metodo === 'GET' && url.includes('/rest/v1/criterios') && url.includes('vigente=eq.true')

let raiz: string
let salidaGh: string
let llamadas: { url: string; metodo: string }[]
let ejecutadas: string[][]
let globalFetch: ReturnType<typeof vi.fn>

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'orquestar-'))
  cpSync(CONFIG, join(raiz, 'config'), { recursive: true })
  mkdirSync(join(raiz, 'data'), { recursive: true })
  mkdirSync(join(raiz, 'results'), { recursive: true })
  salidaGh = join(raiz, 'github-output.txt')
  writeFileSync(salidaGh, '')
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

/** Crea `results/<run>/metrics.json` (lo que dejaría `correr`). */
function crearCorrida(run: string): void {
  mkdirSync(join(raiz, 'results', run), { recursive: true })
  writeFileSync(join(raiz, 'results', run, 'metrics.json'), '{}')
}

interface Opciones {
  responder?: Responder
  /** Qué hace el doble de `ejecutar` con cada orden; devuelve el código (0 por defecto). */
  ejecutar?: (a: string[]) => number | undefined
  /** Doble de lo que en la CLI escribe en stdout apenas pasa cada tramo. */
  registrar?: (tramo: string) => void
  /** Reloj del doble. Por defecto no avanza: cada bloque mide 0 y el log queda determinista. */
  ahora?: () => Date
}

async function correr(argv: string[], o: Opciones = {}, env?: Record<string, string | undefined>) {
  const fetchDoble = vi.fn(async (url: string, init?: RequestInit) => {
    const metodo = init?.method ?? 'GET'
    llamadas.push({ url: String(url), metodo })
    const propia = o.responder?.(String(url), metodo)
    if (propia) return propia
    if (metodo === 'GET') {
      if (ESQUEMA.test(String(url))) return json(200, [])
      if (esPreVigente(String(url), metodo)) return json(200, [FILA_FIRMADA])
      if (String(url) === COMBINACIONES) return json(200, [])
      if (String(url) === `${OBJETOS}/data/manifest.json`) return new Response(MANIFIESTO, { status: 200 })
      if (String(url).startsWith(`${OBJETOS}/data/raw/`)) return new Response('a,b\n', { status: 200 })
    }
    // Primera corrida de este pre-registro: todavía no hay marcas de bloque en el bucket, ni para leerlas (GET) ni
    // para invalidar las de los bloques siguientes (DELETE). Lo que sí responde es la subida (RO-01).
    if (String(url).startsWith(`${OBJETOS}/corridas/`)) return new Response('', { status: metodo === 'POST' ? 200 : 404 })
    return json(200, [])
  })
  const sleep = vi.fn(async () => {})
  const ejecutar = vi.fn(async (a: readonly string[]) => {
    ejecutadas.push([...a])
    return o.ejecutar?.([...a]) ?? 0
  })
  const r = await ejecutarCorrida({
    ...(o.registrar ? { registrar: o.registrar } : {}),
    argv,
    raiz,
    env: env ?? { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE, GITHUB_OUTPUT: salidaGh, GITHUB_SERVER_URL: 'https://github.example', GITHUB_REPOSITORY: 'org/repo', GITHUB_RUN_ID: '123' },
    fetch: fetchDoble as unknown as typeof fetch,
    sleep,
    ahora: o.ahora ?? (() => new Date('2026-11-27T03:00:00Z')),
    ejecutar,
  })
  return { r, fetchDoble, ejecutar }
}

const AUTO = ['automatica', '--mencion', 'usuario-de-prueba']
const puerta1 = (): boolean => existsSync(join(raiz, 'results', 'puerta1.md'))
const subidas = (): string[][] => ejecutadas.filter((a) => a[0] === 'subir')
/** Línea de log que deja cada bloque al quedar guardado en el bucket (RO-01). */
const guardado = (bloque: string, n: number): string => `reanudar: el bloque ${bloque} quedó guardado en el bucket datos-mercado (${n} corrida(s))\n`
/** Línea de log con lo que tardó un bloque (RF-10). Con el reloj quieto del doble, todos miden 0,0 min. */
const duro = (bloque: string, min = '0,0'): string => `corrida: el bloque ${bloque} corrió en ${min} min\n`
/**
 * Reloj que avanza `minutosPorLlamada` en cada consulta. Como el salto es parejo, cada bloque mide exactamente eso: la
 * duración sale de dos consultas seguidas (antes y después de `correr`), y la tercera —la hora de la marca— solo corre
 * el reloj para el bloque siguiente.
 */
function relojQueAvanza(minutosPorLlamada: number): () => Date {
  let t = Date.parse('2026-11-27T03:00:00Z')
  return () => {
    const ahora = new Date(t)
    t += minutosPorLlamada * 60_000
    return ahora
  }
}
/** Línea de log que anuncia cada sub-paso ANTES de correrlo: el paso grande del workflow es uno solo. */
const empieza = (que: string): string => `corrida: empieza ${que}\n`
const empiezaBloque = (bloque: string): string => empieza(`el bloque ${bloque}`)
/** Marcas de bloque que la corrida escribió en el bucket, en orden. */
const marcas = (): string[] => llamadas.filter((l) => l.metodo === 'POST' && l.url.includes('/corridas/') && l.url.includes('/bloques/')).map((l) => l.url)

/** Corridas de C10: `base` deja run-b y run-a; `prueba` deja run-c. */
const corridasDeC10 = (a: string[]): number | undefined => {
  if (a[0] === 'correr' && a[2] === 'base') {
    crearCorrida('run-b')
    crearCorrida('run-a')
  }
  if (a[0] === 'correr' && a[2] === 'prueba') crearCorrida('run-c')
  return undefined
}

describe('corrida automatica y manual', () => {
  it.each([
    ['sin pre-registro', []],
    ['pre-registro sin firmar', [FILA_SIN_FIRMAR]],
  ])('C9 · ningún bloque sin firma (%s)', async (_n, filas) => {
    const responder: Responder = (url, metodo) => (esPreVigente(url, metodo) ? json(200, filas) : undefined)
    for (const argv of [AUTO, ['manual', '--bloque', 'base']]) {
      const { r, ejecutar } = await correr(argv, { responder })
      expect(r.codigo, argv.join(' ')).toBe(1)
      expect(r.stderr).toContain('pre-registro firmado')
      expect(ejecutar).not.toHaveBeenCalled()
    }
    expect(llamadas.some((l) => esPreVigente(l.url, l.metodo))).toBe(true)
  })

  it('C10 · secuencia completa de la corrida automática', async () => {
    const { r } = await correr(AUTO, { ejecutar: corridasDeC10 })
    expect(r.stderr).toBe('')
    expect(r.codigo).toBe(0)
    // Cada bloque sube sus corridas apenas termina, antes de empezar el siguiente (RO-01): lo avanzado no se pierde.
    expect(ejecutadas).toEqual([
      ['verificar-datos'],
      ['velas'],
      ['correr', '--bloque', 'base'],
      ['subir', 'run-a'],
      ['subir', 'run-b'],
      ['correr', '--bloque', 'gestion'],
      ['correr', '--bloque', 'veto'],
      ['correr', '--bloque', 'sesgo'],
      ['correr', '--bloque', 'robustez'],
      ['correr', '--bloque', 'no_vistos'],
      ['correr', '--bloque', 'portafolio'],
      ['correr', '--bloque', 'prueba'],
      ['subir', 'run-c'],
      ['informe'],
      ['decidir'],
    ])
    expect(puerta1()).toBe(true)
    expect(globalFetch).not.toHaveBeenCalled()
    // y los ocho quedaron marcados en el bucket, cada uno con su nombre
    expect(marcas()).toEqual(BLOQUES.map((b) => `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/${b}.json`))
    // el log del camino feliz, tramo por tramo y en orden: `anotar` no lo cambió
    expect(r.stdout).toBe(
      'datos: 2 archivo(s) bajados del bucket datos-mercado\n' +
        BLOQUES.map((b, i) => empiezaBloque(b) + duro(b) + guardado(b, i === 0 ? 2 : b === 'prueba' ? 1 : 0)).join('') +
        'matriz: 0,0 min\n' +
        `bloques corridos: ${BLOQUES.join(', ')}\n` +
        'corridas subidas: 3\n' +
        empieza('el informe') +
        empieza('decidir') +
        'puerta1: results/puerta1.md listo para el issue «Puerta 1»\n',
    )
  })

  it('RO-01 · un bloque ya corrido con el mismo trabajo no se vuelve a correr', async () => {
    // Las tres huellas tienen que ser las reales de esta corrida: se las pedimos a las mismas funciones que usa ella.
    const previo = '{"previa":true}'
    const marca = JSON.stringify({
      bloque: 'base',
      hash_prereg: await hashPrereg(join(raiz, 'config')),
      huella_codigo: huellaCodigo(raiz),
      // la huella de datos es la del manifiesto que la corrida acaba de bajar del bucket
      huella_datos: sha256(MANIFIESTO),
      corridas: ['run-previa'],
      archivos: { 'run-previa': { 'metrics.json': sha256(previo) } },
      commit: 'abc1234',
      terminado_en: '2026-12-18T19:00:00Z',
    })
    const { r } = await correr(AUTO, {
      responder: (url, metodo) => {
        if (metodo === 'GET' && url === `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/base.json`) return new Response(marca, { status: 200 })
        if (metodo === 'GET' && url === `${OBJETOS}/corridas/${FILA_FIRMADA.id}/results/run-previa/metrics.json`) {
          return new Response(previo, { status: 200 })
        }
        return undefined
      },
      ejecutar: corridasDeC10,
    })
    expect(r.codigo).toBe(0)
    expect(ejecutadas).not.toContainEqual(['correr', '--bloque', 'base'])
    expect(ejecutadas).toContainEqual(['correr', '--bloque', 'gestion'])
    expect(r.stdout).toContain('el bloque base ya estaba corrido (commit abc1234): 1 corrida(s) bajadas')
    // y su resultado volvió a results/, que es lo que necesitan los bloques siguientes y el informe
    expect(existsSync(join(raiz, 'results', 'run-previa', 'metrics.json'))).toBe(true)
  })

  it('RO-01 · un bloque que se rehace invalida al que dependía de él, también en esta misma corrida', async () => {
    // Hay marca válida de `veto` pero no de `gestion` (p. ej. alguien corrió `manual --bloque veto` y después cambió
    // el código de gestion). `veto` depende de `gestion`: si gestion se rehace, el veto viejo no sirve.
    const marcaVeto = JSON.stringify({
      bloque: 'veto',
      hash_prereg: await hashPrereg(join(raiz, 'config')),
      huella_codigo: huellaCodigo(raiz),
      huella_datos: sha256(MANIFIESTO),
      corridas: [],
      archivos: {},
      commit: 'abc1234',
      terminado_en: '2026-12-18T19:00:00Z',
    })
    const rutaVeto = `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/veto.json`
    const { r } = await correr(AUTO, {
      responder: (url, metodo) => (metodo === 'GET' && url === rutaVeto ? new Response(marcaVeto, { status: 200 }) : undefined),
      ejecutar: corridasDeC10,
    })
    expect(r.codigo).toBe(0)
    // se corrió igual, aunque al arrancar su marca estaba viva
    expect(ejecutadas).toContainEqual(['correr', '--bloque', 'veto'])
    // y la marca vieja se borró al guardar `gestion`
    expect(llamadas.filter((l) => l.metodo === 'DELETE').map((l) => l.url)).toContain(rutaVeto)
  })

  it('RO-01 · solo se invalidan los bloques que dependen del que se rehizo, no los que vienen después', async () => {
    // `base`, `sesgo` y `portafolio` no son requisito de nadie (matriz/correr.ts → preparar): rehacerlos no invalida
    // nada. Importa sobre todo `portafolio`: `prueba` no depende de él y RN-26 no deja repetirlo, así que borrarle la
    // marca por un `portafolio` del que no depende dejaría la corrida sin forma de terminar nunca más.
    const { r } = await correr(AUTO, { ejecutar: corridasDeC10 })
    expect(r.codigo).toBe(0)
    const marca = (b: string) => `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/${b}.json`
    expect(llamadas.filter((l) => l.metodo === 'DELETE').map((l) => l.url)).toEqual([
      // gestion → todo lo que cuelga de él
      ...['veto', 'robustez', 'no_vistos', 'portafolio', 'prueba'].map(marca),
      ...['robustez', 'no_vistos', 'portafolio', 'prueba'].map(marca), // veto
      ...['no_vistos', 'portafolio', 'prueba'].map(marca), // robustez
      ...['portafolio', 'prueba'].map(marca), // no_vistos
      // base, sesgo, portafolio y prueba no invalidan a nadie
    ])
  })

  it('C6 · el relanzamiento no vuelve a firmar', async () => {
    const { r, fetchDoble } = await correr(AUTO, { ejecutar: corridasDeC10 })
    expect(r.codigo).toBe(0)
    expect(ejecutadas).not.toContainEqual(['prereg'])
    expect(ejecutadas.length).toBeGreaterThan(0)
    expect(llamadas.some((l) => l.url.includes('/rest/v1/rpc/firmar_preregistro'))).toBe(false)
    // gemelo de presencia: sí consultó el pre-registro vigente
    expect(llamadas.some((l) => esPreVigente(l.url, l.metodo))).toBe(true)
    expect(fetchDoble.mock.calls.some(([u]) => String(u).includes('firmar_preregistro'))).toBe(false)
  })

  it('C7 · un relanzamiento tras prueba se corta ahí', async () => {
    const { r } = await correr(AUTO, { ejecutar: (a) => (a[0] === 'correr' && a[2] === 'prueba' ? 1 : corridasDeC10(a)) })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('correr --bloque prueba')
    expect(ejecutadas[ejecutadas.length - 1]).toEqual(['correr', '--bloque', 'prueba'])
    expect(ejecutadas.some((a) => ['informe', 'decidir'].includes(a[0] as string))).toBe(false)
    expect(puerta1()).toBe(false)
    // gemelo de presencia: los bloques previos sí corrieron
    expect(ejecutadas).toContainEqual(['correr', '--bloque', 'portafolio'])
    // y lo que alcanzaron a dejar quedó subido y marcado antes de morir (RO-01)
    expect(subidas()).toEqual([['subir', 'run-a'], ['subir', 'run-b']])
    expect(marcas()).toEqual(BLOQUES.slice(0, 7).map((b) => `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/${b}.json`))
  })

  it.each([[['automatica']], [['automatica', '--mencion', '']], [['automatica', '--mencion']]])('C10 · sin --mencion no hace nada (%j)', async (argv) => {
    const { r, fetchDoble, ejecutar } = await correr(argv)
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('--mencion')
    expect(fetchDoble).not.toHaveBeenCalled()
    expect(ejecutar).not.toHaveBeenCalled()
  })

  it('C11 · se corta en el primer paso que falla', async () => {
    const { r } = await correr(AUTO, { ejecutar: (a) => (a[0] === 'correr' && a[2] === 'veto' ? 1 : corridasDeC10(a)) })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('correr --bloque veto')
    expect(ejecutadas[ejecutadas.length - 1]).toEqual(['correr', '--bloque', 'veto'])
    expect(ejecutadas.some((a) => ['informe', 'decidir'].includes(a[0] as string))).toBe(false)
    expect(puerta1()).toBe(false)
    // gemelo de presencia: los pasos previos sí corrieron
    expect(ejecutadas.slice(0, 5)).toEqual([
      ['verificar-datos'],
      ['velas'],
      ['correr', '--bloque', 'base'],
      ['subir', 'run-a'],
      ['subir', 'run-b'],
    ])
    // y base quedó guardado: la corrida siguiente no lo repite (RO-01)
    expect(marcas()).toEqual([`${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/base.json`, `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/gestion.json`])
  })

  // Lo que ya pasó tiene que quedar en el log aunque la corrida muera después: el `throw` se llevaba `datos.stdout`
  // entero y el log no decía si el bucket tenía el manifiesto, si se usó la semilla ni cuánto había bajado cada fuente.
  it('C11 · una fuente que falla no se lleva lo que el paso de datos ya había contado', async () => {
    const { r } = await correr(AUTO, {
      responder: (url, metodo) =>
        metodo === 'GET' && (url === `${OBJETOS}/data/manifest.json` || url === `${OBJETOS}/data/semilla.json`) ? json(404, {}) : undefined,
      ejecutar: (a) => (a[0] === 'descargar' && a[1] === 'fred' ? 1 : corridasDeC10(a)),
    })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('descargar fred')
    expect(r.stdout).toContain('no tiene data/manifest.json')
    expect(r.stdout).toContain('no tiene data/semilla.json')
    // gemelo de presencia: se cortó en fred, sin seguir con las fuentes que vienen después
    expect(ejecutadas).toContainEqual(['descargar', 'yahoo'])
    expect(ejecutadas.some((a) => a[0] === 'descargar' && a[1] === 'dukascopy')).toBe(false)
  })

  it('C11 · un bloque que falla no se lleva lo que el paso de datos ya había contado', async () => {
    const { r } = await correr(AUTO, { ejecutar: (a) => (a[0] === 'correr' && a[2] === 'veto' ? 1 : corridasDeC10(a)) })
    expect(r.codigo).toBe(1)
    expect(r.stdout).toContain('archivo(s) bajados del bucket')
    // no alcanzó a correr los bloques, así que el tramo siguiente no está
    expect(r.stdout).not.toContain('bloques corridos')
  })

  it('C11 · una corrida manual que falla tampoco se lleva lo que ya se había contado', async () => {
    const { r } = await correr(['manual', '--bloque', 'gestion'], { ejecutar: (a) => (a[0] === 'correr' ? 1 : undefined) })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('correr --bloque gestion')
    expect(r.stdout).toBe('datos: 2 archivo(s) bajados del bucket datos-mercado\n' + empiezaBloque('gestion'))
  })

  it('C12 · corrida manual de un bloque', async () => {
    const { r } = await correr(['manual', '--bloque', 'gestion'], {
      ejecutar: (a) => {
        if (a[0] === 'correr' && a[2] === 'gestion') crearCorrida('run-g1')
        return undefined
      },
    })
    expect(r.codigo).toBe(0)
    expect(ejecutadas).toEqual([['verificar-datos'], ['velas'], ['correr', '--bloque', 'gestion'], ['subir', 'run-g1']])
    expect(puerta1()).toBe(false)
    // el log del camino feliz, tramo por tramo y en orden: `anotar` no lo cambió
    expect(r.stdout).toBe(
      'datos: 2 archivo(s) bajados del bucket datos-mercado\n' +
        empiezaBloque('gestion') +
        duro('gestion') +
        guardado('gestion', 1) +
        'matriz: 0,0 min\nbloques corridos: gestion\ncorridas subidas: 1\n',
    )
    // `manual` repite el bloque a propósito: nunca consulta SU marca, aunque sí deja la suya. Las de los bloques
    // anteriores sí las consulta: son sus requisitos y en el runner `results/` llega vacío.
    expect(llamadas.filter((l) => l.metodo === 'GET' && l.url.includes('/bloques/')).map((l) => l.url)).toEqual([
      `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/base.json`,
    ])
    expect(marcas()).toEqual([`${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/gestion.json`])

    for (const argv of [['manual', '--bloque', 'guardian'], ['manual', '--bloque', 'todo'], ['manual']]) {
      llamadas = []
      ejecutadas = []
      const { r: mala, fetchDoble, ejecutar } = await correr(argv)
      expect(mala.codigo, argv.join(' ')).toBe(1)
      expect(mala.stderr).toContain(BLOQUES.join(', '))
      expect(fetchDoble).not.toHaveBeenCalled()
      expect(ejecutar).not.toHaveBeenCalled()
    }
  })

  it('#49 C4 · manual con bloque vacío no hace nada', async () => {
    const { r, fetchDoble, ejecutar } = await correr(['manual', '--bloque', ''])
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain(BLOQUES.join(', '))
    expect(r.stderr).toContain('no se hizo nada')
    expect(fetchDoble).not.toHaveBeenCalled()
    expect(ejecutar).not.toHaveBeenCalled()
    expect(globalFetch).not.toHaveBeenCalled()

    // gemelo de presencia: con un bloque válido los mismos dobles sí se llaman
    const valida = await correr(['manual', '--bloque', 'gestion'], {
      ejecutar: (a) => {
        if (a[0] === 'correr') crearCorrida('run-g1')
        return undefined
      },
    })
    expect(valida.r.codigo).toBe(0)
    expect(valida.fetchDoble).toHaveBeenCalled()
    expect(valida.ejecutar).toHaveBeenCalled()
  })

  // Lo que un test con dobles NO ve: en Actions el runner llega con `results/` vacío, así que `manual` de un bloque que
  // depende de otro moría siempre en «necesita el bloque … en results/ y no está» (eso lo decide `correr`, que aquí es
  // un doble). Ahora baja del bucket los bloques anteriores —sus requisitos— y nunca el que se pide.
  it('RO-01 · una corrida manual baja del bucket los bloques anteriores, nunca el que se repite', async () => {
    const previo = '{"veto":true}'
    const marcaVeto = JSON.stringify({
      bloque: 'veto',
      hash_prereg: await hashPrereg(join(raiz, 'config')),
      huella_codigo: huellaCodigo(raiz),
      huella_datos: sha256(MANIFIESTO),
      corridas: ['veto-e1-gspc-1d-0'],
      archivos: { 'veto-e1-gspc-1d-0': { 'metrics.json': sha256(previo) } },
      commit: 'abc1234',
      terminado_en: '2026-12-18T19:00:00Z',
    })
    const { r } = await correr(['manual', '--bloque', 'robustez'], {
      responder: (url, metodo) => {
        if (metodo === 'GET' && url === `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/veto.json`) return new Response(marcaVeto, { status: 200 })
        if (metodo === 'GET' && url === `${OBJETOS}/corridas/${FILA_FIRMADA.id}/results/veto-e1-gspc-1d-0/metrics.json`) {
          return new Response(previo, { status: 200 })
        }
        return undefined
      },
      ejecutar: (a) => {
        if (a[0] === 'correr' && a[2] === 'robustez') crearCorrida('robustez-e1-gspc-1d-0')
        return undefined
      },
    })
    expect(r.codigo).toBe(0)
    // el requisito quedó en results/, que es lo que `correr --bloque robustez` necesita de verdad
    expect(existsSync(join(raiz, 'results', 'veto-e1-gspc-1d-0', 'metrics.json'))).toBe(true)
    expect(r.stdout).toContain('el bloque veto ya estaba corrido')
    // consultó los anteriores en el orden de RN-26 y NO la marca del bloque que se repite
    expect(llamadas.filter((l) => l.metodo === 'GET' && l.url.includes('/bloques/')).map((l) => l.url)).toEqual(
      ['base', 'gestion', 'veto', 'sesgo'].map((b) => `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/${b}.json`),
    )
    // y el bloque pedido se corrió igual y subió lo suyo
    expect(ejecutadas).toContainEqual(['correr', '--bloque', 'robustez'])
    expect(subidas()).toEqual([['subir', 'robustez-e1-gspc-1d-0']])
  })

  // Lo que un test con dobles tampoco veía: un bloque que se rehace REESCRIBE sus carpetas de `results/`, así que no
  // aparecen como nuevas. Con la diferencia de carpetas sola no se subía nada y la marca quedaba con cero corridas, y
  // la corrida siguiente se saltaba el bloque sin bajar nada: los que dependen de él se quedaban sin requisito.
  it('RO-01 · un bloque que se rehace encima de lo restaurado igual sube sus corridas', async () => {
    const previo = '{"veto":true}'
    const RUN = 'veto-e1-gspc-1d-0'
    const marcaVeto = JSON.stringify({
      bloque: 'veto',
      hash_prereg: await hashPrereg(join(raiz, 'config')),
      huella_codigo: huellaCodigo(raiz),
      huella_datos: sha256(MANIFIESTO),
      corridas: [RUN],
      archivos: { [RUN]: { 'metrics.json': sha256(previo) } },
      commit: 'abc1234',
      terminado_en: '2026-12-18T19:00:00Z',
    })
    const { r } = await correr(AUTO, {
      // Hay marca viva de `veto` pero no de `gestion`: al rehacerse gestion, veto caduca y se rehace en esta corrida.
      responder: (url, metodo) => {
        if (metodo === 'GET' && url === `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/veto.json`) return new Response(marcaVeto, { status: 200 })
        if (metodo === 'GET' && url === `${OBJETOS}/corridas/${FILA_FIRMADA.id}/results/${RUN}/metrics.json`) return new Response(previo, { status: 200 })
        return undefined
      },
      ejecutar: (a) => {
        // `correr --bloque veto` reescribe la MISMA carpeta que se acababa de restaurar (el código es determinista).
        if (a[0] === 'correr' && a[2] === 'veto') crearCorrida(RUN)
        return corridasDeC10(a)
      },
    })
    expect(r.codigo).toBe(0)
    expect(ejecutadas).toContainEqual(['correr', '--bloque', 'veto'])
    // la corrida rehecha se subió a la base aunque su carpeta ya estuviera en disco
    expect(subidas()).toContainEqual(['subir', RUN])
    // y la marca de veto no salió diciendo «cero corridas»
    expect(r.stdout).toContain(guardado('veto', 1))
  })

  // Lo que un test con dobles no veía porque nadie le daba el valor que arma Actions: `backtest-corrida.yml` compone
  // `SUPABASE_URL` como `https://${{ secrets.SUPABASE_PROJECT_REF }}.supabase.co`. Si ese secreto falta, la variable no
  // queda vacía: queda `https://.supabase.co` y pasaba el control de variables, para morir mucho después con un error
  // de red que no nombra al secreto. Vale para las dos subórdenes, y antes de tocar nada.
  it('RF-18 · un secreto que falta en el environment se dice al empezar, no a mitad de camino', async () => {
    const env = { SUPABASE_URL: 'https://.supabase.co', SUPABASE_SECRET_KEY: CLAVE }
    for (const argv of [AUTO, ['manual', '--bloque', 'base']]) {
      llamadas = []
      ejecutadas = []
      const { r, fetchDoble, ejecutar } = await correr(argv, {}, env)
      expect(r.codigo, argv.join(' ')).toBe(1)
      expect(r.stderr).toContain('SUPABASE_PROJECT_REF')
      expect(fetchDoble).not.toHaveBeenCalled()
      expect(ejecutar).not.toHaveBeenCalled()
    }
    // gemelo de presencia: con la URL completa sí arranca
    const { ejecutar } = await correr(['manual', '--bloque', 'base'], {}, { SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: CLAVE })
    expect(ejecutar).toHaveBeenCalled()
  })

  // RF-10 pide que la matriz completa corra en menos de 10 minutos en el runner, y nunca se había medido: ninguna
  // corrida llegó a los bloques en Actions. Ahora cada bloque se mide y hay tope duro, revisado DESPUÉS de guardar, así
  // que lo avanzado no se pierde (RO-01). Un proceso congelado no lo ataja esto: eso es el timeout del job.
  it('RF-10 · la matriz que se pasa del tope corta sin perder lo ya guardado', async () => {
    // 10 min por bloque: a los 6 lleva justo el tope y recién el séptimo lo pasa.
    const { r } = await correr(AUTO, { ejecutar: corridasDeC10, ahora: relojQueAvanza(10) })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('la matriz lleva 70,0 min y el tope es 60,0 min')
    expect(r.stderr).toContain('RF-10 pide menos de 10,0 min')
    // dice después de cuál bloque cortó y que lo guardado sigue sirviendo
    expect(r.stderr).toContain('se detuvo después del bloque portafolio')
    expect(r.stderr).toContain('la corrida siguiente sigue desde ahí')
    // no siguió con prueba, ni con el informe ni la decisión
    expect(ejecutadas).not.toContainEqual(['correr', '--bloque', 'prueba'])
    expect(ejecutadas.some((a) => ['informe', 'decidir'].includes(a[0] as string))).toBe(false)
    expect(puerta1()).toBe(false)
    // y los siete bloques que alcanzaron a correr quedaron marcados en el bucket: nada de lo avanzado se perdió
    expect(marcas()).toEqual(BLOQUES.slice(0, 7).map((b) => `${OBJETOS}/corridas/${FILA_FIRMADA.id}/bloques/${b}.json`))
    // y el log dice cuánto tardó cada uno, que es lo único que señala al culpable
    expect(r.stdout).toContain(duro('base', '10,0'))
  })

  it('RF-10 · pasar el objetivo de 10 minutos sin llegar al tope solo avisa', async () => {
    // 2 min por bloque: 16 min en total, sobre el objetivo de RF-10 y bajo el tope.
    const { r } = await correr(AUTO, { ejecutar: corridasDeC10, ahora: relojQueAvanza(2) })
    expect(r.codigo).toBe(0)
    expect(r.stdout).toContain('matriz: 16,0 min\n')
    expect(r.stdout).toContain('aviso: la matriz tardó 16,0 min y RF-10 pide menos de 10,0 min en el runner')
    // avisa, no corta: la corrida terminó entera
    expect(ejecutadas).toContainEqual(['correr', '--bloque', 'prueba'])
    expect(ejecutadas).toContainEqual(['informe'])
    expect(puerta1()).toBe(true)
  })

  it('RF-10 · una matriz dentro del objetivo no avisa nada', async () => {
    const { r } = await correr(AUTO, { ejecutar: corridasDeC10, ahora: relojQueAvanza(1) })
    expect(r.codigo).toBe(0)
    expect(r.stdout).toContain('matriz: 8,0 min\n')
    expect(r.stdout).not.toContain('aviso')
  })

  // El paso grande de `backtest-corrida.yml` es uno solo y dura horas: si el log del orquestador espera al final, un
  // timeout del job se lo lleva entero y el diagnóstico obliga a otra corrida (dos ciclos perdidos, dic-2026). Con
  // `registrar` —lo que la CLI cablea a stdout— cada tramo sale en el momento, y entonces no vuelve también en stdout.
  it('RF-18 · con registrar el log sale tramo a tramo y no se repite en stdout', async () => {
    const vivo: string[] = []
    const { r } = await correr(AUTO, { ejecutar: corridasDeC10, registrar: (t) => void vivo.push(t) })
    expect(r.codigo).toBe(0)
    // los mismos tramos del camino feliz de C10, en el mismo orden, pero impresos mientras pasaban
    expect(vivo.join('')).toBe(
      'datos: 2 archivo(s) bajados del bucket datos-mercado\n' +
        BLOQUES.map((b, i) => empiezaBloque(b) + duro(b) + guardado(b, i === 0 ? 2 : b === 'prueba' ? 1 : 0)).join('') +
        'matriz: 0,0 min\n' +
        `bloques corridos: ${BLOQUES.join(', ')}\n` +
        'corridas subidas: 3\n' +
        empieza('el informe') +
        empieza('decidir'),
    )
    // y cada bloque se anunció ANTES de correrse, no después
    expect(vivo).toContain(empiezaBloque('base'))
    expect(vivo.indexOf(empiezaBloque('base'))).toBeLessThan(vivo.indexOf(guardado('base', 2)))
    // sin duplicar: lo ya impreso no vuelve en stdout
    expect(r.stdout).toBe('puerta1: results/puerta1.md listo para el issue «Puerta 1»\n')
  })

  it('RF-18 · con registrar, lo que ya pasó queda impreso aunque la corrida muera después', async () => {
    const vivo: string[] = []
    const { r } = await correr(AUTO, {
      ejecutar: (a) => (a[0] === 'correr' && a[2] === 'veto' ? 1 : corridasDeC10(a)),
      registrar: (t) => void vivo.push(t),
    })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('correr --bloque veto')
    // el log dice dónde murió: el último tramo impreso nombra el bloque que se estaba corriendo
    expect(vivo[vivo.length - 1]).toBe(empiezaBloque('veto'))
    expect(vivo.join('')).toContain('archivo(s) bajados del bucket')
  })

  it('C13 · base sube sus 30 corridas', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => `run-${String(i).padStart(2, '0')}`)
    const { r } = await correr(['manual', '--bloque', 'base'], {
      ejecutar: (a) => {
        if (a[0] === 'correr') for (const id of [...ids].reverse()) crearCorrida(id)
        return undefined
      },
    })
    expect(r.codigo).toBe(0)
    expect(subidas()).toHaveLength(30)
    expect(subidas()).toEqual([...ids].sort().map((id) => ['subir', id]))
  })
})

describe('errores sin secretos ni cuerpos', () => {
  const huecos = (url: string, metodo: string): boolean => metodo === 'GET' && ESQUEMA.test(url)
  /** Flujo de firma sin pre-registro vigente: la primera consulta da `[]` y las siguientes uno sin firmar. */
  function flujoDeFirma(fallo: (url: string, metodo: string) => boolean): Responder {
    let veces = 0
    return (url, metodo) => {
      if (fallo(url, metodo)) return json(500, { message: 'detalle interno' })
      if (esPreVigente(url, metodo)) return json(200, ++veces === 1 ? [] : [FILA_SIN_FIRMAR])
      if (esCriteriosVigente(url, metodo)) return json(200, [])
      return undefined
    }
  }
  const FIRMAR = ['firmar', '--firmado-por', 'usuario-de-prueba']
  const MANUAL = ['manual', '--bloque', 'base']
  // El 5º campo es el gemelo de presencia del `stdout`: un `not.toContain` sobre una cadena vacía pasa en vacío, así
  // que los casos que sí dejan salida antes de fallar afirman qué lleva, y la revisión de secretos se hace sobre texto
  // de verdad. Los demás casos fallan antes de anotar nada y su `stdout` queda vacío a propósito.
  const casos: [string, string[], Responder, (Opciones | undefined)?, string?][] = [
    ['GET de esquema', FIRMAR, (u, m) => (huecos(u, m) ? json(500, { message: 'detalle interno' }) : undefined)],
    ['GET del pre-registro (firmar)', FIRMAR, (u, m) => (esPreVigente(u, m) ? json(500, { message: 'detalle interno' }) : undefined)],
    ['GET de criterios', FIRMAR, flujoDeFirma((u, m) => esCriteriosVigente(u, m))],
    ['POST de criterios', FIRMAR, flujoDeFirma((u, m) => m === 'POST' && u.endsWith('/rest/v1/criterios'))],
    ['RPC firmar_preregistro', FIRMAR, flujoDeFirma((u) => u.includes('/rpc/firmar_preregistro'))],
    ['GET del pre-registro (manual)', MANUAL, (u, m) => (esPreVigente(u, m) ? json(500, { message: 'detalle interno' }) : undefined)],
    ['GET de datos-mercado', MANUAL, (u, m) => (m === 'GET' && u === `${OBJETOS}/data/manifest.json` ? json(500, { message: 'detalle interno' }) : undefined)],
    [
      'POST de datos-mercado',
      MANUAL,
      (u, m) => {
        if (m === 'GET' && u === `${OBJETOS}/data/manifest.json`) return json(400, { error: 'not_found' })
        if (m === 'POST' && u.startsWith(`${OBJETOS}/`)) return json(500, { message: 'detalle interno' })
        return undefined
      },
      {
        ejecutar: (a) => {
          if (a[0] === 'descargar' && a[1] === 'yahoo') {
            mkdirSync(dirname(join(raiz, P1)), { recursive: true })
            writeFileSync(join(raiz, P1), 'a,b\n')
            writeFileSync(join(raiz, 'data/manifest.json'), JSON.stringify([entrada(P1)]))
          }
          return undefined
        },
      },
      'datos: 0 archivo(s) sembrados desde data/semilla.json del bucket datos-mercado\n',
    ],
    [
      'GET de combinaciones',
      AUTO,
      (u, m) => (m === 'GET' && u === COMBINACIONES ? json(500, { message: 'detalle interno' }) : undefined),
      undefined,
      'corridas subidas: 3\n',
    ],
  ]

  it.each(casos)('C20 · ningún error imprime la clave ni el cuerpo (%s)', async (_n, argv, responder, extra, enStdout) => {
    const { r } = await correr(argv, { ejecutar: corridasDeC10, ...extra, responder })
    expect(r.codigo).toBe(1)
    expect(r.stderr).not.toBe('')
    for (const t of [r.stdout, r.stderr]) {
      expect(t).not.toContain(CLAVE)
      expect(t).not.toContain('detalle interno')
    }
    // gemelo de presencia: la llamada que falla sí se hizo
    expect(llamadas.length).toBeGreaterThan(0)
    // gemelo de presencia del log: el caso que deja salida antes de fallar la conserva, así que lo de arriba se revisó
    // sobre texto de verdad y no sobre una cadena vacía
    if (enStdout !== undefined) expect(r.stdout).toContain(enStdout)
  })
})

describe('enrutado de corrida', () => {
  it('C21 · la CLI enruta corrida y sus subórdenes', async () => {
    for (const argv of [[], ['otra']]) {
      const { r, fetchDoble, ejecutar } = await correr(argv)
      expect(r.codigo, JSON.stringify(argv)).toBe(1)
      for (const orden of ['firmar', 'automatica', 'manual']) expect(r.stderr).toContain(orden)
      expect(fetchDoble).not.toHaveBeenCalled()
      expect(ejecutar).not.toHaveBeenCalled()
    }
    // llega a la subórden manual
    const { r } = await correr(['manual', '--bloque', 'base'])
    expect(r.codigo).toBe(0)
    expect(ejecutadas).toContainEqual(['correr', '--bloque', 'base'])
  })
})

// #134 · RF-14: `corrida fixtures` rehace gestion y veto en el runner y corre `fixtures`, sin escribir en la base ni en
// el bucket.
describe('corrida fixtures', () => {
  const FIXTURES = ['fixtures']
  const ORDENES = [['verificar-datos'], ['velas'], ['correr', '--bloque', 'gestion'], ['correr', '--bloque', 'veto'], ['fixtures']]
  const TRAMOS = [empiezaBloque('gestion'), empiezaBloque('veto'), empieza('fixtures')]
  const limpiar = (): void => {
    llamadas = []
    ejecutadas = []
  }

  it('#134 · C1 · fixtures no corre sin pre-registro firmado', async () => {
    for (const filas of [[FILA_SIN_FIRMAR], []]) {
      limpiar()
      const { r, ejecutar } = await correr(FIXTURES, { responder: (url, metodo) => (esPreVigente(url, metodo) ? json(200, filas) : undefined) })
      expect(r.codigo, JSON.stringify(filas)).toBe(1)
      expect(r.stderr).toContain('pre-registro firmado')
      expect(ejecutar).not.toHaveBeenCalled()
      // gemelo de presencia: sí consultó el pre-registro vigente
      expect(llamadas.some((l) => esPreVigente(l.url, l.metodo))).toBe(true)
    }
  })

  it('#134 · C2 · datos, gestion, veto y fixtures en orden', async () => {
    const { r } = await correr(FIXTURES)
    expect(r.stderr).toBe('')
    expect(r.codigo).toBe(0)
    expect(ejecutadas).toEqual(ORDENES)
    const posiciones = TRAMOS.map((t) => r.stdout.indexOf(t))
    for (const p of posiciones) expect(p).toBeGreaterThanOrEqual(0)
    expect([...posiciones].sort((a, b) => a - b)).toEqual(posiciones)

    // cada anuncio sale ANTES de que corra su orden: log y órdenes intercalados en una sola lista
    limpiar()
    const eventos: string[] = []
    const { r: enVivo } = await correr(FIXTURES, {
      registrar: (t) => void eventos.push(t),
      ejecutar: (a) => {
        eventos.push(`orden:${a.join(' ')}`)
        return undefined
      },
    })
    expect(enVivo.codigo).toBe(0)
    const pares: [string, string][] = [
      [TRAMOS[0]!, 'orden:correr --bloque gestion'],
      [TRAMOS[1]!, 'orden:correr --bloque veto'],
      [TRAMOS[2]!, 'orden:fixtures'],
    ]
    let anterior = -1
    for (const [anuncio, orden] of pares) {
      expect(eventos.indexOf(anuncio), anuncio).toBeGreaterThan(anterior)
      expect(eventos.indexOf(orden), orden).toBeGreaterThan(eventos.indexOf(anuncio))
      anterior = eventos.indexOf(orden)
    }
  })

  it('#134 · C3 · fixtures no escribe en la base ni en el bucket', async () => {
    const { r } = await correr(FIXTURES)
    expect(r.codigo).toBe(0)
    // gemelo de presencia: corrió entero y sí habló con la base y con el bucket
    expect(ejecutadas).toEqual(ORDENES)
    expect(llamadas.some((l) => esPreVigente(l.url, l.metodo))).toBe(true)
    expect(llamadas.some((l) => l.url === `${OBJETOS}/data/manifest.json`)).toBe(true)
    for (const l of llamadas) {
      expect(l.metodo, l.url).toBe('GET')
      expect(l.url).not.toContain('/storage/v1/object/datos-mercado/corridas/')
      expect(l.url).not.toContain('/rest/v1/rpc/')
    }
    for (const a of ejecutadas) {
      expect(['subir', 'informe', 'decidir', 'prueba'], a.join(' ')).not.toContain(a[0])
      expect(a).not.toEqual(['correr', '--bloque', 'prueba'])
    }
    expect(globalFetch).not.toHaveBeenCalled()
  })

  it('#134 · C4 · fixtures se corta en el primer paso que falla', async () => {
    const { r } = await correr(FIXTURES, { ejecutar: (a) => (a[0] === 'correr' && a[2] === 'veto' ? 1 : undefined) })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('«correr --bloque veto» terminó con código 1')
    expect(ejecutadas).toEqual(ORDENES.slice(0, 4))
    expect(r.stdout).toContain(empiezaBloque('gestion'))

    limpiar()
    const { r: ultima } = await correr(FIXTURES, { ejecutar: (a) => (a[0] === 'fixtures' ? 1 : undefined) })
    expect(ultima.codigo).toBe(1)
    expect(ultima.stderr).toContain('«fixtures» terminó con código 1')
    expect(ejecutadas).toEqual(ORDENES)
  })

  it('#134 · C5 · fixtures sin secretos ni cuerpos en los errores', async () => {
    const { r, fetchDoble, ejecutar } = await correr(FIXTURES, {}, { SUPABASE_URL: URL_BASE })
    expect(r.codigo).toBe(1)
    expect(r.stderr).toContain('SUPABASE_SECRET_KEY')
    expect(fetchDoble).not.toHaveBeenCalled()
    expect(ejecutar).not.toHaveBeenCalled()

    limpiar()
    const { r: caida } = await correr(FIXTURES, {
      responder: (url, metodo) => (esPreVigente(url, metodo) ? json(500, { message: 'detalle-interno' }) : undefined),
    })
    expect(caida.codigo).toBe(1)
    expect(caida.stderr).not.toBe('')
    // gemelo de presencia: la consulta que falla sí se hizo
    expect(llamadas.some((l) => esPreVigente(l.url, l.metodo))).toBe(true)
    for (const t of [caida.stdout, caida.stderr]) {
      expect(t).not.toContain(CLAVE)
      expect(t).not.toContain('detalle-interno')
    }
  })

  it('#134 · C6 · el uso de corrida nombra fixtures', async () => {
    const { r } = await correr(['otra'])
    expect(r.codigo).toBe(1)
    for (const orden of ['firmar', 'automatica', 'manual', 'fixtures']) expect(r.stderr).toContain(orden)
  })
})
