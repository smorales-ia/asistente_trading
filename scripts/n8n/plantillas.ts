// RF-29 · plantillas de los mensajes del radar (Spec §8.3, literal; §4.2 Flujos A, B, D y E; RF-28).
// Puras: sin red, sin reloj ni azar. Entran los datos que arma `tomar_notificacion()` (S8) y salen
// `{ asunto, texto, html }`. RD-notificar las usa en su nodo Code (copia transpilada entre `<rd-plantillas>`).
// Reglas de formato (spec RF-29 S9): `.` de miles y `,` de decimales; fechas `<día> <mes>` en hora de Chile; un dato
// que es solo fecha (`AAAA-MM-DD`) se muestra tal cual (RNF-07); el HTML escapa `& < > " '` y une con `<br>`.
// Los textos que §8.3 no trae literales (S10) quedan para que Sergio los confirme (P1).
// Tanda 3 (Spec §4.6 RF-29 P1 y P2): el activo va corto («ORO»), el BE se titula «MOVER STOP» con el stop que propone el
// guardián (`evaluacion.stop_propuesto`, RF-24 P3), la financiación dice «estimada», el 🔴 nombra el aviso sin la palabra
// interna y la semana dice «caída».

export interface Mensaje {
  asunto: string
  texto: string
  html: string
}

type Datos = Record<string, unknown>

export interface Validacion {
  resultado?: string
  [clave: string]: unknown
}

export interface SenalPlantilla {
  lado: string
  entrada: number
  stop: number
  objetivo: number
  pasos: number
  riesgo_real_pct: number
  validaciones?: Validacion[] | null
  [clave: string]: unknown
}

export interface ActivoPlantilla {
  nombre: string
  paso?: number | null
  unidad?: string | null
}

export interface EntradaSenal {
  senal: SenalPlantilla
  activo: ActivoPlantilla
}

export interface EntradaCerrar {
  activo: { nombre: string }
  posicion: { lado: string; abierta_en: string }
  regla: string
  accion: string
  dias: number
  evaluacion?:
    | { r_flotante?: number | null; financiacion_r?: number | null; stop_propuesto?: number | null }
    | null
    | undefined
}

export interface EntradaSistema {
  payload: Datos
  datos?: Datos | null
}

export interface NotificacionTomada {
  id: string
  tipo: string
  prioridad?: string
  canal?: string
  intentos?: number
  payload: Datos | null
  datos: Datos | null
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const texto = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

/** Decimales con que está escrito un número (4088.5 → 1, 4021 → 0, 1.105 → 3). */
function decimalesDe(n: number): number {
  const s = String(n)
  if (s.includes('e-')) return Number(s.split('e-')[1] ?? 0)
  const punto = s.indexOf('.')
  return punto === -1 ? 0 : s.length - punto - 1
}

/** Número con `.` de miles y `,` de decimales (Chile), con `decimales` fijos. */
export function numero(n: number, decimales: number): string {
  const [entero = '0', fraccion] = Math.abs(n).toFixed(decimales).split('.')
  const agrupado = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const cuerpo = fraccion === undefined ? agrupado : `${agrupado},${fraccion}`
  const cero = Number(Math.abs(n).toFixed(decimales)) === 0
  return n < 0 && !cero ? `-${cuerpo}` : cuerpo
}

function conSigno(n: number, decimales: number): string {
  const s = numero(n, decimales)
  return s.startsWith('-') ? s : `+${s}`
}

function partesChile(iso: string): { anio: number; mes: number; dia: number } | null {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return null
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(fecha)
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value)
  return { anio: valor('year'), mes: valor('month'), dia: valor('day') }
}

/** `<día> <mes>`: un instante en hora de Chile; una fecha sola (`AAAA-MM-DD`) tal cual, sin zona (RNF-07). */
export function diaMes(valor: string): string {
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
  if (soloFecha) return `${Number(soloFecha[3])} ${MESES[Number(soloFecha[2]) - 1] ?? ''}`.trim()
  const p = partesChile(valor)
  return p === null ? valor : `${p.dia} ${MESES[p.mes - 1] ?? ''}`
}

