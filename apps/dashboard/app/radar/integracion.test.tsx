// INT-1 · Integración de IF-02 (tarea 132): el menú lleva a las seis pantallas, sin sesión todo va a `/entrar`, el lector
// recibe el mensaje canónico y la pantalla y el aviso escriben lo mismo. Datos inventados, sin red (RT-08).
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { plantillaSenal } from '../../../../scripts/n8n/plantillas.ts'

// Se usa el `lib/supabase/servidor.ts` real (con `exigirSesion`): lo simulado es `@supabase/ssr` y lo de Next.
const estado = vi.hoisted(() => ({ usuario: null as { id: string } | null, cliente: {} as unknown, revalidar: vi.fn() }))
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

import { VistaTarjetaSenal } from '../../components/radar/tarjeta-senal.tsx'
import { decidirSenal } from './acciones.ts'
import Layout from './layout.tsx'
import { publicarVersion } from './parametros/acciones.ts'
import { cerrarPosicion } from './posiciones/acciones.ts'
import { reintentarNotificacion } from './sistema/acciones.ts'

const CANONICO = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'
const USUARIO = { id: '00000000-0000-4000-8000-0000000000aa' }
const UUID = '00000000-0000-4000-8000-000000000001'
const dec = (s: string): string =>
  s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

/** `riesgo_abierto_total` entrega siempre su fila, también sin posiciones (RF-33 · C9 b). */
const TOTAL_VACIO = {
  posiciones_abiertas: 0, riesgo_abierto_usd: 0, capital_usd: 5000, riesgo_abierto_pct: 0, limite_pct: 3,
  nocional_usd: 0, apalancamiento_x: 0, margen_usado_usd: 0, margen_libre_usd: 5000, margen_libre_pct: 100,
}

/** Cliente doble: toda consulta responde `[]`; las de fila única, `null` (salvo el total de riesgo abierto). */
function clienteVacio() {
  const consulta = (tabla: string): unknown => {
    let unica = false
    const cadena: unknown = new Proxy(
      {},
      {
        get: (_o, metodo) => {
          if (metodo === 'then') {
            const data = unica ? (tabla === 'riesgo_abierto_total' ? TOTAL_VACIO : null) : []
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
    auth: { getUser: async () => ({ data: { user: estado.usuario }, error: null }) },
    from: (tabla: string) => consulta(tabla),
    rpc: (nombre: string) => consulta(nombre),
  }
}

type Pagina = (props: unknown) => Promise<ReactNode> | ReactNode
const PAGINAS: Readonly<Record<string, { importar: () => Promise<unknown>; texto: string }>> = {
  '/radar': { importar: () => import('./page.tsx'), texto: 'No hay señales activas.' },
  '/radar/posiciones': { importar: () => import('./posiciones/page.tsx'), texto: 'No tienes posiciones abiertas.' },
  '/radar/journal': { importar: () => import('./journal/page.tsx'), texto: 'No hay registros en el journal con ese filtro.' },
  '/radar/metricas': { importar: () => import('./metricas/page.tsx'), texto: 'Todavía no hay métricas mensuales.' },
  '/radar/sistema': { importar: () => import('./sistema/page.tsx'), texto: 'Alertas de TradingView' },
  '/radar/parametros': { importar: () => import('./parametros/page.tsx'), texto: 'Todavía no hay parámetros vigentes.' },
}

async function pintar(ruta: string): Promise<string> {
  const Page = ((await PAGINAS[ruta]!.importar()) as { default: Pagina }).default
  const hijo = await Page({ searchParams: Promise.resolve({}) })
  return renderToStaticMarkup(await Layout({ children: hijo }))
}

/** Los enlaces del menú del radar en un HTML. */
function menu(html: string): string[] {
  const nav = /<nav[^>]*aria-label="Dashboard del Radar"[^>]*>([\s\S]*?)<\/nav>/.exec(html)
  return [...(nav?.[1] ?? '').matchAll(/<a\b[^>]*href="([^"]*)"/g)].map((m) => m[1]!)
}

/** El destino del enlace con ese texto. */
function enlace(html: string, texto: string): string | undefined {
  const a = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]).find((x) => dec(x) === texto)
  return a === undefined ? undefined : /href="([^"]*)"/.exec(a)?.[1]
}

beforeEach(() => {
  estado.usuario = USUARIO
  estado.cliente = clienteVacio()
  estado.revalidar.mockReset()
  process.env['SUPABASE_URL'] = 'https://ejemplo.invalid'
  process.env['SUPABASE_PUBLISHABLE_KEY'] = 'clave-publica-de-prueba'
  vi.stubGlobal('fetch', () => {
    throw new Error('red prohibida en tests')
  })
})

describe('INT-1 · navegación del radar', () => {
  it('C6 · el menú lleva a las seis pantallas del radar', async () => {
    const primera = await pintar('/radar')
    const destinos = menu(primera)
    expect(destinos).toHaveLength(6)
    expect([...destinos].sort()).toEqual(Object.keys(PAGINAS).sort())

    const htmls: Record<string, string> = {}
    for (const ruta of destinos) {
      const html = await pintar(ruta)
      htmls[ruta] = html
      expect(menu(html), ruta).toEqual(destinos)
      expect(dec(html), ruta).toContain(PAGINAS[ruta]!.texto)
      expect(dec(html), ruta).not.toContain(CANONICO)
    }
    expect(enlace(htmls['/radar/journal']!, 'Ver métricas del mes')).toBe('/radar/metricas')
    expect(enlace(htmls['/radar/metricas']!, 'Ver journal')).toBe('/radar/journal')
  })
})

