// Posiciones abiertas (RF-33 · Spec §8.3 Posiciones · §6.3 vista `riesgo_abierto` · RN-04): lee las dos vistas con la
// sesión del usuario (clave `publishable`, RLS por `security_invoker`). El riesgo abierto, el nocional, el margen y el
// capital los calcula Postgres con el stop actual (BE aporta 0); aquí no se calcula ningún número. Ante cualquier
// error devuelve `{ ok: false }`, sin el detalle de la base. Tanda 3: cada fila suma el `broker` de su activo (Spec §4.6
// INT-1 P1) y la financiación estimada de su última evaluación del guardián (`evaluaciones_guardian`, §4.6 RF-33 P2).
import { crearClienteServidor } from '../supabase/servidor'

/** Una fila de `riesgo_abierto` (una por posición abierta, breakeven o reducida). */
export interface FilaRiesgoAbierto {
  posicion_id: string
  activo_id: string
  activo_nombre: string | null
  instrumento_vivo: string | null
  timeframe: string | null
  lado: string
  estado: string
  entrada_real: number | null
  stop_actual: number | null
  objetivo: number | null
  pasos: number | null
  abierta_en: string
  dias: number | null
  riesgo_usd: number | null
  riesgo_pct: number | null
  nocional_usd: number | null
  margen_usd: number | null
  ultima_regla: string | null
  ultima_accion: string | null
  ultimo_dia: string | null
  r_flotante: number | null
  /** Broker del activo (`activos.broker`, Spec §4.6 INT-1 P1): sin él no se pinta el gráfico. */
  broker: string | null
  /** Financiación estimada en R que guardó el guardián en su evaluación de `ultimo_dia` (Spec §4.6 RF-33 P2). */
  financiacion_r: number | null
}

/** La única fila de `riesgo_abierto_total`. */
export interface TotalRiesgoAbierto {
  posiciones_abiertas: number | null
  riesgo_abierto_usd: number | null
  capital_usd: number | null
  riesgo_abierto_pct: number | null
  limite_pct: number | null
  nocional_usd: number | null
  apalancamiento_x: number | null
  margen_usado_usd: number | null
  margen_libre_usd: number | null
  margen_libre_pct: number | null
}

export type ResultadoPosiciones =
  | { ok: true; datos: { posiciones: FilaRiesgoAbierto[]; total: TotalRiesgoAbierto } }
  | { ok: false }

const COLUMNAS =
  'posicion_id, activo_id, activo_nombre, instrumento_vivo, timeframe, lado, estado, entrada_real, stop_actual, objetivo, pasos, abierta_en, dias, riesgo_usd, riesgo_pct, nocional_usd, margen_usd, ultima_regla, ultima_accion, ultimo_dia, r_flotante'
const COLUMNAS_TOTAL =
  'posiciones_abiertas, riesgo_abierto_usd, capital_usd, riesgo_abierto_pct, limite_pct, nocional_usd, apalancamiento_x, margen_usado_usd, margen_libre_usd, margen_libre_pct'

/** Texto de la regla del guardián (RN-32 · RF-33 S5; `t15` es literal de §8.3; `be`, Spec §4.6 RF-33 P4). */
export const TEXTO_REGLA: Readonly<Record<string, string>> = {
  t15: '15 días sin tocar +1R',
  t25: 'Día 25',
  ema50: 'Cierre diario contra EMA50',
  be: 'Mover el stop a breakeven (BE)',
  gap: 'Stop con gap',
  ninguna: 'Ninguna',
}

// Los motivos de cierre (S6) viven en components/radar/formulario-cierre.tsx: este archivo importa el cliente de
// servidor (next/headers) y un componente de cliente no puede importarlo.

type FilaVista = Omit<FilaRiesgoAbierto, 'broker' | 'financiacion_r'>
interface FilaActivo {
  id: string
  broker: string | null
}
interface FilaEvaluacion {
  posicion_id: string
  dia: string
  datos: Record<string, unknown> | null
}

/** `datos.financiacion_r` de la evaluación del `ultimo_dia` de la fila (la misma de «Última regla del guardián»); sin
 *  evaluación o sin un número finito, `null`. Solo empareja: no suma ni calcula (spec RF-33 S1). */
function financiacionDe(fila: FilaVista, evaluaciones: readonly FilaEvaluacion[]): number | null {
  if (!fila.ultimo_dia) return null
  const ev = evaluaciones.find((e) => e.posicion_id === fila.posicion_id && e.dia === fila.ultimo_dia)
  const valor = ev?.datos?.['financiacion_r']
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

export async function leerPosiciones(): Promise<ResultadoPosiciones> {
  try {
    const cliente = await crearClienteServidor()
    const [filas, total, activos] = await Promise.all([
      cliente.from('riesgo_abierto').select(COLUMNAS).order('abierta_en', { ascending: true }),
      cliente.from('riesgo_abierto_total').select(COLUMNAS_TOTAL).maybeSingle(),
      cliente.from('activos').select('id, broker'),
    ])
    if (filas.error || total.error || activos.error || !Array.isArray(filas.data) || !total.data) return { ok: false }
    const vista = filas.data as unknown as FilaVista[]
    let evaluaciones: FilaEvaluacion[] = []
    if (vista.length > 0) {
      const ev = await cliente
        .from('evaluaciones_guardian')
        .select('posicion_id, dia, datos')
        .in(
          'posicion_id',
          vista.map((f) => f.posicion_id),
        )
      if (ev.error) return { ok: false }
      evaluaciones = (ev.data ?? []) as unknown as FilaEvaluacion[]
    }
    const brokers = new Map<string, string | null>()
    for (const a of (activos.data ?? []) as unknown as FilaActivo[]) brokers.set(a.id, a.broker ?? null)
    return {
      ok: true,
      datos: {
        posiciones: vista.map((f) => ({
          ...f,
          broker: brokers.get(f.activo_id) ?? null,
          financiacion_r: financiacionDe(f, evaluaciones),
        })),
        total: total.data as unknown as TotalRiesgoAbierto,
      },
    }
  } catch {
    return { ok: false }
  }
}