/** Semana ISO 8601 (dos dígitos) de una fecha `AAAA-MM-DD`. */
function semanaIso(fecha: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha)
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  const diaSemana = d.getUTCDay() === 0 ? 7 : d.getUTCDay()
  d.setUTCDate(d.getUTCDate() + 4 - diaSemana)
  const inicio = Date.UTC(d.getUTCFullYear(), 0, 1)
  const n = Math.ceil(((d.getTime() - inicio) / 86_400_000 + 1) / 7)
  return String(n).padStart(2, '0')
}

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escapar = (s: string): string => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c)

function mensaje(lineas: string[]): Mensaje {
  return { asunto: lineas[0] ?? '', texto: lineas.join('\n'), html: lineas.map(escapar).join('<br>') }
}

/** Activo corto (Spec §4.6 RF-29 P1): el nombre antes del primer « (», sin espacios en los bordes, en mayúsculas. */
export function activoCorto(nombre: string): string {
  const i = nombre.indexOf(' (')
  return (i === -1 ? nombre : nombre.slice(0, i)).trim().toUpperCase()
}

/** Precio con la regla de los precios del 🟢 (spec RF-29 S6): al menos 1 y a lo sumo 5 decimales. Redondea a 5 antes de
 * contar los decimales, para que el ruido de coma flotante (100.62000000000002) no los sume. */
const precio = (n: number): string => numero(n, Math.min(5, Math.max(1, decimalesDe(Number(n.toFixed(5))))))

// ─────────────────────────────── 🟢 señal ───────────────────────────────
export function plantillaSenal({ senal, activo }: EntradaSenal): Mensaje {
  const d = Math.min(5, Math.max(1, ...[senal.entrada, senal.stop, senal.objetivo].map(decimalesDe)))
  const orden = senal.lado === 'corto' ? 'sell-stop' : 'buy-stop'
  const paso = esNumero(activo.paso) ? activo.paso : null
  const unidades = paso === null ? null : numero(senal.pasos * paso, decimalesDe(paso))
  const unidad = texto(activo.unidad)
  const tamano = unidades === null ? '' : ` (${unidad === null ? unidades : `${unidades} ${unidad}`})`
  const validaciones = Array.isArray(senal.validaciones) ? senal.validaciones : []
  const buenas = validaciones.filter((v) => v?.resultado === 'ok' || v?.resultado === 'no_aplica').length
  const marca = buenas === validaciones.length ? ' ✓' : ''
  return mensaje([
    `🟢 SEÑAL · ${activoCorto(activo.nombre)} · ${senal.lado}`,
    `Entrada ${numero(senal.entrada, d)} (${orden}) · Stop ${numero(senal.stop, d)} · Objetivo ${numero(senal.objetivo, d)}`,
    `Tamaño ${numero(senal.pasos, decimalesDe(senal.pasos))} pasos${tamano} · riesgo ${numero(senal.riesgo_real_pct, 2)} % · Vence: próximo cierre`,
    `Validaciones: ${buenas} de ${validaciones.length}${marca}`,
  ])
}

// ─────────────────────────────── 🟠 cerrar ───────────────────────────────
const REGLAS: Readonly<Record<string, string>> = {
  t15: '15 días sin tocar +1R',
  t25: 'día 25',
  ema50: 'cierre diario contra EMA50',
  be: 'BE según la variante aprobada',
  gap: 'stop con gap',
}
const ACCIONES: Readonly<Record<string, string>> = {
  cerrar: 'cerrar a mercado en tu ventana',
  mover_stop_be: 'mover el stop a BE en tu ventana',
}