describe('INT-1 · permisos en la pantalla', () => {
  it('C8 · sin sesión a /entrar y el lector recibe el canónico', async () => {
    estado.usuario = null
    for (const ruta of Object.keys(PAGINAS)) {
      await expect(pintar(ruta), ruta).rejects.toThrow('NEXT_REDIRECT:/entrar')
    }

    estado.usuario = USUARIO
    const rpc = vi.fn(async (_nombre: string, _args?: unknown) => ({
      data: null,
      error: { message: 'permission denied for function', code: '42501' },
    }))
    estado.cliente = { ...clienteVacio(), rpc }
    const datos = (campos: Record<string, string>): FormData => {
      const f = new FormData()
      for (const [c, v] of Object.entries(campos)) f.set(c, v)
      return f
    }
    const casos: [string, () => Promise<unknown>][] = [
      ['decidir_senal', () =>
        decidirSenal({ estado: 'inicial' }, datos({ senal_id: UUID, decision: 'ejecutada', precio_real: '2001.5' }))],
      ['cerrar_posicion', () =>
        cerrarPosicion(
          { estado: 'inicial' },
          datos({ posicion_id: UUID, precio: '1990', motivo: 'manual', swap_usd: '0', captura_url: 'https://ejemplo.invalid/c.png' }),
        )],
      ['reintentar_notificacion', () => reintentarNotificacion(UUID)],
      ['nueva_version_parametros', () =>
        publicarVersion({ estado: 'inicial' }, datos({ contenido: '{"capital":{"base_usd":5000}}', motivo: 'Prueba' }))],
    ]
    for (const [nombre, accion] of casos) {
      rpc.mockClear()
      const resultado = JSON.stringify(await accion())
      expect(rpc, nombre).toHaveBeenCalledTimes(1)
      expect(rpc.mock.calls[0]?.[0]).toBe(nombre)
      expect(resultado, nombre).toContain(CANONICO)
      expect(resultado, nombre).not.toMatch(/42501|permission/)
    }
    expect(estado.revalidar).not.toHaveBeenCalled()
  })
})

const REGLAS = ['mismo_activo', 'viernes', 'veto_macro', 'direccion', 'escalera', 'tamano', 'portafolio']
const validaciones = REGLAS.map((regla) => ({ regla, resultado: 'ok' }))
/** «Señal A» de la spec de RF-32 §5. */
const SENAL_A = {
  id: UUID, activo_id: 'xauusd', lado: 'largo', estado: 'nueva', entrada: 4088.5, stop: 4021, objetivo: 4223.5,
  pasos: 6, riesgo_real_pct: 0.95, vence_en: '2026-03-04T22:00:00Z', creado_en: '2026-03-03T22:01:00Z',
  validaciones: REGLAS.map((regla) => ({ regla, resultado: regla === 'veto_macro' ? 'no_aplica' : 'ok' })),
  explicacion: null, llm_rechazado: false, motivo_rechazo: null,
}
const ORO = { id: 'xauusd', nombre: 'Oro (XAU/USD)', paso: 0.1, instrumento_vivo: 'XAUUSD' }
const EUR = { id: 'eurusd', nombre: 'EUR/USD', paso: 1, instrumento_vivo: 'EURUSD' }
const tarjeta = (senal: Record<string, unknown>, activo: typeof ORO): string =>
  renderToStaticMarkup(
    createElement(VistaTarjetaSenal as never, { senal, activo, enVuelo: null, estado: { estado: 'inicial' } } as never),
  )
const explicacionDe = (html: string): string =>
  dec(/<section\b[^>]*aria-label="Explicación"[^>]*>[\s\S]*?<\/section>/.exec(html)?.[0] ?? '')

describe('INT-1 · documentos en la pantalla', () => {
  it('C12 · la tarjeta y el 🟢 escriben los precios igual', () => {
    const eur = { ...SENAL_A, activo_id: 'eurusd', entrada: 1.105, stop: 1.09, objetivo: 1.135, pasos: 1000, validaciones }
    const casos = [
      { senal: eur, activo: EUR, entrada: '1,105', stop: '1,090', objetivo: '1,135' },
      { senal: SENAL_A, activo: ORO, entrada: '4.088,5', stop: '4.021,0', objetivo: '4.223,5' },
    ]
    for (const c of casos) {
      const pantalla = dec(tarjeta(c.senal, c.activo))
      for (const x of [`Entrada ${c.entrada} (buy-stop)`, `Stop ${c.stop}`, `Objetivo ${c.objetivo}`]) {
        expect(pantalla).toContain(x)
      }
      const aviso = plantillaSenal({ senal: c.senal, activo: c.activo }).texto.split('\n')
      expect(aviso[1]).toBe(`Entrada ${c.entrada} (buy-stop) · Stop ${c.stop} · Objetivo ${c.objetivo}`)
    }
  })

  it('C13 · la explicación que guarda redactar se ve en la tarjeta', () => {
    const explicacion = { linea_1: 'a', linea_2: 'b', linea_3: 'c', linea_4: 'd', linea_5: 'e', incoherencias: [] }
    const claude = explicacionDe(tarjeta({ ...SENAL_A, explicacion, llm_rechazado: false }, ORO))
    expect(claude).toBe('Explicación a b c d e')
    expect(claude).not.toContain('(buy-stop) ·')

    const rechazada = explicacionDe(tarjeta({ ...SENAL_A, explicacion: null, llm_rechazado: true }, ORO))
    const plantilla = plantillaSenal({ senal: SENAL_A, activo: ORO }).texto.split('\n')
    expect(plantilla).toHaveLength(4)
    expect(rechazada).toBe(`Explicación ${plantilla.join(' ')}`)
  })
})
