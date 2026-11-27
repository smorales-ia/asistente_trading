import { formatoFecha, formatoHora } from './formato'

export type EstadoAlerta = 'sana' | 'sin_latido' | 'por_expirar' | 'expirada'
export type EstadoTrabajo = 'ok' | 'error' | 'omitido'
export type NombreTrabajo = 'detectar' | 'guardian' | 'notificar' | 'semana' | 'watchdog'
export type Impacto = 'alto' | 'medio' | 'bajo'

export type AlertaTradingView = {
  activo: string
  ultimo_latido: string
  vence_el: string
}

export type AlertaEvaluada = AlertaTradingView & {
  estado: EstadoAlerta
  latido_texto: string
  vence_texto: string
  dias_para_vencer: number
}

export type TrabajoDelDia = {
  nombre: NombreTrabajo
  inicio: string | null
  duracion_s: number | null
  estado: EstadoTrabajo
  detalle?: string
}

export type NotificacionFallida = {
  id: string
  tipo: string
  canal: 'email' | 'push'
  intentos: number
  error: string
}

export type EventoMacro = {
  id: string
  fecha: string
  pais: string
  evento: string
  impacto: Impacto
}

export type ParametrosVigentes = {
  version: number
  publicada_en: string
  resumen: string[]
}

export type DatosSistema = {
  alertas: AlertaEvaluada[]
  trabajos: TrabajoDelDia[]
  notificaciones: NotificacionFallida[]
  calendario: EventoMacro[]
  parametros: ParametrosVigentes
}

export type Revision = { id: string; texto: string; seccion: string }

const DIA_MS = 24 * 60 * 60 * 1000

export const NOMBRE_TRABAJO: Record<NombreTrabajo, string> = {
  detectar: 'Detectar',
  guardian: 'Guardián',
  notificar: 'Notificar',
  semana: 'Semana',
  watchdog: 'Watchdog',
}

export const DESCRIPCION_TRABAJO: Record<NombreTrabajo, string> = {
  detectar: 'Busca señales al cierre diario',
  guardian: 'Revisa las reglas duras de cada posición',
  notificar: 'Envía avisos por email y push',
  semana: 'Arma el resumen semanal',
  watchdog: 'Comprueba que las alertas sigan vivas',
}

const alertasBase: AlertaTradingView[] = [
  { activo: 'S&P 500', ultimo_latido: '2026-11-26T22:00:00.000Z', vence_el: '2027-01-12T15:00:00.000Z' },
  { activo: 'NASDAQ', ultimo_latido: '2026-11-26T22:00:00.000Z', vence_el: '2027-02-03T15:00:00.000Z' },
  { activo: 'ORO', ultimo_latido: '2026-11-26T22:00:00.000Z', vence_el: '2026-12-01T15:00:00.000Z' },
  { activo: 'EUR/USD', ultimo_latido: '2026-11-25T22:00:00.000Z', vence_el: '2027-01-20T15:00:00.000Z' },
  { activo: 'BTC', ultimo_latido: '2026-11-26T22:00:00.000Z', vence_el: '2027-03-15T15:00:00.000Z' },
]

const trabajosBase: TrabajoDelDia[] = [
  { nombre: 'detectar', inicio: '2026-11-26T22:05:00.000Z', duracion_s: 42, estado: 'ok' },
  { nombre: 'guardian', inicio: '2026-11-26T22:08:00.000Z', duracion_s: 72, estado: 'ok' },
  {
    nombre: 'notificar',
    inicio: '2026-11-26T22:12:00.000Z',
    duracion_s: 8,
    estado: 'error',
    detalle: '2 avisos no se pudieron enviar',
  },
  { nombre: 'semana', inicio: null, duracion_s: null, estado: 'omitido', detalle: 'Solo corre los viernes' },
  { nombre: 'watchdog', inicio: '2026-11-26T23:00:00.000Z', duracion_s: 3, estado: 'ok' },
]

const notificacionesBase: NotificacionFallida[] = [
  {
    id: 'n-1',
    tipo: 'Señal nueva · ORO',
    canal: 'push',
    intentos: 3,
    error: 'Tu teléfono no respondió. Es posible que el permiso de notificaciones haya caducado.',
  },
  {
    id: 'n-2',
    tipo: 'Aviso del guardián · NASDAQ',
    canal: 'email',
    intentos: 2,
    error: 'El servidor de correo rechazó el envío por un rato. Suele resolverse solo.',
  },
]

