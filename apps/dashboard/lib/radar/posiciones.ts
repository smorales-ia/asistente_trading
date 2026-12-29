// Posiciones abiertas (RF-33 · Spec §8.3 Posiciones · §6.3 vista `riesgo_abierto` · RN-04): lee las dos vistas con la
// sesión del usuario (clave `publishable`, RLS por `security_invoker`). El riesgo abierto, el nocional, el margen y el
// capital los calcula Postgres con el stop actual (BE aporta 0); aquí no se calcula ningún número. Ante cualquier
// error devuelve `{ ok: false }`, sin el detalle de la base.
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

/** Texto de la regla del guardián (RN-32 · RF-33 S5; `t15` es literal de §8.3). */
export const TEXTO_REGLA: Readonly<Record<string, string>> = {
  t15: '15 días sin tocar +1R',
  t25: 'Día 25',
  ema50: 'Cierre diario contra EMA50',
  be: 'BE según la variante aprobada',
  gap: 'Stop con gap',
  ninguna: 'Ninguna',
}

// Los motivos de cierre (S6) viven en components/radar/formulario-cierre.tsx: este archivo importa el cliente de
// servidor (next/headers) y un componente de cliente no puede importarlo.

export async function leerPosiciones(): Promise<ResultadoPosiciones> {
  try {
    const cliente = await crearClienteServidor()
    const [filas, total] = await Promise.all([
      cliente.from('riesgo_abierto').select(COLUMNAS).order('abierta_en', { ascending: true }),
      cliente.from('riesgo_abierto_total').select(COLUMNAS_TOTAL).maybeSingle(),
    ])
    if (filas.error || total.error || !Array.isArray(filas.data) || !total.data) return { ok: false }
    return {
      ok: true,
      datos: {
        posiciones: filas.data as unknown as FilaRiesgoAbierto[],
        total: total.data as unknown as TotalRiesgoAbierto,
      },
    }
  } catch {
    return { ok: false }
  }
}