export function plantillaCerrar({ activo, posicion, regla, accion, dias, evaluacion }: EntradaCerrar): Mensaje {
  const tramos: string[] = []
  const flotante = evaluacion?.r_flotante
  if (esNumero(flotante)) tramos.push(`Flotante ${conSigno(flotante, 1)}R`)
  const financiacion = evaluacion?.financiacion_r
  if (esNumero(financiacion)) tramos.push(`financiación estimada ${numero(financiacion, 2)}R`)
  const stop = evaluacion?.stop_propuesto
  const moverBe = accion === 'mover_stop_be'
  // El trailing llega con regla = 'be' (spec RF-24 S3); se distingue por la acción (Spec §4.6 RF-24 P4).
  const trailing = accion === 'mover_stop_trail'
  const accionTexto = trailing
    ? esNumero(stop)
      ? `mover el stop a ${precio(stop)} en tu ventana`
      : 'mover el stop en tu ventana'
    : moverBe && esNumero(stop)
      ? `mover el stop a BE (${precio(stop)}) en tu ventana`
      : (ACCIONES[accion] ?? `${accion} en tu ventana`)
  tramos.push(`Acción: ${accionTexto}`)
  const reglaTexto = trailing ? 'trailing según la variante aprobada' : (REGLAS[regla] ?? regla)
  return mensaje([
    `🟠 ${moverBe || trailing ? 'MOVER STOP' : 'CERRAR'} · ${activoCorto(activo.nombre)} · día ${dias}`,
    `Posición ${posicion.lado} del ${diaMes(posicion.abierta_en)} · Regla: ${reglaTexto}`,
    tramos.join(' · '),
  ])
}

// ─────────────────────────────── 🔴 sistema ───────────────────────────────
const REVISA = 'Revisa el dashboard del radar'
/** Nombre del aviso que no salió, según `tipo_original` (Spec §4.6 RF-29 P1; spec RF-29 S4). */
const AVISOS: Readonly<Record<string, string>> = {
  senal: 'El aviso de señal',
  cerrar: 'El aviso de cierre',
  semana: 'El aviso semanal',
  informe: 'El aviso del informe mensual',
}

export function plantillaSistema({ payload, datos }: EntradaSistema): Mensaje {
  // `motivo` lo encola la base (RF-29) y `problema` + `sujeto`, RD-watchdog (RF-31 C7).
  const motivo = texto(payload['motivo']) ?? texto(payload['problema']) ?? 'otro'
  const sujeto = texto(payload['symbol']) ?? texto(payload['sujeto'])
  const de = sujeto === null ? '' : ` ${sujeto}`
  let lineas: string[]
  if (motivo === 'sin_latido') {
    lineas = [
      `🔴 SISTEMA · sin latido${de}`,
      'La alerta de TradingView no llegó al cierre · Posibles causas: alerta expirada o pausada',
    ]
  } else if (motivo === 'notificacion_fallida') {
    const original = texto(payload['tipo_original'])
    const tipo = original ?? sujeto
    const aviso = (original === null ? undefined : AVISOS[original]) ?? `El aviso${tipo === null ? '' : ` ${tipo}`}`
    lineas = ['🔴 SISTEMA · aviso no enviado', `${aviso} no salió después de 3 intentos · ${REVISA}`]
  } else if (motivo === 'job_sin_ok') {
    lineas = [`🔴 SISTEMA · sin ok${de}`, `El trabajo${de} no terminó bien hoy · ${REVISA}`]
  } else if (motivo === 'alerta_por_expirar') {
    lineas = [
      `🔴 SISTEMA · alerta por expirar${de}`,
      `La alerta${de} de TradingView vence en menos de 7 días · Renuévala en TradingView`,
    ]
  } else {
    lineas = [
      `🔴 SISTEMA · ${texto(payload['asunto']) ?? `aviso del sistema${de}`}`,
      texto(payload['detalle']) ?? REVISA,
    ]
  }
  const abiertas = datos?.['posiciones_abiertas']
  if (esNumero(abiertas)) lineas.push(`Posiciones abiertas: ${abiertas} (stop en el broker ✓)`)
  return mensaje(lineas)
}

