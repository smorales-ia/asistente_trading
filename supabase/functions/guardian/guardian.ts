// RF-24 · lógica de la Edge Function `guardian` (Spec §4.2 Flujo D · §4.3 · RN-32). La lanza `lanzar_guardian()` por
// pg_net a las 17:10 de Nueva York (migración 0016). Por cada posición abierta con el mercado abierto y la vela de hoy,
// llama a `evaluarGuardian` de radar-core (la misma regla que se backtesteó, Spec §1.5 reglas 2 y 8) y deja la
// evaluación con `registrar_evaluacion_guardian()`, que encola el aviso 🟠 si hay regla. Nunca mueve el stop ni cierra:
// el sistema solo avisa (Spec §1.5 regla 4). `jobs_runs` al empezar y al terminar (RNF-06), sin el texto de un error.
// La base llega inyectada (`db`): en Deno la arma index.ts con PostgREST; en las pruebas es un mock.
import { compararSecreto } from '../ingest/ingest.ts'
import { evaluarGuardian, mercadoAbierto, VARIANTES_GESTION } from '../../../packages/radar-core/src/mod.ts'
import type {
  Direccion,
  Estrategia,
  HorarioMercado,
  VarianteGestion,
  VelaGuardian,
} from '../../../packages/radar-core/src/mod.ts'

export type Fila = Record<string, unknown>
export type EstadoJob = 'ok' | 'error' | 'omitido'

export interface Evaluacion {
  posicion_id: string
  /** Fecha de Nueva York de la corrida (`AAAA-MM-DD`, spec S3). */
  dia: string
  regla: string
  accion: string
  datos: Fila
}

export interface Resumen {
  posiciones: number
  evaluadas: number
  nuevas: number
  omitidas_mercado_cerrado: number
  sin_vela: number
  errores: number
}

/** Lo que `correrGuardian` necesita de la base. */
export interface DbGuardian {
  /** Inserta la fila de `jobs_runs` y devuelve su id. */
  iniciarJob(job: string): Promise<string>
  /** RPC `posiciones_guardian()`: una fila por posición abierta, con sus velas desde el llenado. */
  posicionesGuardian(): Promise<Fila[]>
  /** RPC `registrar_evaluacion_guardian()`: `true` si la fila es nueva. */
  registrarEvaluacion(e: Evaluacion): Promise<boolean>
  terminarJob(id: string, cierre: { estado: EstadoJob; detalle: Fila }): Promise<void>
}

export interface ResultadoGuardian {
  estado: EstadoJob
  resumen: Resumen
}

const ESTRATEGIAS: readonly string[] = ['E1', 'E2', 'E3', 'E4', 'E5']
const FECHA_NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' })

/** Fecha `AAAA-MM-DD` de un instante en Nueva York. */
export function fechaNuevaYork(instante: Date): string {
  return FECHA_NY.format(instante)
}

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : Number.NaN)

function numero(v: unknown): number {
  const n = num(v)
  if (!Number.isFinite(n)) throw new Error('dato no numérico')
  return n
}

function instante(v: unknown): number {
  const ms = typeof v === 'string' ? Date.parse(v) : Number.NaN
  if (!Number.isFinite(ms)) throw new Error('fecha inválida')
  return ms
}

/** Velas de la fila: válidas, desde `abierta_en`, hasta `ahora` (nunca una vela futura) y en orden. */
function velasDe(v: unknown, desde: number, hasta: number): VelaGuardian[] {
  if (!Array.isArray(v)) throw new Error('velas mal formadas')
  const out = v.map((x): VelaGuardian & { ms: number } => {
    const f = (x ?? {}) as Fila
    const ema = f['ema50']
    return {
      ts: new Date(instante(f['ts'])).toISOString(),
      ms: instante(f['ts']),
      high: numero(f['high']),
      low: numero(f['low']),
      close: numero(f['close']),
      ema50: ema === null || ema === undefined ? null : numero(ema),
    }
  })
  return out
    .filter((x) => x.ms >= desde && x.ms <= hasta)
    .sort((a, b) => a.ms - b.ms)
    .map(({ ts, high, low, close, ema50 }) => ({ ts, high, low, close, ema50 }))
}

