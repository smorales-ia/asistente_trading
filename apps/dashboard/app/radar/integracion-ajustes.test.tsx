// INT-1 · Integración de la Tanda 3 en la pantalla (tarea 152): del enlace del correo a `/radar` y de una consola a la
// otra, Posiciones con broker y financiación estimada a la vez, el lector recibe el canónico, y la pantalla y los correos
// dicen lo mismo. Datos inventados, sin red (RT-08).
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { plantillaInforme, plantillaSenal } from '../../../../scripts/n8n/plantillas.ts'

const estado = vi.hoisted(() => ({
  usuario: null as { id: string } | null,
  cliente: {} as unknown,
  revalidar: vi.fn(),
  grafico: vi.fn(),
}))
vi.mock('@supabase/ssr', () => ({ createServerClient: () => estado.cliente, createBrowserClient: () => estado.cliente }))
vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => estado.revalidar(...a) }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }), headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/radar',
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  redirect: (r: string) => {
    throw new Error(`NEXT_REDIRECT:${r}`)
  },
}))
vi.mock('../../components/radar/grafico-tradingview.tsx', () => ({
  GraficoTradingView: (props: unknown) => {
    estado.grafico(props)
    return null
  },
}))

import { VistaTarjetaSenal } from '../../components/radar/tarjeta-senal.tsx'
import { type FilaMetricas, textoPropuesta } from '../../lib/radar/metricas.ts'
import { leerPosiciones } from '../../lib/radar/posiciones.ts'
import { GET as confirmar } from '../auth/confirmar/route.ts'
import LayoutBacktest from '../backtest/layout.tsx'
import PaginaBacktest from '../backtest/page.tsx'
import LayoutRadar from './layout.tsx'
import PaginaRadar from './page.tsx'
import { publicarVersion } from './parametros/acciones.ts'
import { cerrarPosicion, moverStop } from './posiciones/acciones.ts'
import PaginaPosiciones from './posiciones/page.tsx'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const YA_PUBLICASTE = 'Ya publicaste una versión este mes. Si es una emergencia, marca Emergencia y escribe el motivo.'
const USUARIO = { id: '00000000-0000-4000-8000-0000000000aa' }
const UUID = '00000000-0000-4000-8000-000000000001'
const dec = (s: string): string =>
  s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

type Filas = Record<string, unknown>

/** Cliente doble: cada tabla responde sus filas (por defecto `[]`); en consulta de fila única, la primera o `null`. */
function cliente(tablas: Record<string, Filas[]> = {}) {
  const consulta = (tabla: string): unknown => {
    let unica = false
    const cadena: unknown = new Proxy(
      {},
      {
        get: (_o, metodo) => {
          if (metodo === 'then') {
            const filas = structuredClone(tablas[tabla] ?? [])
            const data = unica ? (filas[0] ?? null) : filas
            return (si: (v: unknown) => unknown, no?: (e: unknown) => unknown) =>
              Promise.resolve({ data, error: null }).then(si, no)
          }
          return () => {
            if (metodo === 'single' || metodo === 'maybeSingle') unica = true
            return cadena
          }
        },
      },
    )
    return cadena
  }
  return {
    auth: {
      getUser: async () => ({ data: { user: estado.usuario }, error: null }),
      exchangeCodeForSession: async (_code: string) => ({ error: null }),
    },
    from: (tabla: string) => consulta(tabla),
    rpc: (nombre: string) => consulta(nombre),
  }
}

/** `riesgo_abierto_total` entrega siempre su fila, también sin posiciones. */
const TOTAL: Filas = {
  posiciones_abiertas: 0, riesgo_abierto_usd: 0, capital_usd: 5000, riesgo_abierto_pct: 0, limite_pct: 3,
  nocional_usd: 0, apalancamiento_x: 0, margen_usado_usd: 0, margen_libre_usd: 5000, margen_libre_pct: 100,
}

