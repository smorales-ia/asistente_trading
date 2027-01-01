// RF-23 · lógica de la Edge Function `detectar` (Spec §4.3 RF-23 · §4.2 Flujo B). La lanza el trigger de RF-22 con
// `{ evento_id }`: lee el evento y el estado del radar, llama a `detectarSenal` de radar-core (el mismo código del
// backtest, Spec §1.5 regla 2) y escribe el resultado. Nunca decide nada por su cuenta y nunca hace UPDATE sobre
// `senales` ni `posiciones` (los estados los cambian las RPC de RF-25 y RF-26).
//   · todo aviso procesado (ninguna, largo o corto) → latido en `alertas_tv` (Spec §6.3 · Tanda 3 RF-23 P9).
//   · señal → una fila en `senales` (`nueva` o `rechazada`, con su motivo: §1.5 regla 7) y, solo si es `nueva`, dos
//     `notificaciones` pendientes, email y Pushover (S7); n8n las manda después (RF-29).
//   · `eventos_webhook.procesado_en` y `jobs_runs` al empezar y al terminar (RNF-06).
// El cliente de la base llega inyectado (`db`): en Deno lo arma index.ts con PostgREST; en las pruebas es un mock.
// Ni el payload ni el secreto `k` salen a `input_snapshot`, `jobs_runs` ni a un log (RNF-04).
import { detectarSenal } from '../../../packages/radar-core/src/mod.ts'
import type {
  AvisoRadar,
  Cierre,
  Clase,
  Costo,
  DireccionUsd,
  EventoMacroRadar,
  Instrumento,
  ParamsEstrategias,
  PosicionRadar,
  SenalPendienteRadar,
  Timeframe,
} from '../../../packages/radar-core/src/mod.ts'

export type Fila = Record<string, unknown>

/** Lo que `procesarEvento` necesita de la base. Filtros: `{ columna: valor }` (igual) o `{ columna: [valores] }` (alguno). */
export interface Db {
  select(tabla: string, filtros?: Fila): Promise<Fila[]>
  insert(tabla: string, fila: Fila): Promise<Fila>
  update(tabla: string, filtros: Fila, cambios: Fila): Promise<void>
  /** Actualiza la fila que calza en `claves` o, si no hay, la inserta. */
  upsert(tabla: string, fila: Fila, claves: string[]): Promise<void>
}

export interface ResultadoProceso {
  status: number
}

type Estado = 'ok' | 'error' | 'omitido'

/** Error con un motivo que se puede guardar en `jobs_runs` (nunca el payload ni el texto de un servicio). */
class Fallo extends Error {
  constructor(readonly motivo: string, readonly estado: Estado = 'error', readonly extra: Fila = {}) {
    super(motivo)
  }
}

/** Intentos de cada insert de `notificaciones` antes de dar el aviso por no encolado. */
const INTENTOS_AVISO = 3

/**
 * La clase (RN-12 · RN-14) y el tope de stop (RN-07) de cada activo salen de las columnas espejo `activos.clase` y
 * `activos.stop_tope_pct`, que `pnpm backtest subir` copia de instruments.yaml (Tanda 3 · RF-23 P8). La unidad del costo
 * sigue por clase (RN-15): `detectarSenal` no usa el costo.
 */
const CLASES: readonly Clase[] = ['indice', 'oro', 'plata', 'forex', 'cripto']
const UNIDAD_COSTO: Readonly<Record<Clase, Costo['unidad']>> = { indice: 'pt', oro: 'usd', plata: 'usd', forex: 'pips', cripto: 'pct' }

const ESTADOS_ABIERTOS = ['abierta', 'breakeven', 'reducida']
const ESTADOS_PENDIENTES = ['nueva', 'notificada']
const ALERTA = /^([a-z0-9]+)_([a-z0-9]+)_(1d|4h)$/

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : Number.NaN)
const finito = (v: unknown): boolean => Number.isFinite(num(v))
const objeto = (v: unknown): Fila => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Fila) : {})
const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const esObjeto = (v: unknown): boolean => v !== null && typeof v === 'object' && !Array.isArray(v)
const esNumero = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v)

