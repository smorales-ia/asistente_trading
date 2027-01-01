// Bucle de simulación (RF-05 · RF-06 · RF-07): señal → orden → llenado → `gestionarPosicion` → salida, sobre un
// calendario único de todos los activos ordenado por hora UTC. A la misma hora: primero las salidas, luego los
// llenados y al final las señales nuevas, cada grupo por `id` de activo ascendente (S15). Determinista (RNF-02).
//
// Sin mirar el futuro (Spec §5.8): la función de señal recibe solo las velas cerradas hasta la que se decide, y la
// gestión de cada posición es causal (RF-06 C14): su salida en la vela k depende solo de las velas hasta k. Por eso se
// calcula una vez, al llenarse, y la simulación la aplica recién al llegar a esa vela.
import { costoOperacionUsd, costoPorLadoPrecio } from './costos.ts'
import { llenarOrdenStop, resolverSalida, type Tramo } from './fills.ts'
import { financiacionUsd } from './financiacion.ts'
import { gestionarPosicion, type MotivoGestion, type SalidaGestion, type VarianteGestion } from './gestion.ts'
import { evaluarPortafolio, permiteDireccion, type PosicionPortafolio } from './portafolio.ts'
import { crearEscalera } from './escalera.ts'
import { calcularTamano } from './tamano.ts'
import type {
  Abierta,
  ActivoSimulado,
  ConfigSimulacion,
  ExitReason,
  MotivoRechazo,
  MotivoSalida,
  Operacion,
  Rechazada,
  ResultadoSimulacion,
  Saltada,
  Senal,
  Vela,
} from './tipos.ts'
import { bloqueaViernes, vetoMacro } from './vetos.ts'

/** Traducción del motivo de la gestión (RF-06) al `exit_reason` de Spec §7.5 (S17). */
const EXIT_REASON: Record<Exclude<MotivoGestion, 'abierta'>, ExitReason> = {
  stop: 'stop',
  objetivo: 'tp',
  be: 'be',
  trail: 'trail',
  tiempo_dia_15: 't15',
  tiempo_dia_25: 't25',
  ema50: 'ema50',
}
/** Velas que se pasan a la gestión de una vez; si la posición sigue abierta se duplica (la gestión es causal). */
const TRAMO_GESTION_INICIAL = 64

interface Orden {
  senal: Senal
  pasos: number
  riesgoUsd: number
  nocional: number
}

interface Posicion {
  senal: Senal
  pasos: number
  /** Índice de la vela del llenado en las velas del activo. */
  iLlenado: number
  llenado: string
  precioLlenado: number
  nocional: number
  /** 1R en USD (S5). */
  riesgoUsd: number
  /** Salida prevista: índice en las velas del activo, o `null` si no sale dentro de las velas. */
  iSalida: number | null
  precioSalida: number
  motivo: MotivoSalida
  exitReason: ExitReason
  /** Stops por vela desde el llenado (para el riesgo abierto con el stop actual, RN-04). */
  stops: readonly number[]
}

interface EstadoActivo {
  a: ActivoSimulado
  /** Índice de la última vela cerrada (−1 = ninguna). */
  ultima: number
  orden: Orden | null
  posicion: Posicion | null
}

function validar(cfg: ConfigSimulacion, variante: VarianteGestion): void {
  if (typeof cfg.vetoMacro !== 'boolean') throw new Error('simular: falta vetoMacro (RF-07)')
  if (!Array.isArray(cfg.eventosMacro)) throw new Error('simular: falta eventosMacro (RF-07)')
  if (!Number.isFinite(cfg.horasPreviasVeto)) throw new Error('simular: falta horasPreviasVeto (RF-07)')
  if (!Number.isFinite(cfg.riesgoMaxFinDeSemanaPct)) throw new Error('simular: falta riesgoMaxFinDeSemanaPct (RF-07)')
  const ids = new Set<string>()
  for (const a of cfg.activos) {
    const id = a.instrumento.id
    if (ids.has(id)) throw new Error(`simular: activo repetido «${id}»`)
    ids.add(id)
    for (let i = 1; i < a.velas.length; i++)
      if (!(Date.parse((a.velas[i] as Vela).tiempoCierreUtc) > Date.parse((a.velas[i - 1] as Vela).tiempoCierreUtc)))
        throw new Error(`simular: las velas de «${id}» no están en orden ascendente (índice ${i})`)
    if (a.ema50 !== undefined && a.ema50.length !== a.velas.length)
      throw new Error(`simular: la serie ema50 de «${id}» no está alineada con sus velas`)
    if (a.atr14 !== undefined && a.atr14.length !== a.velas.length)
      throw new Error(`simular: la serie atr14 de «${id}» no está alineada con sus velas`)
    if (variante === 'trailing_2atr_tras_1r' && a.atr14 === undefined)
      throw new Error(`simular: la variante trailing_2atr_tras_1r necesita la serie atr14 del activo «${id}»`)
  }
}

