import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { leerFed } from './fed.ts'
import { actualizarEventos, ejecutarEventos, EVENTOS, paginaEnCache, validarEventos } from './eventos.ts'

// RF-04 · C17 a C21.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   paginaEnCache({ raiz, url, fetch, sleep }): Promise<string>
//       texto de la página; si data/raw/eventos/<último tramo de la url> ya existe lo lee de ahí sin llamar a fetch;
//       si no, la pide una vez y la guarda con ese nombre
//   validarEventos(evento: 'fomc' | 'cpi' | 'nfp', csv: string): void   (lanza un Error con el motivo; el año faltante va en el mensaje)
//   actualizarEventos({ raiz, evento, fetch, sleep, ahora }): Promise<{ codigo: number; stdout: string; stderr: string }>
//       baja las páginas (con caché), arma las filas, valida y solo entonces escribe raiz/events/<evento>.csv;
//       si no baja o no valida, deja el archivo y valida el que hay (respaldo a mano): válido → código 0 con aviso que
//       nombra el archivo; inválido → código ≠ 0 con mensaje que nombra el archivo y los años que faltan
const ENCABEZADO = 'date_utc,event,source_url'
const URL_FED = 'https://www.federalreserve.gov/monetarypolicy/'
const URL_BLS = 'https://www.bls.gov/schedule/news_release/cpi.htm'
const MESES = ['January', 'March', 'May', 'June', 'July', 'September', 'November', 'December']
const NUM = ['01', '03', '05', '06', '07', '09', '11', '12']
const ANIOS = Array.from({ length: 22 }, (_, i) => 2005 + i)

/** Calendario del Fed con 8 reuniones por año (días 14-15, es decir el 15). */
function paginaCalendario(anios: number[]): string {
  const panel = (a: number): string =>
    `<div class="panel panel-default"><div class="panel-heading"><h4><a id="${a}">${a} FOMC Meetings</a></h4></div>` +
    MESES.map(
      (m) =>
        `<div class="row fomc-meeting"><div class="fomc-meeting__month col-xs-5 col-sm-3 col-md-2"><strong>${m}</strong></div>` +
        `<div class="fomc-meeting__date col-xs-4 col-sm-9 col-md-10 font-weight-bold">14-15</div></div>`,
    ).join('') +
    `</div>`
  return `<html><body>${anios.map(panel).join('')}</body></html>`
}
function paginaHistorica(a: number): string {
  return (
    `<html><body>` +
    MESES.map(
      (m) =>
        `<div class="panel panel-default"><div class="panel-heading"><h5 class="panel-heading panel-heading--shaded">${m} 14-15 Meeting - ${a}</h5></div></div>`,
    ).join('') +
    `</body></html>`
  )
}
/** Fetch simulado que sirve el calendario de 2021–2026 y una página histórica por año (8 reuniones cada una). */
function fedCompleto() {
  return vi.fn(async (url: string | URL | Request, _init?: RequestInit): Promise<Response> => {
    const u = String(url)
    if (u.endsWith('fomccalendars.htm')) return new Response(paginaCalendario([2021, 2022, 2023, 2024, 2025, 2026]))
    const m = /fomchistorical(\d{4})\.htm$/.exec(u)
    if (m) return new Response(paginaHistorica(Number(m[1])))
    return new Response(null, { status: 404 })
  })
}
const sin403 = () => vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(null, { status: 403 }))

function csvFomc(anios: number[], porAnio = 8): string {
  const filas = anios.flatMap((a) =>
    NUM.slice(0, porAnio).map((mm) => `${a}-${mm}-15,FOMC,${URL_FED}fomccalendars.htm`),
  )
  return [ENCABEZADO, ...filas].join('\n') + '\n'
}
function csvCpi(anios: number[]): string {
  return [ENCABEZADO, ...anios.map((a) => `${a}-06-12,CPI,${URL_BLS}`)].join('\n') + '\n'
}