/** Corre el guardián sobre todas las posiciones abiertas. Lanza solo si no pudo abrir o cerrar el job. */
export async function correrGuardian(db: DbGuardian, ahora: Date): Promise<ResultadoGuardian> {
  const jobId = await db.iniciarJob('guardian')
  const resumen: Resumen = { posiciones: 0, evaluadas: 0, nuevas: 0, omitidas_mercado_cerrado: 0, sin_vela: 0, errores: 0 }

  let filas: Fila[]
  try {
    filas = await db.posicionesGuardian()
  } catch {
    // Sin el texto del error: podría traer el detalle de Postgres o el cuerpo de un servicio (RNF-04).
    await db.terminarJob(jobId, { estado: 'error', detalle: { ...resumen, motivo: 'lectura_fallida' } })
    return { estado: 'error', resumen }
  }

  const dia = fechaNuevaYork(ahora)
  for (const p of filas) {
    resumen.posiciones++
    try {
      if (!mercadoAbierto(dia, (p['horario_mercado'] ?? null) as HorarioMercado | null)) {
        resumen.omitidas_mercado_cerrado++
        continue
      }
      const velas = velasDe(p['velas'], instante(p['abierta_en']), ahora.getTime())
      const ultima = velas[velas.length - 1]
      if (ultima === undefined || fechaNuevaYork(new Date(ultima.ts)) !== dia) {
        resumen.sin_vela++
        continue
      }
      const variante = String(p['variante_gestion'])
      const estrategia = String(p['estrategia_id'])
      const lado = p['lado']
      if (!(VARIANTES_GESTION as readonly string[]).includes(variante)) throw new Error('variante desconocida')
      if (!ESTRATEGIAS.includes(estrategia)) throw new Error('estrategia desconocida')
      if (lado !== 'largo' && lado !== 'corto') throw new Error('lado desconocido')

      const r = evaluarGuardian({
        variante: variante as VarianteGestion,
        estrategia: estrategia as Estrategia,
        direccion: lado as Direccion,
        entrada: numero(p['entrada_real']),
        stopInicial: numero(p['stop_inicial']),
        stopActual: numero(p['stop_actual']),
        velas,
      })
      const nueva = await db.registrarEvaluacion({
        posicion_id: String(p['id']),
        dia,
        regla: r.regla,
        accion: r.accion,
        datos: {
          dias: r.dias,
          r_flotante: r.rFlotante,
          tocado_1r: r.tocado1R,
          activo_id: p['activo_id'],
          lado,
          estrategia_id: estrategia,
          variante_gestion: variante,
          timeframe: p['timeframe'],
          stop_actual: numero(p['stop_actual']),
          vela: ultima,
        },
      })
      resumen.evaluadas++
      if (nueva) resumen.nuevas++
    } catch {
      // Una posición mal formada (o una escritura que falló) no frena a las demás; el job queda en error.
      resumen.errores++
    }
  }

  const estado: EstadoJob =
    resumen.errores > 0 ? 'error' : resumen.posiciones > 0 && resumen.omitidas_mercado_cerrado === resumen.posiciones ? 'omitido' : 'ok'
  await db.terminarJob(jobId, { estado, detalle: { ...resumen } })
  return { estado, resumen }
}

const json = (status: number, cuerpo: unknown): Response =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })

/**
 * Atiende el POST de `lanzar_guardian()`. Solo con la clave del service role (`Authorization: Bearer …`, comparada en
 * tiempo constante): otra clave recibe 401 sin tocar la base. Un fallo responde 500 sin texto interno.
 */
export async function manejarPeticion(req: Request, opciones: { clave: string; db: DbGuardian; ahora: Date }): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'metodo_no_permitido' })
  if (opciones.clave === '') return json(500, { error: 'guardian_fallo' })
  const bearer = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!(await compararSecreto(bearer, opciones.clave))) return json(401, { error: 'no_autorizado' })
  try {
    const r = await correrGuardian(opciones.db, opciones.ahora)
    if (r.estado === 'error') return json(500, { error: 'guardian_fallo' })
    return json(200, { estado: r.estado, ...r.resumen })
  } catch {
    return json(500, { error: 'guardian_fallo' })
  }
}
