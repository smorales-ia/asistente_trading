// Lectura y forma de la pantalla Estrategias y combinaciones (RF-16 · Spec §3.2 · §8.2). `leerCombinaciones()` solo
// lee (`estrategias`, `activos`, `backtests`, `combinaciones`) con el cliente de la sesión, bajo RLS. `armarVista()`
// solo agrupa: el estado de cada celda es el que guardó la RPC de RF-16 en `combinaciones`; la pantalla no lo
// deduce de las corridas (skill reglas-proyecto §Cero lógica de negocio en la UI).
import { crearClienteServidor } from '../supabase/servidor'

/** Los 5 activos vistos de la matriz, en el orden de la Spec (§1.2), y los dos timeframes. */
export const ACTIVOS_MATRIZ = ['spx', 'ndx', 'xauusd', 'eurusd', 'btcusdt'] as const
export const TIMEFRAMES_MATRIZ = ['1d', '4h'] as const

export interface EstrategiaLeida {
  id: string
  nombre: string | null
}

export interface ActivoLeido {
  id: string
  nombre: string | null
}

export interface CorridaLeida {
  codigo: string
  estrategia_id: string
  activo_id: string | null
  timeframe: string | null
  periodo: string
  variante: string | null
  profit_factor: number | null
  t_stat: number | null
  mc_dd_p95: number | null
  clasificacion: string | null
}

export interface CombinacionLeida {
  estrategia_id: string
  activo_id: string
  timeframe: string
  decision: string
  motivo: string
  decidido_por: string | null
  decidido_en: string | null
}

export interface DatosCombinaciones {
  estrategias: EstrategiaLeida[]
  activos: ActivoLeido[]
  backtests: CorridaLeida[]
  combinaciones: CombinacionLeida[]
}

export type LecturaCombinaciones = { ok: false } | { ok: true; datos: DatosCombinaciones }

const COLUMNAS_BACKTESTS = 'codigo, estrategia_id, activo_id, timeframe, periodo, variante, profit_factor, t_stat, mc_dd_p95, clasificacion'
const COLUMNAS_COMBINACIONES = 'estrategia_id, activo_id, timeframe, decision, motivo, decidido_por, decidido_en'

/** Las cuatro lecturas; cualquier error (o un cliente que no se puede crear) da `{ ok: false }`, sin el detalle. */
export async function leerCombinaciones(): Promise<LecturaCombinaciones> {
  try {
    const cliente = await crearClienteServidor()
    const [e, a, b, c] = await Promise.all([
      cliente.from('estrategias').select('id, nombre').order('id', { ascending: true }),
      cliente.from('activos').select('id, nombre').order('id', { ascending: true }),
      cliente.from('backtests').select(COLUMNAS_BACKTESTS).order('codigo', { ascending: true }),
      cliente.from('combinaciones').select(COLUMNAS_COMBINACIONES).order('estrategia_id', { ascending: true }),
    ])
    if (e.error || a.error || b.error || c.error) return { ok: false }
    return {
      ok: true,
      datos: {
        estrategias: (e.data ?? []) as EstrategiaLeida[],
        activos: (a.data ?? []) as ActivoLeido[],
        backtests: (b.data ?? []) as CorridaLeida[],
        combinaciones: (c.data ?? []) as CombinacionLeida[],
      },
    }
  } catch {
    return { ok: false }
  }
}

export type EstadoCelda = 'activa' | 'descartada' | null

export interface Celda {
  activo_id: string
  activo_nombre: string
  timeframe: string
  /** Tal como lo guardó `combinaciones.decision`; `null` = sin decisión. */
  estado: EstadoCelda
  /** Métricas de la corrida `diseno` de la combinación. */
  profit_factor: number | null
  t_stat: number | null
  mc_dd_p95: number | null
  motivo: string | null
  decidido_por: string | null
  decidido_en: string | null
  codigos: string[]
}

export interface CorridaVista {
  codigo: string
  periodo: string
  activo_id: string | null
  timeframe: string | null
  variante: string | null
  profit_factor: number | null
  clasificacion: string | null
}

export interface EstrategiaVista {
  id: string
  nombre: string
  celdas: Celda[]
  agregado: CorridaVista[]
  noVistos: CorridaVista[]
  fueraDeMuestra: CorridaVista[]
}

export interface Vista {
  estrategias: EstrategiaVista[]
}

const aVista = (b: CorridaLeida): CorridaVista => ({
  codigo: b.codigo,
  periodo: b.periodo,
  activo_id: b.activo_id,
  timeframe: b.timeframe,
  variante: b.variante,
  profit_factor: b.profit_factor,
  clasificacion: b.clasificacion,
})

/** Agrupa por estrategia y por celda (activo × timeframe). No calcula ningún estado. */
export function armarVista(datos: DatosCombinaciones): Vista {
  const nombreActivo = new Map(datos.activos.map((a) => [a.id, a.nombre ?? a.id]))
  return {
    estrategias: datos.estrategias.map((e) => {
      const propias = datos.backtests.filter((b) => b.estrategia_id === e.id)
      const celdas: Celda[] = []
      for (const activo of ACTIVOS_MATRIZ)
        for (const timeframe of TIMEFRAMES_MATRIZ) {
          const deCelda = propias.filter((b) => b.activo_id === activo && b.timeframe === timeframe)
          const diseno = deCelda.find((b) => b.periodo === 'diseno')
          const decision = datos.combinaciones.find((c) => c.estrategia_id === e.id && c.activo_id === activo && c.timeframe === timeframe)
          const estado: EstadoCelda = decision?.decision === 'activa' || decision?.decision === 'descartada' ? decision.decision : null
          celdas.push({
            activo_id: activo,
            activo_nombre: nombreActivo.get(activo) ?? activo,
            timeframe,
            estado,
            profit_factor: diseno?.profit_factor ?? null,
            t_stat: diseno?.t_stat ?? null,
            mc_dd_p95: diseno?.mc_dd_p95 ?? null,
            motivo: decision?.motivo ?? null,
            decidido_por: decision?.decidido_por ?? null,
            decidido_en: decision?.decidido_en ?? null,
            codigos: deCelda.map((b) => b.codigo).sort(),
          })
        }
      return {
        id: e.id,
        nombre: e.nombre ?? e.id,
        celdas,
        agregado: propias.filter((b) => b.activo_id === null).map(aVista),
        noVistos: propias.filter((b) => b.periodo === 'no_visto').map(aVista),
        fueraDeMuestra: propias.filter((b) => b.periodo === 'prueba').map(aVista),
      }
    }),
  }
}