// ─────────────────────────────── semana ───────────────────────────────
export function plantillaSemana(payload: Datos): Mensaje {
  // RD-semana encola `semana` = 'NN' y `lunes`; la forma de RF-29 C16 trae `semana` = fecha del lunes.
  const lunes = texto(payload['lunes'])
  const semana = texto(payload['semana'])
  const nn = (lunes === null ? null : semanaIso(lunes)) ?? (semana === null ? null : semanaIso(semana) ?? semana) ?? '—'
  const escalon = payload['escalon_riesgo_pct']
  const drawdown = payload['drawdown_pct']
  const eventos = Array.isArray(payload['eventos']) ? (payload['eventos'] as Datos[]) : []
  const alertas = Array.isArray(payload['alertas_por_expirar']) ? (payload['alertas_por_expirar'] as unknown[]) : []
  const abiertas = payload['posiciones_abiertas']
  const lineas = [
    `RADAR · Semana ${nn}`,
    `Escalón de riesgo ${esNumero(escalon) ? `${numero(escalon, 2)} %` : 'sin dato'} · caída ${
      esNumero(drawdown) ? `${numero(drawdown, 1)} %` : 'sin dato'
    }`,
    `Eventos de los próximos 8 días: ${eventos.length}`,
  ]
  for (const e of eventos) {
    const fecha = texto(e['fecha_utc'])
    lineas.push([fecha === null ? null : diaMes(fecha), texto(e['pais']), texto(e['evento'])].filter((x) => x !== null).join(' · '))
  }
  lineas.push(`Posiciones abiertas: ${esNumero(abiertas) ? abiertas : 0}`)
  lineas.push(`Alertas de TradingView por expirar: ${alertas.length}`)
  for (const a of alertas) {
    if (typeof a === 'string') {
      lineas.push(a)
      continue
    }
    const alerta = (a ?? {}) as Datos
    const vence = texto(alerta['vence_el'])
    const nombre = texto(alerta['alert_name']) ?? 'alerta'
    lineas.push(vence === null ? nombre : `${nombre} · vence el ${diaMes(vence)}`)
  }
  return mensaje(lineas)
}

// ─────────────────────────────── informe mensual ───────────────────────────────
// Tarea 152 · RF-28: tres líneas por fila de `metricas_mensuales` y la línea de marco honesto (Spec §4.6 RF-28, 29-dic).
// La caída sin medir (`sin_datos`, `insuficiente`) nunca se escribe como «0,0 %» (RN-46); las cifras contrafactuales son
// cotas inferiores («al menos N») y los empates van aparte (§4.6 RF-28 P4). Nada se recalcula: todo viene de la base.
const SIN_NARRATIVA = 'Sin narrativa este mes.'
const MARCO_HONESTO = 'RN-46 es un piso de seguridad, no un monitor; una cifra mensual mala no es un veredicto.'
const SIN_PROPUESTA = 'Sin propuesta de pausa'

const entero = (v: unknown): number => (esNumero(v) ? v : 0)
const operaciones = (n: number): string => `${n} ${n === 1 ? 'operación' : 'operaciones'}`

function caidaInforme(fila: Datos): string {
  const estado = fila['estado_caida']
  if (estado === 'sin_datos') return 'caída sin datos'
  if (estado === 'insuficiente') return 'caída insuficiente'
  const caida = fila['drawdown_max_pct']
  return esNumero(caida) ? `caída ${numero(caida, 1)} %` : 'caída sin dato'
}