function raizConRespaldo(fomc: string): string {
  const raiz = mkdtempSync(join(tmpdir(), 'eventos-'))
  mkdirSync(join(raiz, 'events'), { recursive: true })
  writeFileSync(join(raiz, 'events', 'fomc.csv'), fomc)
  return raiz
}
const comun = { sleep: async () => {}, ahora: () => new Date('2026-11-26T20:00:00Z') }
const texto = (r: { stdout: string; stderr: string }): string => r.stdout + r.stderr

// C21: ninguna prueba de este archivo puede salir a la red; `fetch` global lanza y debe quedar sin llamarse.
const bomba = vi.fn(() => {
  throw new Error('red prohibida en tests')
})
beforeEach(() => {
  bomba.mockClear()
  vi.stubGlobal('fetch', bomba)
})
afterEach(() => {
  expect(bomba).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
})

describe('eventos · caché, validación y respaldo', () => {
  it('C17 · caché de páginas', async () => {
    const url = `${URL_FED}fomccalendars.htm`
    const pagina = paginaCalendario([2024, 2025])

    // con la página ya guardada: no se pide
    const raizCon = mkdtempSync(join(tmpdir(), 'eventos-'))
    mkdirSync(join(raizCon, 'data', 'raw', 'eventos'), { recursive: true })
    writeFileSync(join(raizCon, 'data', 'raw', 'eventos', 'fomccalendars.htm'), pagina)
    const f1 = vi.fn(async (_u: string | URL | Request, _i?: RequestInit) => new Response('otra cosa'))
    const html = await paginaEnCache({ raiz: raizCon, url, fetch: f1 as unknown as typeof fetch, sleep: comun.sleep })
    expect(f1).not.toHaveBeenCalled()
    expect(html).toBe(pagina)
    expect(leerFed(html, url)).toHaveLength(16)

    // con la caché vacía: se pide una vez y queda guardada
    const raizVacia = mkdtempSync(join(tmpdir(), 'eventos-'))
    const f2 = vi.fn(async (_u: string | URL | Request, _i?: RequestInit) => new Response(pagina))
    const bajada = await paginaEnCache({ raiz: raizVacia, url, fetch: f2 as unknown as typeof fetch, sleep: comun.sleep })
    expect(f2).toHaveBeenCalledTimes(1)
    expect(bajada).toBe(pagina)
    const dir = join(raizVacia, 'data', 'raw', 'eventos')
    const guardadas = existsSync(dir) ? readdirSync(dir) : []
    expect(guardadas.some((n) => n.includes('fomccalendars'))).toBe(true)
    // una segunda lectura ya no pide
    await paginaEnCache({ raiz: raizVacia, url, fetch: f2 as unknown as typeof fetch, sleep: comun.sleep })
    expect(f2).toHaveBeenCalledTimes(1)
  })

  it('C18 · validación de archivos de eventos', () => {
    // se acepta: 8 filas por año de 2005 a 2026
    expect(() => validarEventos('fomc', csvFomc(ANIOS))).not.toThrow()
    expect(() => validarEventos('cpi', csvCpi(ANIOS))).not.toThrow()

    // faltan años o filas: el mensaje nombra el año
    expect(() => validarEventos('fomc', csvFomc(ANIOS.filter((a) => a !== 2011)))).toThrow(/2011/)
    const sin2015 = csvFomc(ANIOS.filter((a) => a !== 2015)).split('\n').filter((l) => l !== '').slice(1)
    const de2015 = NUM.slice(0, 7).map((mm) => `2015-${mm}-15,FOMC,${URL_FED}fomccalendars.htm`)
    // ordenadas por fecha: el orden no puede ser la causa del rechazo
    const cuerpo = [...sin2015, ...de2015].sort()
    expect(() => validarEventos('fomc', [ENCABEZADO, ...cuerpo].join('\n') + '\n')).toThrow(/2015/)
    expect(() => validarEventos('cpi', csvCpi(ANIOS.filter((a) => a !== 2019)))).toThrow(/2019/)

    // forma del archivo (cada rechazo con su gemelo que sí pasa)
    const bueno = csvFomc(ANIOS)
    expect(() => validarEventos('fomc', bueno.replace(ENCABEZADO, 'date,event,url'))).toThrow()
    const filas = bueno.split('\n').filter((l) => l !== '')
    const i2015 = filas.findIndex((l) => l.startsWith('2015-03-15'))
    const repetida = [...filas.slice(0, i2015 + 1), filas[i2015] as string, ...filas.slice(i2015 + 1)]
    expect(() => validarEventos('fomc', repetida.join('\n') + '\n')).toThrow()
    const desordenada = [...filas]
    ;[desordenada[i2015], desordenada[i2015 + 1]] = [desordenada[i2015 + 1] as string, desordenada[i2015] as string]
    expect(() => validarEventos('fomc', desordenada.join('\n') + '\n')).toThrow()
    const ajena = filas.map((l, i) => (i === i2015 ? l.replace(URL_FED, 'https://ejemplo.invalid/') : l))
    expect(() => validarEventos('fomc', ajena.join('\n') + '\n')).toThrow()
    expect(() => validarEventos('fomc', filas.join('\n') + '\n')).not.toThrow()
  })

  it('C19 · escribe el archivo cuando la descarga valida', async () => {
    const raiz = raizConRespaldo(ENCABEZADO + '\n')
    const f = fedCompleto()
    const r = await actualizarEventos({ raiz, evento: 'fomc', fetch: f as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(0)
    expect(f.mock.calls.length).toBeGreaterThanOrEqual(1)
    const lineas = readFileSync(join(raiz, 'events', 'fomc.csv'), 'utf8').split('\n').filter((l) => l !== '')
    expect(lineas[0]).toBe(ENCABEZADO)
    expect(lineas).toHaveLength(1 + 176)
    const fechas = lineas.slice(1).map((l) => l.split(',')[0] as string)
    expect(fechas).toEqual([...fechas].sort())
    expect(new Set(fechas).size).toBe(fechas.length)
    expect(fechas[0]).toBe('2005-01-15')
    expect(fechas[fechas.length - 1]).toBe('2026-12-15')
  })

  it('C20 · respaldo a mano cuando la descarga falla', async () => {
    // archivo del repo válido + 403: queda igual, código 0 y el aviso nombra fomc.csv
    const valido = csvFomc(ANIOS)
    const raiz = raizConRespaldo(valido)
    const r = await actualizarEventos({ raiz, evento: 'fomc', fetch: sin403() as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(0)
    expect(texto(r)).toContain('fomc.csv')
    expect(readFileSync(join(raiz, 'events', 'fomc.csv'), 'utf8')).toBe(valido)

    // archivo con solo el encabezado + 403: falla nombrando el archivo y los años que faltan
    const vacio = raizConRespaldo(ENCABEZADO + '\n')
    const r2 = await actualizarEventos({ raiz: vacio, evento: 'fomc', fetch: sin403() as unknown as typeof fetch, ...comun })
    expect(r2.codigo).not.toBe(0)
    expect(texto(r2)).toContain('fomc.csv')
    expect(texto(r2)).toContain('2005')
    expect(texto(r2)).toContain('2026')
    expect(readFileSync(join(vacio, 'events', 'fomc.csv'), 'utf8')).toBe(ENCABEZADO + '\n')
  })

  it('C21 · sin red en los tests', async () => {
    // el mismo escenario de C19 y C20 con el fetch inyectado: el global (que lanza) nunca se llama
    const raiz = raizConRespaldo(ENCABEZADO + '\n')
    const r = await actualizarEventos({ raiz, evento: 'fomc', fetch: fedCompleto() as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(0)
    const r2 = await actualizarEventos({ raiz: raizConRespaldo(csvFomc(ANIOS)), evento: 'fomc', fetch: sin403() as unknown as typeof fetch, ...comun })
    expect(r2.codigo).toBe(0)
    expect(bomba).not.toHaveBeenCalled()
  })
})

describe('orden eventos (RF-04 S4)', () => {
  /** Página que corresponde a cada URL: el Fed completo (8 por año) y un archivo del BLS con una publicación por año. */
  function paginaDe(url: string): string {
    if (url.endsWith('fomccalendars.htm')) return paginaCalendario([2021, 2022, 2023, 2024, 2025, 2026])
    const m = /fomchistorical(\d{4})\.htm$/.exec(url)
    if (m) return paginaHistorica(Number(m[1]))
    const prefijo = url.includes('empsit') ? 'empsit' : 'cpi'
    return `<html><body>${ANIOS.map((a) => `<a href="/news.release/archives/${prefijo}_06122${String(a).slice(1)}.htm">${a}</a>`).join('')}</body></html>`
  }

  /** `fetch` doble que anota lo pedido; `rechazar` decide qué URLs responden 403 (el BLS, en la nube y en el runner). */
  function doble(rechazar: (url: string) => boolean = () => false) {
    const pedidas: string[] = []
    const fn = vi.fn(async (url: string | URL | Request, _init?: RequestInit): Promise<Response> => {
      const u = String(url)
      pedidas.push(u)
      return rechazar(u) ? new Response(null, { status: 403 }) : new Response(paginaDe(u))
    })
    return { fn, pedidas }
  }
  const raizVacia = (): string => mkdtempSync(join(tmpdir(), 'orden-eventos-'))

  it('sin --evento actualiza los tres archivos', async () => {
    const raiz = raizVacia()
    const { fn, pedidas } = doble()
    const r = await ejecutarEventos({ argv: [], raiz, fetch: fn as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(0)
    for (const e of EVENTOS) {
      expect(existsSync(join(raiz, 'events', `${e}.csv`))).toBe(true)
      expect(r.stdout).toContain(`events/${e}.csv al día`)
    }
    expect(pedidas.some((u) => u.includes('bls.gov'))).toBe(true)
  })

  it('con --evento actualiza solo ese y no pide las páginas de los demás', async () => {
    const raiz = raizVacia()
    const { fn, pedidas } = doble()
    const r = await ejecutarEventos({ argv: ['--evento', 'fomc'], raiz, fetch: fn as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(0)
    expect(existsSync(join(raiz, 'events', 'fomc.csv'))).toBe(true)
    expect(existsSync(join(raiz, 'events', 'cpi.csv'))).toBe(false)
    expect(pedidas.every((u) => u.includes('federalreserve.gov'))).toBe(true)
  })

  it('lo que no se alcanza queda en 1 y lo demás se escribe igual (el BLS responde 403 al runner)', async () => {
    const raiz = raizVacia()
    const { fn } = doble((u) => u.includes('bls.gov'))
    const r = await ejecutarEventos({ argv: [], raiz, fetch: fn as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(1)
    // el que sí se alcanza queda escrito: es justamente para lo que sirve la orden
    expect(existsSync(join(raiz, 'events', 'fomc.csv'))).toBe(true)
    expect(texto(r)).toContain('no se pudo actualizar events/cpi.csv')
    expect(texto(r)).toContain('no se pudo actualizar events/nfp.csv')
  })

  it('un --evento desconocido no sale a la red', async () => {
    const { fn } = doble()
    const r = await ejecutarEventos({ argv: ['--evento', 'pmi'], raiz: raizVacia(), fetch: fn as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(2)
    expect(r.stderr).toContain('--evento debe ser uno de fomc, cpi, nfp')
    expect(fn).not.toHaveBeenCalled()
  })
})

// Lo que la corrida 50346043229 dejó al descubierto: un año corto se quedaba corto para siempre y nadie podía ver por
// qué, y una página del BLS que falla se llevaba a la otra.
describe('eventos · completar un año corto y no depender de una sola página', () => {
  const raizVacia = (): string => mkdtempSync(join(tmpdir(), 'eventos-corto-'))
  const ANIO_CORTO = 2020

  /** Calendario con todos los años completos salvo 2020, que trae 7 (como la página real del Fed). */
  function calendarioCon2020Corto(): string {
    const panel = (a: number, cuantas: number): string =>
      `<div class="panel panel-default"><div class="panel-heading"><h4><a id="${a}">${a} FOMC Meetings</a></h4></div>` +
      MESES.slice(0, cuantas)
        .map(
          (m) =>
            `<div class="row fomc-meeting"><div class="fomc-meeting__month col-xs-5"><strong>${m}</strong></div>` +
            `<div class="fomc-meeting__date col-xs-4">14-15</div></div>`,
        )
        .join('') +
      `</div>`
    return `<html><body>${ANIOS.map((a) => panel(a, a === ANIO_CORTO ? 7 : 8)).join('')}</body></html>`
  }

  it('pide el histórico de un año que quedó corto, aunque el calendario sí lo traiga', async () => {
    const raiz = raizVacia()
    const pedidas: string[] = []
    const fetchDoble = vi.fn(async (url: string | URL | Request): Promise<Response> => {
      const u = String(url)
      pedidas.push(u)
      if (u.endsWith('fomccalendars.htm')) return new Response(calendarioCon2020Corto())
      // el histórico de 2020 trae la reunión de emergencia que al calendario le falta
      if (u.endsWith(`fomchistorical${ANIO_CORTO}.htm`))
        return new Response(
          `<html><body><div class="panel"><div class="panel-heading"><h5>Conference Call - March 3, ${ANIO_CORTO}</h5></div></div></body></html>`,
        )
      return new Response(null, { status: 404 })
    })
    const r = await actualizarEventos({ raiz, evento: 'fomc', fetch: fetchDoble as unknown as typeof fetch, ...comun })
    expect(pedidas).toContain(`https://www.federalreserve.gov/monetarypolicy/fomchistorical${ANIO_CORTO}.htm`)
    expect(r.codigo).toBe(0)
    expect(readFileSync(join(raiz, 'events', 'fomc.csv'), 'utf8')).toContain(`${ANIO_CORTO}-03-03,FOMC,`)
    // los años completos no se vuelven a pedir
    expect(pedidas.filter((u) => /fomchistorical\d{4}\.htm$/.test(u))).toEqual([
      `https://www.federalreserve.gov/monetarypolicy/fomchistorical${ANIO_CORTO}.htm`,
    ])
  })

  it('un año que igual queda corto deja en el log qué se vio y guarda las filas rechazadas', async () => {
    const raiz = raizVacia()
    const fetchDoble = vi.fn(async (url: string | URL | Request): Promise<Response> => {
      const u = String(url)
      if (u.endsWith('fomccalendars.htm')) return new Response(calendarioCon2020Corto())
      // el histórico existe pero su título no lo entiende el lector: así se ve en el log en vez de desaparecer
      return new Response(
        `<html><body><div class="panel"><div class="panel-heading"><h5>Unscheduled Meeting - March 3 - ${ANIO_CORTO}</h5></div></div></body></html>`,
      )
    })
    const r = await actualizarEventos({ raiz, evento: 'fomc', fetch: fetchDoble as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(1)
    expect(texto(r)).toContain(`${ANIO_CORTO}: 7 fila(s) (calendario 7, histórico 0)`)
    expect(texto(r)).toContain(`títulos que el lector no entendió: «Unscheduled Meeting - March 3 - ${ANIO_CORTO}»`)
    // y las 7 filas que sí se leyeron quedan en disco, al lado de las páginas
    const rechazado = readFileSync(join(raiz, 'data', 'raw', 'eventos', 'fomc-rechazado.csv'), 'utf8')
    expect(rechazado.split('\n').filter((l) => l.startsWith(`${ANIO_CORTO}-`))).toHaveLength(7)
    expect(texto(r)).toContain('data/raw/eventos/fomc-rechazado.csv')
  })

  it('el BLS: si el archivo no responde, el calendario igual se pide y sus filas se usan', async () => {
    const raiz = raizVacia()
    const pedidas: string[] = []
    const fetchDoble = vi.fn(async (url: string | URL | Request): Promise<Response> => {
      const u = String(url)
      pedidas.push(u)
      // el 403 de la corrida 50346043229, que antes cortaba la orden antes de pedir el calendario
      if (u.includes('/bls/news-release/')) return new Response(null, { status: 403 })
      return new Response(`<html><body>${ANIOS.map((a) => `<a href="/news.release/archives/cpi_0612${a}.htm">${a}</a>`).join('')}</body></html>`)
    })
    const r = await actualizarEventos({ raiz, evento: 'cpi', fetch: fetchDoble as unknown as typeof fetch, ...comun })
    expect(pedidas.some((u) => u.includes('/schedule/news_release/cpi.htm'))).toBe(true)
    expect(r.codigo).toBe(0)
    expect(texto(r)).toContain('no se pudo bajar https://www.bls.gov/bls/news-release/cpi.htm')
    expect(readFileSync(join(raiz, 'events', 'cpi.csv'), 'utf8')).toContain('2005-06-12,CPI,')
  })

  it('el BLS: si ninguna de las dos páginas responde, falla nombrando las dos', async () => {
    const raiz = raizVacia()
    const fetchDoble = vi.fn(async () => new Response(null, { status: 403 }))
    const r = await actualizarEventos({ raiz, evento: 'nfp', fetch: fetchDoble as unknown as typeof fetch, ...comun })
    expect(r.codigo).toBe(1)
    expect(texto(r)).toContain('https://www.bls.gov/bls/news-release/empsit.htm')
    expect(texto(r)).toContain('https://www.bls.gov/schedule/news_release/empsit.htm')
  })
})

// Los `events/*.csv` que viajan en el repo NO son un fixture: son el respaldo a mano del que depende la corrida cuando
// el BLS devuelve 403 por la IP del runner (corrida 50346043229). Si alguno queda corto o mal armado, la corrida se
// entera un día después, cuando Sergio la dispara. Que se entere el gate, acá, en segundos.
describe('eventos · los CSV versionados sirven de respaldo (RF-04 S4 · Spec §7.1)', () => {
  const EVENTOS_RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

  it.each(EVENTOS)('%s.csv del repo existe y valida', (evento) => {
    const ruta = join(EVENTOS_RAIZ, 'events', `${evento}.csv`)
    expect(existsSync(ruta), `falta ${ruta}: sin él la corrida muere si el BLS o el Fed no responden`).toBe(true)
    expect(() => validarEventos(evento, readFileSync(ruta, 'utf8'))).not.toThrow()
  })

  it('con la red bloqueada entera, los tres caen al archivo del repo y salen en verde', async () => {
    // Un clon recién hecho en el runner: los events/*.csv del repo, ninguna página en caché, todo pedido rechazado.
    const raiz = mkdtempSync(join(tmpdir(), 'eventos-respaldo-'))
    cpSync(join(EVENTOS_RAIZ, 'events'), join(raiz, 'events'), { recursive: true })
    const fetchMuro = vi.fn(async () => new Response(null, { status: 403 }))
    for (const evento of EVENTOS) {
      const r = await actualizarEventos({ raiz, evento, fetch: fetchMuro as unknown as typeof fetch, ...comun })
      expect(r.codigo, `${evento}: ${texto(r)}`).toBe(0)
      expect(texto(r)).toContain('se usa el archivo del repo (respaldo a mano)')
    }
    expect(fetchMuro.mock.calls.length).toBeGreaterThan(0)
  })
})