beforeEach(() => {
  estado.usuario = USUARIO
  estado.cliente = cliente()
  estado.revalidar.mockReset()
  estado.grafico.mockReset()
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

/** Los enlaces `href` + texto de un trozo de HTML. */
const enlaces = (html: string): [string, string][] =>
  [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1]!, dec(m[2]!)])

/** El `<nav>` con ese nombre y el resto del HTML. */
function partir(html: string, nombre: string): { dentro: string; fuera: string } {
  const nav = new RegExp(`<nav[^>]*aria-label="${nombre}"[^>]*>[\\s\\S]*?</nav>`).exec(html)?.[0] ?? ''
  expect(nav, `falta el menú «${nombre}»`).not.toBe('')
  return { dentro: nav, fuera: html.replace(nav, '') }
}

describe('Tanda 3 · INT-1 · navegación', () => {
  it('INT-1 T3 · C10 · del correo a /radar y de una consola a la otra', async () => {
    const respuesta = await confirmar(new Request('https://ejemplo.invalid/auth/confirmar?code=abc'))
    expect(respuesta.status).toBe(307)
    expect(respuesta.headers.get('location')?.endsWith('/radar')).toBe(true)

    estado.cliente = cliente({ riesgo_abierto_total: [TOTAL] })
    const radar = renderToStaticMarkup(await LayoutRadar({ children: await PaginaRadar() }))
    const menuRadar = partir(radar, 'Dashboard del Radar')
    expect(enlaces(menuRadar.dentro)).toHaveLength(6)
    expect(enlaces(menuRadar.fuera)).toContainEqual(['/backtest', 'Consola de Backtest'])

    const backtest = renderToStaticMarkup(
      await LayoutBacktest({ children: await PaginaBacktest({ searchParams: Promise.resolve({}) }) }),
    )
    const menuBacktest = partir(backtest, 'Consola de Backtest')
    expect(enlaces(menuBacktest.fuera)).toContainEqual(['/radar', 'Dashboard del Radar'])
  })

  it('INT-1 T3 · C11 · Posiciones con broker y financiación estimada', async () => {
    estado.cliente = cliente({
      riesgo_abierto: [
        {
          posicion_id: 'a', activo_id: 'btcusdt', activo_nombre: 'Bitcoin de prueba', instrumento_vivo: 'BTCUSDT',
          timeframe: '4h', lado: 'largo', estado: 'abierta', entrada_real: 60000, stop_actual: 59000, objetivo: 62000,
          pasos: 100, abierta_en: '2026-03-16T01:00:00Z', dias: 2, riesgo_usd: 1, riesgo_pct: 0.02, nocional_usd: 60,
          margen_usd: 60, ultima_regla: 'be', ultima_accion: 'mover_stop_be', ultimo_dia: '2026-03-17', r_flotante: 1,
        },
      ],
      riesgo_abierto_total: [{ ...TOTAL, posiciones_abiertas: 1 }],
      activos: [{ id: 'btcusdt', broker: 'BINANCE' }],
      evaluaciones_guardian: [{ posicion_id: 'a', dia: '2026-03-17', datos: { financiacion_r: 0.17 } }],
    })

    const lectura = await leerPosiciones()
    expect(lectura.ok).toBe(true)
    if (!lectura.ok) return
    expect(lectura.datos.posiciones).toHaveLength(1)
    expect(lectura.datos.posiciones[0]).toMatchObject({ broker: 'BINANCE', financiacion_r: 0.17 })

    const html = renderToStaticMarkup(await PaginaPosiciones())
    expect([...html.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => dec(m[1]!))).toContain('Financiación estimada (R)')
    const celdas = [...html.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => dec(m[1]!))
    expect(celdas).toContain('0,17R')
    expect(celdas).toContain('Mover el stop a breakeven (BE) · 17-03-2026')
    expect([...html.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)].map((m) => dec(m[1]!))).toEqual(['Mover stop', 'Cerré'])
    expect(estado.grafico).toHaveBeenCalledTimes(1)
    expect(estado.grafico.mock.calls[0]?.[0]).toMatchObject({ simbolo: 'BTCUSDT', broker: 'BINANCE', timeframe: '4h' })
  })
})