function pausaInforme(fila: Datos): string {
  const motivo = texto(fila['motivo_pausa'])
  if (fila['propuesta_pausa'] === true && motivo !== null) return `Pausa propuesta: ${motivo}`
  const estado = fila['estado_caida']
  if (estado === 'sin_datos') return `${SIN_PROPUESTA}: caída sin datos`
  if (estado === 'insuficiente') {
    const total = entero(fila['operaciones_cerradas_total'])
    return `${SIN_PROPUESTA}: caída insuficiente (${total} ${total === 1 ? 'operación cerrada' : 'operaciones cerradas'})`
  }
  if (!esNumero(fila['drawdown_diseno_pct'])) return `${SIN_PROPUESTA}: falta la corrida de diseño de referencia`
  return SIN_PROPUESTA
}

function lineasFilaInforme(fila: Datos): string[] {
  const pf = fila['profit_factor']
  const expectativa = fila['expectativa_r']
  const acierto = fila['acierto_pct']
  const nombre = [fila['estrategia_id'], fila['activo_id'], fila['timeframe']].map((v) => texto(v) ?? '—').join(' · ')
  return [
    [
      nombre,
      operaciones(entero(fila['operaciones'])),
      `PF ${esNumero(pf) ? numero(pf, 2) : '—'}`,
      caidaInforme(fila),
      `expectativa ${esNumero(expectativa) ? `${numero(expectativa, 2)}R` : '—'}`,
      `acierto ${esNumero(acierto) ? `${numero(acierto, 1)} %` : '—'}`,
    ].join(' · '),
    [
      `Ignoradas que ganaron: al menos ${entero(fila['ignoradas_ganadoras'])}`,
      `Salidas por regla dura que habrían llegado al objetivo: al menos ${entero(fila['salidas_regla_dura_al_objetivo'])}`,
      `Empates sin resolver: ${entero(fila['empates_sin_resolver'])}`,
    ].join(' · '),
    pausaInforme(fila),
  ]
}

export function plantillaInforme(payload: Datos): Mensaje {
  const mes = /^(\d{4})-(\d{2})$/.exec(texto(payload['mes']) ?? '')
  const titulo = mes ? `${MESES_LARGOS[Number(mes[2]) - 1] ?? ''} ${mes[1]}` : String(payload['mes'] ?? '')
  const narrativa = texto(payload['narrativa'])
  const metricas = Array.isArray(payload['metricas']) ? (payload['metricas'] as unknown[]) : []
  const filas = metricas.flatMap((f) => (f !== null && typeof f === 'object' ? lineasFilaInforme(f as Datos) : []))
  return mensaje([
    `RADAR · Informe mensual · ${titulo}`,
    ...(narrativa === null ? [SIN_NARRATIVA] : narrativa.split('\n')),
    ...filas,
    MARCO_HONESTO,
  ])
}

// ─────────────────────────────── renderizar ───────────────────────────────
/** Elige la plantilla según `tipo` con la salida de `tomar_notificacion()` (spec RF-29 S8). */
export function renderizar(n: NotificacionTomada): Mensaje {
  const payload = n.payload ?? {}
  const datos = n.datos ?? {}
  switch (n.tipo) {
    case 'senal': {
      const activo = datos['activo'] as ActivoPlantilla
      return plantillaSenal({
        senal: datos['senal'] as SenalPlantilla,
        activo: { nombre: activo.nombre, paso: activo.paso ?? null, unidad: activo.unidad ?? null },
      })
    }
    case 'cerrar':
      return plantillaCerrar({
        activo: datos['activo'] as EntradaCerrar['activo'],
        posicion: datos['posicion'] as EntradaCerrar['posicion'],
        regla: String(payload['regla'] ?? ''),
        accion: String(payload['accion'] ?? ''),
        dias: Number(payload['dias']),
        evaluacion: (datos['evaluacion'] ?? null) as EntradaCerrar['evaluacion'],
      })
    case 'sistema':
      return plantillaSistema({ payload, datos })
    case 'semana':
      return plantillaSemana(payload)
    case 'informe':
      return plantillaInforme(payload)
    default:
      throw new Error(`tipo de notificación desconocido: ${n.tipo}`)
  }
}