/** Hora del aviso: texto ISO-8601 o milisegundos UTC (como la guarda `ingest`); `null` si no se entiende. */
function horaIso(t: unknown): string | null {
  const ms = typeof t === 'number' ? t : typeof t === 'string' ? Date.parse(t) : Number.NaN
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}

/** El aviso del Pine sin el secreto `k` (lo único del payload que se guarda, en `input_snapshot`). */
function sinSecreto(payload: Fila): Fila {
  const out: Fila = {}
  for (const [c, v] of Object.entries(payload)) if (c !== 'k') out[c] = v
  return out
}

/** Lee el aviso: `s` ∈ {largo, corto, ninguna}, `t` hora válida y, en una señal, `hi`, `lo` y `atr14` números. */
function leerAviso(payload: Fila): AvisoRadar {
  const s = payload['s']
  const t = horaIso(payload['t'])
  if ((s !== 'largo' && s !== 'corto' && s !== 'ninguna') || t === null) throw new Fallo('payload_invalido')
  if (s !== 'ninguna' && !(finito(payload['hi']) && finito(payload['lo']) && finito(payload['atr14']))) throw new Fallo('payload_invalido')
  const aviso: AvisoRadar = { s, t, hi: num(payload['hi']), lo: num(payload['lo']), atr14: num(payload['atr14']) }
  if (finito(payload['c'])) aviso.c = num(payload['c'])
  return aviso
}

/** `activos.clase` si es una de las clases de radar-core; si no, falla en cerrado (`activo_sin_clase`). */
function claseDe(fila: Fila): Clase {
  const clase = fila['clase']
  if (typeof clase !== 'string' || !(CLASES as readonly string[]).includes(clase)) throw new Fallo('activo_sin_clase')
  return clase as Clase
}

/**
 * Tope de stop del activo de la señal (`activos.stop_tope_pct`, RN-07). En cripto, nulo = sin tope (como
 * instruments.yaml); en las demás clases, nulo o no numérico es dato faltante y falla en cerrado: sin tope pasarían
 * señales que el backtest no habría tomado (Spec §1.5 regla 2).
 */
function topeStopDe(fila: Fila, clase: Clase): number | null {
  const tope = fila['stop_tope_pct']
  if (clase === 'cripto' && (tope === null || tope === undefined)) return null
  if (!finito(tope)) throw new Fallo('activo_incompleto')
  return num(tope)
}

/**
 * `Instrumento` de radar-core desde la fila de `activos` y `parametros.portafolio` (como `armarInstrumento` del backtest).
 * Falla en cerrado: sin `valor_por_paso` (> 0) o sin `margen_pct` el tamaño, el margen y el riesgo abierto no se pueden
 * calcular y una comparación con NaN dejaría pasar la señal.
 */
function instrumentoDe(fila: Fila, portafolio: Fila): Instrumento {
  const id = String(fila['id'])
  const clase = claseDe(fila)
  if (!finito(fila['valor_por_paso']) || num(fila['valor_por_paso']) <= 0 || !finito(fila['margen_pct'])) {
    throw new Fallo('activo_incompleto')
  }
  const clusters = objeto(portafolio['clusters'])
  const antiUsd = lista(portafolio['anti_usd_largos']).includes(id)
  const enClusters = Object.keys(clusters).filter((nombre) => lista(clusters[nombre]).includes(id))
  const permiteCorto = fila['permite_corto'] === true
  return {
    id,
    clase,
    permiteCorto,
    valorPorPaso: num(fila['valor_por_paso']),
    costo: { valor: finito(fila['spread_costo']) ? num(fila['spread_costo']) : 0, unidad: UNIDAD_COSTO[clase] },
    tasaLargo: finito(fila['tasa_largo']) ? num(fila['tasa_largo']) : 0,
    tasaCorto: finito(fila['tasa_corto']) ? num(fila['tasa_corto']) : 0,
    margenPct: num(fila['margen_pct']),
    clusters: { largo: [...enClusters, ...(antiUsd ? ['anti_usd'] : [])], corto: permiteCorto ? enClusters : [] },
    usd: { largo: (antiUsd ? 'contra' : null) as DireccionUsd, corto: (antiUsd ? 'favor' : null) as DireccionUsd },
  }
}

