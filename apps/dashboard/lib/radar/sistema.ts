// Sistema (RF-35 · Spec §8.3 Sistema · §6.3): las cinco lecturas de la pantalla con la sesión del usuario (clave
// `publishable`, RLS): el semáforo de alertas que calcula la base (`semaforo_alertas_tv`), los `jobs_runs` de hoy, las
// notificaciones fallidas, el calendario macro de 7 días y los parámetros vigentes. «Hoy» y los 7 días se cuentan en
// hora de Chile, de 00:00 a 00:00 (S7). Ante cualquier error devuelve `{ ok: false }`, sin el detalle.
import { crearClienteServidor } from '../supabase/servidor'
import { inicioDelDiaEnChile } from './senales'

export interface AlertaSistema {
  activo_id: string
  activo_nombre: string | null
  alert_name: string
  ultimo_latido: string | null
  vence_el: string | null
  estado: string
}

export interface JobSistema {
  job: string
  inicio: string
  fin: string | null
  estado: string | null
}

export interface FallidaSistema {
  id: string
  tipo: string
  prioridad: string
  canal: string
  intentos: number
}

export interface EventoSistema {
  fecha_utc: string
  pais: string | null
  evento: string
  impacto: string | null
}

export interface ParametrosSistema {
  version: number
  contenido: unknown
  motivo: string | null
  creado_en: string
}

export interface DatosSistema {
  alertas: AlertaSistema[]
  jobs: JobSistema[]
  fallidas: FallidaSistema[]
  eventos: EventoSistema[]
  parametros: ParametrosSistema | null
}

export type ResultadoSistema = { ok: true; datos: DatosSistema } | { ok: false }

export async function leerSistema(ahora: Date = new Date()): Promise<ResultadoSistema> {
  try {
    const cliente = await crearClienteServidor()
    const hoy = inicioDelDiaEnChile(ahora)
    const manana = inicioDelDiaEnChile(ahora, 1)
    const enSieteDias = inicioDelDiaEnChile(ahora, 7)
    const [alertas, jobs, fallidas, eventos, parametros] = await Promise.all([
      cliente.rpc('semaforo_alertas_tv'),
      cliente
        .from('jobs_runs')
        .select('job, inicio, fin, estado')
        .gte('inicio', hoy)
        .lt('inicio', manana)
        .order('inicio', { ascending: false })
        .limit(200),
      cliente
        .from('notificaciones')
        .select('id, tipo, prioridad, canal, intentos')
        .eq('estado', 'fallida')
        .order('proximo_intento', { ascending: false })
        .limit(50),
      cliente
        .from('eventos_macro')
        .select('fecha_utc, pais, evento, impacto')
        .gte('fecha_utc', hoy)
        .lt('fecha_utc', enSieteDias)
        .order('fecha_utc', { ascending: true }),
      cliente
        .from('parametros')
        .select('version, contenido, motivo, creado_en')
        .eq('vigente', true)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])
    if (alertas.error || jobs.error || fallidas.error || eventos.error || parametros.error) return { ok: false }
    return {
      ok: true,
      datos: {
        alertas: (alertas.data ?? []) as unknown as AlertaSistema[],
        jobs: (jobs.data ?? []) as unknown as JobSistema[],
        fallidas: (fallidas.data ?? []) as unknown as FallidaSistema[],
        eventos: (eventos.data ?? []) as unknown as EventoSistema[],
        parametros: (parametros.data ?? null) as unknown as ParametrosSistema | null,
      },
    }
  } catch {
    return { ok: false }
  }
}