describe('Tanda 3 · INT-1 · permisos en la pantalla', () => {
  it('INT-1 T3 · C12 · el lector recibe el canónico; la pantalla no decide', async () => {
    const datos = (campos: Record<string, string>): FormData => {
      const f = new FormData()
      for (const [c, v] of Object.entries(campos)) f.set(c, v)
      return f
    }
    const publicar = () =>
      publicarVersion({ estado: 'inicial' }, datos({ contenido: '{"capital":{"base_usd":5000}}', motivo: 'Prueba' }))
    const rpc = vi.fn(async (_nombre: string, _args?: unknown) => ({
      data: null as unknown,
      error: { message: 'permission denied for function', code: '42501' },
    }))
    estado.cliente = { ...cliente(), rpc }

    const casos: [string, Filas, () => Promise<unknown>][] = [
      ['mover_stop', { posicion_id: UUID, nuevo_stop: 1985 },
        () => moverStop({ estado: 'inicial' }, datos({ posicion_id: UUID, nuevo_stop: '1985' }))],
      ['cerrar_posicion', { posicion_id: UUID, motivo: 'no_llenada', precio: null, swap_usd: null },
        () => cerrarPosicion({ estado: 'inicial' }, datos({ posicion_id: UUID, motivo: 'no_llenada' }))],
      ['nueva_version_parametros', { contenido: { capital: { base_usd: 5000 } }, motivo: 'Prueba', emergencia: false }, publicar],
    ]
    for (const [nombre, argumentos, accion] of casos) {
      rpc.mockClear()
      const resultado = await accion()
      expect(rpc, nombre).toHaveBeenCalledTimes(1)
      expect(rpc.mock.calls[0]?.[0]).toBe(nombre)
      expect(rpc.mock.calls[0]?.[1], nombre).toMatchObject(argumentos)
      expect(resultado, nombre).toEqual({ estado: 'error', mensaje: CANONICO })
      expect(JSON.stringify(resultado), nombre).not.toMatch(/42501|permission/)
    }

    rpc.mockClear()
    rpc.mockImplementation(async () => ({ data: null, error: { message: 'una_vez_al_mes: ya hay una versión', code: 'P0001' } }))
    expect(await publicar()).toEqual({ estado: 'error', mensaje: YA_PUBLICASTE })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(estado.revalidar).not.toHaveBeenCalled()
  })
})

/** La «Señal A» de RF-32 §5 con el activo ORO. */
const SENAL_A = {
  id: UUID, activo_id: 'xauusd', lado: 'largo', estado: 'nueva', entrada: 4088.5, stop: 4021, objetivo: 4223.5,
  pasos: 6, riesgo_real_pct: 0.95, vence_en: '2026-03-04T22:00:00Z', creado_en: '2026-03-03T22:01:00Z',
  validaciones: ['mismo_activo', 'viernes', 'veto_macro', 'direccion', 'escalera', 'tamano', 'portafolio'].map((regla) => ({
    regla,
    resultado: regla === 'veto_macro' ? 'no_aplica' : 'ok',
  })),
  explicacion: null, llm_rechazado: false, motivo_rechazo: null,
}
const ORO = { id: 'xauusd', nombre: 'Oro (XAU/USD)', paso: 0.1, paso_unidad: 'oz', instrumento_vivo: 'XAUUSD', broker: 'OANDA' }

/** Una fila de `metricas_mensuales`; lo que no se nombra va en `null`. */
const metrica = (n: number, cambios: Partial<FilaMetricas>): FilaMetricas => ({
  combinacion_id: `00000000-0000-4000-8000-0000000000c${n}`, mes: '2026-11-01', operaciones: null, profit_factor: null,
  drawdown_max_pct: null, expectativa_r: null, acierto_pct: null, ignoradas_ganadoras: null,
  salidas_regla_dura_al_objetivo: null, propuesta_pausa: false, motivo_pausa: null, operaciones_cerradas_total: null,
  estado_caida: null, drawdown_diseno_pct: null, umbral_caida_pct: null, empates_sin_resolver: null, ...cambios,
})