/** Procesa un evento de `eventos_webhook`. 200 si terminó (ok u omitido); 500 si el aviso es inválido o falló la base. */
export async function procesarEvento(eventoId: string, db: Db): Promise<ResultadoProceso> {
  let jobId: unknown
  try {
    const job = await db.insert('jobs_runs', { job: 'detectar', inicio: new Date().toISOString(), detalle: { evento_id: eventoId } })
    jobId = job['id']
  } catch {
    return { status: 500 }
  }

  const cerrar = async (estado: Estado, detalle: Fila): Promise<void> => {
    await db.update('jobs_runs', { id: jobId }, { fin: new Date().toISOString(), estado, detalle: { evento_id: eventoId, ...detalle } })
  }
  const marcarProcesado = () => db.update('eventos_webhook', { id: eventoId }, { procesado_en: new Date().toISOString() })

  try {
    const [evento] = await db.select('eventos_webhook', { id: eventoId })
    if (evento === undefined) throw new Fallo('evento_inexistente')

    // Idempotencia (RNF-03): un evento que ya tiene su señal no crea otra ni vuelve a encolar avisos.
    const previas = await db.select('senales', { evento_id: eventoId })
    if (previas.length > 0) throw new Fallo('ya_procesado', 'omitido')

    const payload = objeto(evento['payload'])
    const aviso = leerAviso(payload)

    // El activo sale de `activos.instrumento_vivo` = `sym` (spec RF-23 S2).
    const activos = await db.select('activos')
    const sym = payload['sym']
    const filaActivo = activos.find((a) => typeof sym === 'string' && a['instrumento_vivo'] === sym)
    if (filaActivo === undefined) throw new Fallo('activo_desconocido')
    const activoId = String(filaActivo['id'])

    // La combinación sale del activo (INT-1 S2): el JSON del Pine no trae estrategia ni timeframe e `ingest` guarda
    // `alert_name = s`, pero hay «una alerta de estrategia por activo aprobado» (Spec §7.2) y `combinaciones` es la única
    // tabla que dice qué vigilar (Spec §3.5 · §6.2). De ella salen la estrategia, el timeframe y el `alert_name` del latido.
    const activas = await db.select('combinaciones', { activo_id: activoId, decision: 'activa' })
    if (activas.length === 0) {
      await marcarProcesado()
      throw new Fallo('combinacion_inactiva', 'omitido')
    }
    // Dos combinaciones activas del mismo activo: no se adivina cuál toma la alerta (pregunta abierta P1 b de INT-1).
    if (activas.length > 1) throw new Fallo('combinacion_ambigua')
    const combo = activas[0] as Fila
    const alertName = `${String(combo['estrategia_id'])}_${activoId}_${String(combo['timeframe'])}`.toLowerCase()
    const alerta = ALERTA.exec(alertName)
    if (alerta === null) throw new Fallo('combinacion_invalida')
    const estrategiaId = (alerta[1] as string).toUpperCase()
    const timeframe = alerta[3] as Timeframe

    // Latido con todo aviso procesado: ninguna, largo o corto (Spec §6.3 `alertas_tv` · Tanda 3 RF-23 P9 · RF-35 P2).
    // Va aquí, una sola vez: sin payload válido o sin una única combinación activa no hay `alert_name` (spec RF-23 S4).
    await db.upsert('alertas_tv', { activo_id: activoId, alert_name: alertName, ultimo_latido: aviso.t, estado: 'sana' }, [
      'activo_id',
      'alert_name',
    ])

    if (aviso.s === 'ninguna') {
      await marcarProcesado()
      await cerrar('ok', { resultado: 'ninguna' })
      return { status: 200 }
    }

    if (estrategiaId !== 'E5') throw new Fallo('estrategia_sin_detector', 'omitido')

    const [vigente] = await db.select('parametros', { vigente: true })
    if (vigente === undefined) throw new Fallo('sin_parametros')
    const contenido = objeto(vigente['contenido'])
    const portafolio = objeto(contenido['portafolio'])
    const capitalBase = num(objeto(contenido['capital'])['base_usd'])
    const horasPreviasVeto = num(objeto(contenido['veto_macro'])['horas_previas'])
    const riesgoMaxFinDeSemanaPct = num(objeto(contenido['fin_de_semana'])['riesgo_max_pct'])
    if (![capitalBase, horasPreviasVeto, riesgoMaxFinDeSemanaPct].every(Number.isFinite)) throw new Fallo('parametros_incompletos')
    // Sin clústeres ni lista anti-USD, RN-04 (1 por clúster y riesgo en USD) se apagaría sin aviso: falla en cerrado.
    if (!esObjeto(portafolio['clusters']) || !Array.isArray(portafolio['anti_usd_largos'])) throw new Fallo('parametros_incompletos')

    // Parámetros de E5: la base vigente de `parametros` (forma de params.yaml) y encima lo de la combinación.
    // `combinaciones.params` es la copia de `estrategias.params_base`, que `pnpm backtest subir` llena solo con el bloque
    // de la estrategia (para E5, `{ ventana_velas }`): sin la base no hay `entrada`, `stop` ni `objetivo`.
    const paramsE5: Fila = {
      entrada: contenido['entrada'],
      stop: contenido['stop'],
      objetivo: contenido['objetivo'],
      ...objeto(combo['params']),
    }
    if (
      !esNumero(objeto(paramsE5['entrada'])['offset_atr']) ||
      !esNumero(objeto(paramsE5['stop'])['atr_mult']) ||
      !esNumero(objeto(paramsE5['objetivo'])['r'])
    ) {
      throw new Fallo('parametros_incompletos')
    }

    const porId = new Map(activos.map((a) => [String(a['id']), a]))
    const instrumentoPorId = (id: unknown): Instrumento => {
      const fila = porId.get(String(id))
      if (fila === undefined) throw new Fallo('activo_desconocido')
      return instrumentoDe(fila, portafolio)
    }
    const instrumento = instrumentoDe(filaActivo, portafolio)
    const stopTopePct = topeStopDe(filaActivo, instrumento.clase)

    // Escalera y portafolio desde las posiciones (spec RF-23 S4 · S6).
    const posiciones = await db.select('posiciones')
    const cierres: Cierre[] = []
    const llenados: string[] = []
    const abiertas: PosicionRadar[] = []
    for (const p of posiciones) {
      const abiertaEn = horaIso(p['abierta_en'])
      // Una orden `no_llenada` nunca se activó (Spec §6.3 `posiciones`): no cuenta para los topes de entradas.
      if (abiertaEn !== null && p['motivo_cierre'] !== 'no_llenada') llenados.push(abiertaEn)
      const cerradaEn = horaIso(p['cerrada_en'])
      if (cerradaEn !== null && finito(p['resultado_usd'])) {
        cierres.push({ tiempoCierreUtc: cerradaEn, resultadoUsd: num(p['resultado_usd']), rNeto: finito(p['r_real']) ? num(p['r_real']) : 0 })
      }
      if (ESTADOS_ABIERTOS.includes(String(p['estado'])) && abiertaEn !== null) {
        abiertas.push({
          instrumento: instrumentoPorId(p['activo_id']),
          direccion: p['lado'] === 'corto' ? 'corto' : 'largo',
          entradaReal: num(p['entrada_real']),
          stopActual: num(p['stop_actual']),
          pasos: num(p['pasos']),
          abiertaEn,
        })
      }
    }

    const pendientes: SenalPendienteRadar[] = []
    const ahoraAviso = Date.parse(aviso.t)
    for (const s of await db.select('senales', { estado: ESTADOS_PENDIENTES })) {
      const vence = horaIso(s['vence_en'])
      if (vence !== null && Date.parse(vence) <= ahoraAviso) continue
      if (!finito(s['pasos']) || !finito(s['entrada']) || !finito(s['stop'])) continue
      pendientes.push({
        instrumento: instrumentoPorId(s['activo_id']),
        direccion: s['lado'] === 'corto' ? 'corto' : 'largo',
        entrada: num(s['entrada']),
        stop: num(s['stop']),
        pasos: num(s['pasos']),
      })
    }

    // Veto macro (spec RF-23 S10): eventos de impacto alto, con su fecha UTC AAAA-MM-DD.
    const eventosMacro: EventoMacroRadar[] = []
    for (const m of await db.select('eventos_macro', { impacto: 'alto' })) {
      const fecha = horaIso(m['fecha_utc'])
      if (fecha !== null) eventosMacro.push({ fechaUtc: fecha.slice(0, 10), impacto: String(m['impacto']), evento: String(m['evento'] ?? '') })
    }

    const r = detectarSenal({
      aviso,
      timeframe,
      instrumento,
      instrumentoEstrategia: { id: activoId, stopTopePct },
      params: paramsE5 as unknown as Pick<ParamsEstrategias, 'entrada' | 'stop' | 'objetivo'>,
      capitalBase,
      cierres,
      llenados,
      posiciones: abiertas,
      senalesPendientes: pendientes,
      vetoMacro: combo['veto_macro'] === true,
      eventosMacro,
      horasPreviasVeto,
      riesgoMaxFinDeSemanaPct,
    })
    if (r.tipo === 'ninguna') throw new Fallo('payload_invalido')
    if (r.tipo === 'sin_senal_core') {
      await marcarProcesado()
      await cerrar('ok', { resultado: 'sin_senal_core' })
      return { status: 200 }
    }

    const senal = await db.insert('senales', {
      evento_id: eventoId,
      combinacion_id: combo['id'],
      activo_id: activoId,
      estrategia_id: estrategiaId,
      lado: r.lado,
      estado: r.estado,
      entrada: r.entrada,
      stop: r.stop,
      objetivo: r.objetivo,
      pasos: r.pasos,
      riesgo_real_pct: r.riesgo_real_pct,
      margen_pct: r.margen_pct,
      input_snapshot: {
        aviso: sinSecreto(payload),
        // `decidir_senal` lee `input_snapshot ->> 'atr14'` en el primer nivel para `posiciones.atr_entrada` (RF-25 S2).
        atr14: aviso.atr14,
        alert_name: alertName,
        timeframe,
        capital_usd: r.capital_usd,
        riesgo_escalon_pct: r.riesgo_escalon_pct,
        posiciones_abiertas: abiertas.length,
        senales_pendientes: pendientes.length,
        veto_macro: combo['veto_macro'] === true,
      },
      validaciones: r.validaciones,
      motivo_rechazo: r.motivo_rechazo,
      parametros_version: vigente['version'],
      params_hash: combo['params_hash'],
      vence_en: r.vence_en,
    })

    if (r.estado === 'nueva') {
      // La señal ya quedó guardada y un reintento saldría por `ya_procesado`: cada aviso se intenta hasta 3 veces y el
      // segundo canal se prueba aunque falle el primero. Si alguno no entra, el job lo dice con la señal (sin tocarla).
      const sinEncolar: string[] = []
      for (const canal of ['email', 'pushover']) {
        let encolado = false
        for (let intento = 1; intento <= INTENTOS_AVISO && !encolado; intento++) {
          try {
            await db.insert('notificaciones', { tipo: 'senal', prioridad: 'normal', canal, estado: 'pendiente', payload: { senal_id: senal['id'] } })
            encolado = true
          } catch {
            // Sin el texto del error (podría traer el cuerpo de un servicio): se reintenta.
          }
        }
        if (!encolado) sinEncolar.push(canal)
      }
      if (sinEncolar.length > 0) {
        try {
          await marcarProcesado()
        } catch {
          // Lo que importa registrar es el aviso que falta; el job lo dice abajo.
        }
        throw new Fallo('aviso_no_encolado', 'error', { senal_id: senal['id'], canales: sinEncolar })
      }
    }
    await marcarProcesado()
    await cerrar('ok', { resultado: r.estado, senal_id: senal['id'] })
    return { status: 200 }
  } catch (e) {
    // Falla de la base o error inesperado: sin el texto del error (podría traer el cuerpo de un servicio).
    const fallo = e instanceof Fallo ? e : new Fallo('error_interno')
    try {
      await cerrar(fallo.estado, { ...fallo.extra, motivo: fallo.motivo })
    } catch {
      return { status: 500 }
    }
    return { status: fallo.estado === 'error' ? 500 : 200 }
  }
}
