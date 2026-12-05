import { beforeEach, describe, expect, it, vi } from 'vitest'

// RF-15 · C1 y C14 a C18 (pantalla Detalle de corrida). Contrato: `export default async function Page({ params })`
// (`params` es una promesa, como en Next 16). Sin JSX en el test. El doble de Storage anota cada `download` y cada
// `createSignedUrl(ruta, 300, opciones?)`.
const estado = vi.hoisted(() => ({ crear: vi.fn() }))
vi.mock('@supabase/ssr', () => ({ createServerClient: (...a: unknown[]) => estado.crear(...a) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

import Page from './page.tsx'
import { renderToStaticMarkup } from 'react-dom/server'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const USUARIO = { id: '00000000-0000-4000-8000-0000000000aa' }
const HASH = 'a'.repeat(64)
const CODIGO = 'base-e2-ndx-4h-base'
const RUTA_CSV = `${CODIGO}/trades.csv`
const RUTA_CURVA = `${CODIGO}/curva.svg`
const FIRMADA = (ruta: string): string => `https://ejemplo.invalid/firmada/${ruta}`

const R2 = {
  id: '00000000-0000-4000-8000-0000000000b2', codigo: CODIGO, estrategia_id: 'E2', activo_id: 'ndx', timeframe: '4h', periodo: 'diseno', variante: 'base',
  params_hash: HASH, preregistro_id: '00000000-0000-4000-8000-000000000001',
  fecha_inicio: null, fecha_fin: null, operaciones: 120, saltadas_por_tamano: null, profit_factor: 1.1, retorno_neto_pct: null, drawdown_max_pct: 30,
  acierto_pct: null, ratio_promedio: null, expectativa_r: null, t_stat: 1.5, peor_anio_pct: null, mayor_ganadora_pct: null, racha_perdedora: null,
  costo_promedio_r: null, dias_promedio: null, mc_dd_p95: null, mc_pf_p5: null,
  clasificacion: 'descartada', motivo: ['diseno.operaciones_min: valor 120, umbral >= 300', 'diseno.profit_factor_min: valor 1.1, umbral >= 1.3'], criterios_version: 1,
  csv_url: `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/${RUTA_CSV}`,
  curva_url: `https://ejemplo.invalid/storage/v1/object/authenticated/backtests/${RUTA_CURVA}`,
  metrics: { retorno_por_anio: { '2019': 3.1, '2020': 4 } },
}
const R1 = { ...R2, codigo: 'base-e1-spx-1d-base', estrategia_id: 'E1', activo_id: 'spx', timeframe: '1d', clasificacion: 'aprobada', motivo: [] as string[] }

interface Opciones {
  fila?: unknown
  error?: unknown
  descarga?: { data: Blob | null; error: unknown }
  firmada?: (ruta: string) => { data: { signedUrl: string } | null; error: unknown }
  usuario?: unknown
}
function crearDoble(o: Opciones = {}) {
  const consultas: { tabla: string; ll: { m: string; a: unknown[] }[] }[] = []
  const from = vi.fn((tabla: string) => {
    const c = { tabla, ll: [] as { m: string; a: unknown[] }[] }
    consultas.push(c)
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order', 'limit', 'single', 'maybeSingle']) {
      q[m] = (...a: unknown[]) => {
        c.ll.push({ m, a })
        return q
      }
    }
    q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => {
      const unica = c.ll.some((x) => x.m === 'single' || x.m === 'maybeSingle')
      const fila = 'fila' in o ? o.fila : R2
      const data = fila === null || fila === undefined ? null : unica ? fila : [fila]
      return Promise.resolve({ data, error: o.error ?? null }).then(ok, ko)
    }
    return q
  })
  const download = vi.fn(async (_ruta: string) => o.descarga ?? { data: new Blob(['trade_id,activo,entrada\n1,ndx,100.5\n2,ndx,101\n']), error: null })
  const createSignedUrl = vi.fn(async (ruta: string, _seg: number, _op?: unknown) => (o.firmada ? o.firmada(ruta) : { data: { signedUrl: FIRMADA(ruta) }, error: null }))
  const storage = { from: vi.fn((_bucket: string) => ({ download, createSignedUrl })) }
  const usuario = 'usuario' in o ? o.usuario : USUARIO
  return { cliente: { from, storage, auth: { getUser: vi.fn(async () => ({ data: { user: usuario }, error: null })) } }, from, storage, download, createSignedUrl, consultas }
}

const dec = (s: string): string =>
  s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const celdas = (tr: string): string[] => [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((m) => dec(m[1]!))
const filasDe = (html: string): string[][] => [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => celdas(m[1]!))
const enlaces = (html: string) => [...html.matchAll(/<a([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ href: (/href="([^"]*)"/.exec(m[1]!)?.[1] ?? '').replace(/&amp;/g, '&'), texto: dec(m[2]!) }))
const prom = <T extends object>(o: T): Promise<T> & T => Object.assign(Promise.resolve(o), o)
const pintar = async (codigo = CODIGO): Promise<string> => renderToStaticMarkup((await Page({ params: prom({ codigo }) } as never)) as never)
const conDoble = (d: ReturnType<typeof crearDoble>): void => {
  estado.crear.mockImplementation(() => d.cliente)
}

beforeEach(() => {
  estado.crear.mockReset()
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('RF-15 · pantalla Detalle de corrida', () => {
  it('C1 · sin sesión redirige a /entrar', async () => {
    const d = crearDoble({ usuario: null })
    conDoble(d)
    await expect(pintar('base-e1-spx-1d-base')).rejects.toThrow('NEXT_REDIRECT:/entrar')
    expect(d.from).not.toHaveBeenCalledWith('backtests')
  })

  it('C14 · cabecera y operaciones desde Storage', async () => {
    const d = crearDoble()
    conDoble(d)
    const html = await pintar()
    expect(dec(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)![1]!)).toBe(CODIGO)
    const consulta = d.consultas.find((c) => c.tabla === 'backtests')!
    expect(consulta.ll.some((x) => x.m === 'eq' && x.a[0] === 'codigo' && x.a[1] === CODIGO)).toBe(true)
    const texto = dec(html)
    for (const [rotulo, valor] of [['Estrategia', 'E2'], ['Activo', 'ndx'], ['Timeframe', '4h'], ['Periodo', 'diseno'], ['Variante', 'base'], ['params_hash', HASH]] as const) {
      expect(texto).toContain(rotulo)
      expect(texto).toContain(valor)
    }
    expect(d.storage.from).toHaveBeenCalledWith('backtests')
    expect(d.download).toHaveBeenCalledTimes(1)
    expect(d.download).toHaveBeenCalledWith(RUTA_CSV)
    expect(texto).toContain('Operaciones')
    const filas = filasDe(html)
    expect(filas).toContainEqual(['trade_id', 'activo', 'entrada'])
    expect(filas).toContainEqual(['1', 'ndx', '100.5'])
    expect(filas).toContainEqual(['2', 'ndx', '101'])
    const csv = enlaces(html).find((e) => e.texto.includes('Descargar CSV'))!
    expect(csv.href).toBe(FIRMADA(RUTA_CSV))
    expect(d.createSignedUrl.mock.calls.some((c) => c[0] === RUTA_CSV && c[1] === 300 && (c[2] as { download?: boolean } | undefined)?.download === true)).toBe(true)
    expect(enlaces(html).find((e) => e.texto.includes('Volver a Corridas'))!.href).toBe('/backtest')
  })

  it('C15 · tarjetas de métricas de RN-27', async () => {
    conDoble(crearDoble())
    const html = await pintar()
    const texto = dec(html)
    const rotulos = ['Operaciones', 'Saltadas por tamaño', 'Profit factor neto', 'Retorno neto', 'Drawdown máximo', 'Acierto', 'Ratio ganancia/pérdida', 'Expectativa (R)', 't-stat', 'Peor año', 'Mayor ganadora (% del neto)', 'Racha perdedora máxima', 'Costo promedio (R)', 'Días promedio en mercado', 'Monte Carlo DD P95', 'Monte Carlo PF P5']
    let desde = 0
    const posiciones = rotulos.map((r) => {
      const p = texto.indexOf(r, desde)
      expect(p, r).toBeGreaterThanOrEqual(0)
      desde = p + r.length
      return p
    })
    const tramo = (i: number): string => texto.slice(posiciones[i]! + rotulos[i]!.length, posiciones[i + 1] ?? texto.length)
    expect(tramo(0).slice(0, 12)).toContain('120')
    expect(tramo(2)).toContain('1,1')
    expect(tramo(4)).toContain('30 %')
    expect(tramo(8).slice(0, 20)).toContain('1,5')
    // métrica null → «—»
    expect(tramo(1).slice(0, 10)).toContain('—')
    expect(tramo(3).slice(0, 10)).toContain('—')
    // retorno por año
    const filas = filasDe(html)
    expect(filas).toContainEqual(['2019', '3,1 %'])
    expect(filas).toContainEqual(['2020', '4 %'])
    expect(texto).toContain('Retorno por año')
  })

  it('C16 · curva desde Storage con URL firmada', async () => {
    const d = crearDoble()
    conDoble(d)
    const html = await pintar()
    expect(dec(html)).toContain('Curva de capital')
    const img = /<img[^>]*>/.exec(html)![0]
    expect(img).toContain(`src="${FIRMADA(RUTA_CURVA)}"`)
    expect(img).toContain(`alt="Curva de capital de ${CODIGO}"`)
    const pedidas = d.createSignedUrl.mock.calls.filter((c) => c[0] === RUTA_CURVA)
    expect(pedidas.some((c) => c[1] === 300 && (c[2] as { download?: boolean } | undefined)?.download !== true)).toBe(true)
    expect(pedidas.some((c) => c[1] === 300 && (c[2] as { download?: boolean } | undefined)?.download === true)).toBe(true)
    expect(enlaces(html).find((e) => e.texto.includes('Descargar curva'))!.href).toBe(FIRMADA(RUTA_CURVA))
    expect(html).not.toContain('/object/authenticated/')
  })

  it('C17 · criterios desde el motivo', async () => {
    conDoble(crearDoble())
    const html = await pintar()
    expect(dec(html)).toContain('Criterios')
    const filas = filasDe(html)
    expect(filas).toContainEqual(['Criterio', 'Valor', 'Umbral', 'Resultado'])
    expect(filas).toContainEqual(['diseno.operaciones_min', '120', '>= 300', '✗ No cumple'])
    expect(filas).toContainEqual(['diseno.profit_factor_min', '1.1', '>= 1.3', '✗ No cumple'])

    // aprobada: una sola línea y ninguna fila «No cumple»
    conDoble(crearDoble({ fila: R1 }))
    const ok = await pintar('base-e1-spx-1d-base')
    expect(dec(ok)).toContain('✓ Cumple todos los criterios pre-registrados (versión 1).')
    expect(dec(ok)).not.toContain('✗ No cumple')

    // motivo sin el formato de valor y umbral
    conDoble(crearDoble({ fila: { ...R2, motivo: ['periodo guardian: sin criterios pre-registrados'] } }))
    const raro = filasDe(await pintar())
    expect(raro).toContainEqual(['periodo guardian: sin criterios pre-registrados', '—', '—', '✗ No cumple'])
  })

  it('C18 · errores por zona y corrida inexistente', async () => {
    const interno = { message: 'detalle interno' }
    const sinInterno = (html: string): void => {
      expect(html).not.toContain('detalle interno')
      expect(html).not.toContain('42501')
    }
    // (a) descarga fallida
    const a = crearDoble({ descarga: { data: null, error: interno } })
    conDoble(a)
    const ha = await pintar()
    expect(ha).toContain('role="alert"')
    expect(dec(ha)).toContain(CANONICO)
    expect(filasDe(ha)).not.toContainEqual(['trade_id', 'activo', 'entrada'])
    expect(dec(ha)).toContain('Estrategia')
    expect(dec(ha)).toContain('Profit factor neto')
    sinInterno(ha)
    // (b) csv_url null: no se descarga
    const b = crearDoble({ fila: { ...R2, csv_url: null } })
    conDoble(b)
    const hb = await pintar()
    expect(b.download).not.toHaveBeenCalled()
    expect(hb).toContain('role="alert"')
    expect(dec(hb)).toContain(CANONICO)
    expect(dec(hb)).toContain('Profit factor neto')
    sinInterno(hb)
    // (c) la URL firmada de la curva falla
    const c = crearDoble({ firmada: (ruta) => (ruta === RUTA_CURVA ? { data: null, error: interno } : { data: { signedUrl: FIRMADA(ruta) }, error: null }) })
    conDoble(c)
    const hc = await pintar()
    expect(hc).toContain('role="alert"')
    expect(dec(hc)).toContain(CANONICO)
    expect(hc).not.toContain('<img')
    expect(filasDe(hc)).toContainEqual(['trade_id', 'activo', 'entrada'])
    sinInterno(hc)
    // (d) la corrida no existe
    conDoble(crearDoble({ fila: null }))
    await expect(pintar()).rejects.toThrow('NEXT_NOT_FOUND')
    // (e) error de la base
    conDoble(crearDoble({ fila: null, error: { message: 'detalle interno', code: '42501' } }))
    const he = await pintar()
    expect(he).toContain('role="alert"')
    expect(dec(he)).toContain(CANONICO)
    expect(he).not.toContain(CODIGO)
    expect(he).not.toContain('NEXT_NOT_FOUND')
    sinInterno(he)
  })
})