/** F1 a F5 de RF-34 C5, con el texto de propuesta que le toca a cada una. */
const FILAS: [FilaMetricas, string][] = [
  [
    metrica(1, {
      operaciones: 5, operaciones_cerradas_total: 5, estado_caida: 'medida', drawdown_max_pct: 7, drawdown_diseno_pct: 4.5,
      umbral_caida_pct: 6.75, ignoradas_ganadoras: 1, salidas_regla_dura_al_objetivo: 0, empates_sin_resolver: 2,
      propuesta_pausa: true, motivo_pausa: 'Caída 7,0 % sobre el umbral de 6,8 %',
    }),
    'Pausa propuesta: Caída 7,0 % sobre el umbral de 6,8 %',
  ],
  [
    metrica(2, { operaciones: 0, operaciones_cerradas_total: 0, estado_caida: 'sin_datos' }),
    'Sin propuesta de pausa: caída sin datos',
  ],
  [
    metrica(3, {
      operaciones: 3, operaciones_cerradas_total: 3, estado_caida: 'insuficiente', drawdown_max_pct: 0,
      drawdown_diseno_pct: 4, umbral_caida_pct: 6,
    }),
    'Sin propuesta de pausa: caída insuficiente (3 operaciones cerradas)',
  ],
  [
    metrica(4, { operaciones_cerradas_total: 5, estado_caida: 'medida', drawdown_max_pct: 20 }),
    'Sin propuesta de pausa: falta la corrida de diseño de referencia',
  ],
  [
    metrica(5, {
      operaciones_cerradas_total: 6, estado_caida: 'medida', drawdown_max_pct: 2.4, drawdown_diseno_pct: 6,
      umbral_caida_pct: 8,
    }),
    'Sin propuesta de pausa',
  ],
]

describe('Tanda 3 · INT-1 · documentos en la pantalla', () => {
  it('INT-1 T3 · C13 · la pantalla y los correos dicen lo mismo', () => {
    const html = renderToStaticMarkup(
      createElement(VistaTarjetaSenal as never, {
        senal: SENAL_A, activo: ORO, enVuelo: null, estado: { estado: 'inicial' },
      } as never) as ReactNode,
    )
    const aviso = plantillaSenal({ senal: SENAL_A, activo: { nombre: ORO.nombre, paso: ORO.paso, unidad: ORO.paso_unidad } })
      .texto.split('\n')

    // Solo la cabecera y las cifras: la sección «Explicación» repite la plantilla y daría verde por sí sola.
    const h2 = dec(/<h2\b[^>]*>([\s\S]*?)<\/h2>/.exec(html)?.[1] ?? '')
    expect(aviso[0]).toBe('🟢 SEÑAL · ORO · largo')
    expect(h2).toBe(aviso[0])
    const cifras = dec(/<dl\b[^>]*>([\s\S]*?)<\/dl>/.exec(html)?.[1] ?? '')
    expect(cifras).toContain('Tamaño 6 pasos (0,6 oz)')
    expect(aviso[2]?.startsWith('Tamaño 6 pasos (0,6 oz)'), aviso[2]).toBe(true)
    expect(aviso[1]).toBe('Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5')
    for (const precio of ['Entrada 4.088,5 (buy-stop)', 'Stop 4.021,0', 'Objetivo 4.223,5']) expect(cifras).toContain(precio)

    for (const [fila, esperado] of FILAS) {
      expect(textoPropuesta(fila), fila.combinacion_id).toBe(esperado)
      const lineas = plantillaInforme({ mes: '2026-11', narrativa: null, metricas: [fila] }).texto.split('\n')
      // Título, narrativa, tres líneas de la fila y marco honesto: la quinta es la propuesta.
      expect(lineas, fila.combinacion_id).toHaveLength(6)
      expect(lineas[1]).toBe('Sin narrativa este mes.')
      expect(lineas[4], fila.combinacion_id).toBe(textoPropuesta(fila))
    }
  })
})