const calendarioBase: EventoMacro[] = [
  { id: 'm-1', fecha: '2026-11-27T15:00:00.000Z', pais: 'EE. UU.', evento: 'Confianza del consumidor', impacto: 'bajo' },
  { id: 'm-2', fecha: '2026-11-30T10:00:00.000Z', pais: 'Zona euro', evento: 'IPC preliminar', impacto: 'medio' },
  { id: 'm-3', fecha: '2026-12-01T19:00:00.000Z', pais: 'EE. UU.', evento: 'FOMC · decisión de tasas', impacto: 'alto' },
  { id: 'm-4', fecha: '2026-12-02T13:15:00.000Z', pais: 'Zona euro', evento: 'BCE · decisión de tasas', impacto: 'alto' },
  { id: 'm-5', fecha: '2026-12-03T13:30:00.000Z', pais: 'EE. UU.', evento: 'Empleo de EE. UU.', impacto: 'alto' },
]

const parametrosBase: ParametrosVigentes = {
  version: 14,
  publicada_en: '2026-11-18T15:00:00.000Z',
  resumen: [
    'Riesgo de 1 % por operación y tope de 3 % abierto',
    'E1, E2 y E3 activas en 5 activos',
    'BTC solo en largo',
    'Sin entradas 24 h antes de eventos de alto impacto',
  ],
}

function etiquetaDia(fecha: Date, ahora: Date) {
  const dia = formatoFecha(fecha)
  if (dia === formatoFecha(ahora)) return 'hoy'
  if (dia === formatoFecha(new Date(ahora.getTime() - DIA_MS))) return 'ayer'
  return dia
}

export function evaluarAlerta(alerta: AlertaTradingView, ahora: Date): AlertaEvaluada {
  const latido = new Date(alerta.ultimo_latido)
  const vence = new Date(alerta.vence_el)
  const diasParaVencer = Math.ceil((vence.getTime() - ahora.getTime()) / DIA_MS)
  const latioHoy = formatoFecha(latido) === formatoFecha(ahora)

  let estado: EstadoAlerta = 'sana'
  if (vence.getTime() <= ahora.getTime()) estado = 'expirada'
  else if (!latioHoy) estado = 'sin_latido'
  else if (diasParaVencer < 7) estado = 'por_expirar'

  return {
    ...alerta,
    estado,
    latido_texto: `${etiquetaDia(latido, ahora)} ${formatoHora(latido)}`,
    vence_texto: formatoFecha(vence),
    dias_para_vencer: diasParaVencer,
  }
}

export function construirDatosSistema(ahora: Date, sano = false): DatosSistema {
  const alertas = alertasBase.map((a) =>
    sano ? { ...a, ultimo_latido: ahora.toISOString(), vence_el: '2027-02-10T15:00:00.000Z' } : a,
  )
  const trabajos = sano
    ? trabajosBase.map((t) => (t.estado === 'error' ? { ...t, estado: 'ok' as const, detalle: undefined } : t))
    : trabajosBase

  return {
    alertas: alertas.map((a) => evaluarAlerta(a, ahora)),
    trabajos,
    notificaciones: sano ? [] : notificacionesBase,
    calendario: calendarioBase,
    parametros: parametrosBase,
  }
}

const textoAlerta: Record<Exclude<EstadoAlerta, 'sana'>, (a: AlertaEvaluada) => string> = {
  sin_latido: (a) => `${a.activo}: la alerta de TradingView no envió latido hoy (el último fue ${a.latido_texto}).`,
  por_expirar: (a) =>
    `${a.activo}: la alerta vence el ${a.vence_texto}, en ${a.dias_para_vencer} ${a.dias_para_vencer === 1 ? 'día' : 'días'}. Renuévala en TradingView.`,
  expirada: (a) => `${a.activo}: la alerta expiró el ${a.vence_texto}. Créala de nuevo en TradingView.`,
}

export function listarRevisiones(
  datos: Pick<DatosSistema, 'alertas' | 'trabajos' | 'notificaciones'>,
): Revision[] {
  const revisiones: Revision[] = []
  for (const alerta of datos.alertas) {
    if (alerta.estado === 'sana') continue
    revisiones.push({ id: `alerta-${alerta.activo}`, texto: textoAlerta[alerta.estado](alerta), seccion: 'alertas' })
  }
  for (const trabajo of datos.trabajos) {
    if (trabajo.estado !== 'error') continue
    revisiones.push({
      id: `trabajo-${trabajo.nombre}`,
      texto: `El trabajo ${NOMBRE_TRABAJO[trabajo.nombre]} terminó con error${trabajo.inicio ? ` a las ${formatoHora(trabajo.inicio)}` : ''}.`,
      seccion: 'trabajos',
    })
  }
  if (datos.notificaciones.length > 0) {
    const n = datos.notificaciones.length
    revisiones.push({
      id: 'notificaciones',
      texto: `${n} ${n === 1 ? 'notificación fallida' : 'notificaciones fallidas'}: reinténtalas.`,
      seccion: 'notificaciones',
    })
  }
  return revisiones
}

/** Número de avisos que muestra el chip de la barra superior. */
export function contarAvisosSistema(ahora = new Date()) {
  return listarRevisiones(construirDatosSistema(ahora)).length
}