function validarSenal(s: Senal, id: string): void {
  const sg = s.direccion === 'largo' ? 1 : -1
  if (!(sg * (s.nivel - s.stop) > 0) || !(sg * (s.objetivo - s.nivel) > 0))
    throw new Error(`simular: señal inválida en «${id}» (${s.tiempoCierreUtc}): stop, nivel y objetivo fuera de orden`)
}

export function simular(cfg: ConfigSimulacion): ResultadoSimulacion {
  const variante = cfg.varianteGestion ?? 'sin_be'
  validar(cfg, variante)
  const escalera = crearEscalera(cfg.capitalInicial, cfg.alRevisar)
  const operaciones: Operacion[] = []
  const saltadas: Saltada[] = []
  const rechazadas: Rechazada[] = []
  const rechazar = (id: string, t: string, motivo: MotivoRechazo): void => {
    rechazadas.push({ activo: id, tiempoCierreUtc: t, motivo })
  }

  const estados: EstadoActivo[] = [...cfg.activos]
    .sort((x, y) => (x.instrumento.id < y.instrumento.id ? -1 : x.instrumento.id > y.instrumento.id ? 1 : 0))
    .map((a) => ({ a, ultima: -1, orden: null, posicion: null }))

  // Calendario único: cada hora de cierre de vela de cualquier activo, ordenada por instante UTC.
  const horas = new Map<number, string>()
  for (const e of estados)
    for (const v of e.a.velas) {
      const ms = Date.parse(v.tiempoCierreUtc)
      if (!Number.isFinite(ms)) throw new Error(`simular: fecha inválida «${v.tiempoCierreUtc}» en «${e.a.instrumento.id}»`)
      horas.set(ms, v.tiempoCierreUtc)
    }
  const calendario = [...horas.keys()].sort((x, y) => x - y)

  const cerrar = (e: EstadoActivo, p: Posicion, i: number): void => {
    const ins = e.a.instrumento
    const v = e.a.velas[i] as Vela
    const sg = p.senal.direccion === 'largo' ? 1 : -1
    const bruto = sg * (p.precioSalida - p.precioLlenado) * p.pasos * ins.valorPorPaso
    const costos = costoOperacionUsd({
      costo: ins.costo,
      valorPorPaso: ins.valorPorPaso,
      pasos: p.pasos,
      precioEntrada: p.precioLlenado,
      precioSalida: p.precioSalida,
    })
    const financiacion = financiacionUsd({
      clase: ins.clase,
      nocional: p.nocional,
      tasaPct: p.senal.direccion === 'largo' ? ins.tasaLargo : ins.tasaCorto,
      llenadoUtc: p.llenado,
      salidaUtc: v.tiempoCierreUtc,
    })
    const resultado = bruto - costos - financiacion
    const rNeto = resultado / p.riesgoUsd
    operaciones.push({
      activo: ins.id,
      llenado: p.llenado,
      salida: v.tiempoCierreUtc,
      precioLlenado: p.precioLlenado,
      precioSalida: p.precioSalida,
      exit_reason: p.exitReason,
      motivo: p.motivo,
      pasos: p.pasos,
      resultado_usd: resultado,
      costos_usd: costos,
      financiacion_usd: financiacion,
      riesgo_usd: p.riesgoUsd,
      r_neto: rNeto,
    })
    escalera.registrarCierre({ tiempoCierreUtc: v.tiempoCierreUtc, resultadoUsd: resultado, rNeto })
    e.posicion = null
  }

  /** Gestión de la posición desde la vela del llenado (RF-06), con costos y swap en unidades de precio (S4, S8, S9). */
  const planificar = (e: EstadoActivo, base: Omit<Posicion, 'iSalida' | 'precioSalida' | 'motivo' | 'exitReason' | 'stops'>): Posicion => {
    const { a } = e
    const ins = a.instrumento
    const s = base.senal
    const f = base.iLlenado
    const limite = s.salidaMaxVelas === null ? a.velas.length : Math.min(a.velas.length, f + s.salidaMaxVelas)
    const porPaso = base.pasos * ins.valorPorPaso
    const tasa = s.direccion === 'largo' ? ins.tasaLargo : ins.tasaCorto
    let largo = TRAMO_GESTION_INICIAL
    let g: SalidaGestion
    let fin: number
    for (;;) {
      fin = Math.min(limite, f + largo)
      const velas = a.velas.slice(f, fin)
      g = gestionarPosicion({
        variante,
        estrategia: s.estrategia,
        direccion: s.direccion,
        entrada: base.precioLlenado,
        stopInicial: s.stop,
        objetivo: s.objetivo,
        distanciaR: Math.abs(s.nivel - s.stop),
        velas: velas.map((v) => ({ ts: v.tiempoCierreUtc, open: v.open, high: v.high, low: v.low, close: v.close, cierreDiario: v.cierreDiario })),
        ema50: s.salidaEma50 && a.ema50 !== undefined ? a.ema50.slice(f, fin) : velas.map(() => null),
        atr14: a.atr14 !== undefined ? a.atr14.slice(f, fin) : [],
        swapAcumuladoPrecio: velas.map(
          (v) => financiacionUsd({ clase: ins.clase, nocional: base.nocional, tasaPct: tasa, llenadoUtc: base.llenado, salidaUtc: v.tiempoCierreUtc }) / porPaso,
        ),
        costoIdaVueltaPrecio: 2 * costoPorLadoPrecio(ins.costo, base.precioLlenado),
      })
      if (g.motivo !== 'abierta' || fin === limite) break
      largo *= 2
    }
    if (g.motivo !== 'abierta' && g.indiceSalida !== null && g.precioSalida !== null) {
      return { ...base, iSalida: f + g.indiceSalida, precioSalida: g.precioSalida, motivo: g.motivo, exitReason: EXIT_REASON[g.motivo], stops: g.stops }
    }
    if (s.salidaMaxVelas !== null && fin - f === s.salidaMaxVelas) {
      // 15 velas sin objetivo (RN-22): cierre de la última, la del llenado es la 1 (S13: si coincide con RF-06, gana RF-06).
      const iSalida = fin - 1
      return { ...base, iSalida, precioSalida: (a.velas[iSalida] as Vela).close, motivo: 'tiempo_15_velas', exitReason: 't15v', stops: g.stops }
    }
    return { ...base, iSalida: null, precioSalida: Number.NaN, motivo: 'stop', exitReason: 'stop', stops: g.stops }
  }

  /** Posiciones y órdenes colocadas, con el riesgo actual en % del capital cerrado (RN-04 · S10). */
  const cartera = (capital: number): PosicionPortafolio[] => {
    const out: PosicionPortafolio[] = []
    for (const e of estados) {
      const ins = e.a.instrumento
      if (e.posicion) {
        const p = e.posicion
        const k = Math.min(e.ultima - p.iLlenado, p.stops.length - 1)
        const stop = k >= 0 ? (p.stops[k] as number) : p.senal.stop
        const sg = p.senal.direccion === 'largo' ? 1 : -1
        const riesgoUsd = Math.max(0, sg * (p.precioLlenado - stop)) * p.pasos * ins.valorPorPaso
        out.push({ instrumento: ins, direccion: p.senal.direccion, riesgoPct: (riesgoUsd / capital) * 100, nocional: p.nocional })
      } else if (e.orden) {
        const o = e.orden
        out.push({ instrumento: ins, direccion: o.senal.direccion, riesgoPct: (o.riesgoUsd / capital) * 100, nocional: o.nocional })
      }
    }
    return out
  }

  const llenar = (e: EstadoActivo, i: number): void => {
    const o = e.orden as Orden
    e.orden = null
    const ins = e.a.instrumento
    const v = e.a.velas[i] as Vela
    // RN-12: sin llenados el viernes en índices, oro y plata (resguardo: `decidir` ya no coloca esas órdenes)
    if (bloqueaViernes(ins.clase, v.tiempoCierreUtc)) return rechazar(ins.id, v.tiempoCierreUtc, 'viernes')
    const ll = llenarOrdenStop(o.senal.direccion, o.senal.nivel, v)
    if (ll === null) return rechazar(ins.id, v.tiempoCierreUtc, 'orden_vencida')
    escalera.registrarLlenado(v.tiempoCierreUtc)
    const base = {
      senal: o.senal,
      pasos: o.pasos,
      iLlenado: i,
      llenado: v.tiempoCierreUtc,
      precioLlenado: ll.precio,
      nocional: o.pasos * ins.valorPorPaso * ll.precio,
      riesgoUsd: o.riesgoUsd,
    }
    // En la vela del llenado, el stop y el objetivo se miran en los tramos que siguen al llenado (S2).
    const misma = resolverSalida(o.senal.direccion, o.senal.stop, o.senal.objetivo, v, Math.min(3, ll.tramo + 1) as Tramo)
    if (misma) {
      const p: Posicion = {
        ...base,
        iSalida: i,
        precioSalida: misma.precio,
        motivo: misma.motivo,
        exitReason: misma.motivo === 'objetivo' ? 'tp' : 'stop',
        stops: [],
      }
      e.posicion = p
      return cerrar(e, p, i)
    }
    const p = planificar(e, base)
    e.posicion = p
    if (p.iSalida === i) cerrar(e, p, i)
  }

  const decidir = (e: EstadoActivo, i: number): void => {
    const { a } = e
    const ins = a.instrumento
    const v = a.velas[i] as Vela
    const s = a.senal(a.velas.slice(0, i + 1))
    if (s === null) return
    const t = v.tiempoCierreUtc
    if (e.posicion || e.orden) return rechazar(ins.id, t, 'posicion_abierta')
    validarSenal(s, ins.id)
    // Orden de los motivos (RF-07 S8): viernes, veto_macro, los de RF-05 (S11) y fin_de_semana_riesgo.
    // RN-12 · RN-37: sin llenados el viernes en índices, oro y plata. El freno mira la vela de llenado (la `i + 1` del
    // activo, solo su fecha: el calendario de sesiones, nunca sus precios); si no hay vela siguiente, no aplica.
    const llenado = a.velas[i + 1]
    if (llenado !== undefined && bloqueaViernes(ins.clase, llenado.tiempoCierreUtc)) return rechazar(ins.id, t, 'viernes')
    if (cfg.vetoMacro && vetoMacro(t, cfg.eventosMacro, cfg.horasPreviasVeto)) return rechazar(ins.id, t, 'veto_macro')
    if (!permiteDireccion(ins, s.direccion)) return rechazar(ins.id, t, 'sin_corto')
    const ev = escalera.evaluarEntrada(t)
    if (!ev.permitida) return rechazar(ins.id, t, ev.motivo)

    const capital = escalera.capitalCerrado()
    const posiciones = cartera(capital)
    const margenUsadoUsd = posiciones.reduce((m, p) => m + (Math.abs(p.nocional) * p.instrumento.margenPct) / 100, 0)
    const tam = calcularTamano({
      capital,
      riesgoPct: escalera.riesgoPct(),
      distancia: Math.abs(s.nivel - s.stop),
      valorPorPaso: ins.valorPorPaso,
      precio: s.nivel,
      margenPct: ins.margenPct,
      margenUsadoUsd,
    })
    if (!tam.ejecutable) {
      saltadas.push({ activo: ins.id, tiempoCierreUtc: t, motivo: tam.motivo ?? 'riesgo_fuera_de_rango' })
      return
    }
    const port = evaluarPortafolio({
      capital,
      posiciones,
      nueva: { instrumento: ins, direccion: s.direccion, riesgoPct: tam.riesgoRealPct, nocional: tam.nocional },
      riesgoMaxFinDeSemanaPct: cfg.riesgoMaxFinDeSemanaPct,
    })
    if (!port.ok) return rechazar(ins.id, t, port.motivo)
    e.orden = { senal: s, pasos: tam.pasos, riesgoUsd: tam.riesgoUsd, nocional: tam.nocional }
  }

  const cursor = estados.map(() => 0)
  for (const ms of calendario) {
    // Activos con una vela que cierra a esta hora, en orden de id.
    const aqui: [EstadoActivo, number][] = []
    estados.forEach((e, k) => {
      const i = cursor[k] as number
      const v = e.a.velas[i]
      if (v !== undefined && Date.parse(v.tiempoCierreUtc) === ms) {
        aqui.push([e, i])
        cursor[k] = i + 1
        e.ultima = i
      }
    })
    for (const [e, i] of aqui) if (e.posicion && e.posicion.iSalida === i) cerrar(e, e.posicion, i)
    for (const [e, i] of aqui) if (e.orden) llenar(e, i)
    for (const [e, i] of aqui) decidir(e, i)
  }

  const abiertas: Abierta[] = []
  for (const e of estados)
    if (e.posicion)
      abiertas.push({
        activo: e.a.instrumento.id,
        llenado: e.posicion.llenado,
        precioLlenado: e.posicion.precioLlenado,
        pasos: e.posicion.pasos,
        riesgo_usd: e.posicion.riesgoUsd,
      })
  return { operaciones, abiertas, saltadas, rechazadas }
}
