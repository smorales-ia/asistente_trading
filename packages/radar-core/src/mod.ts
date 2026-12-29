// Punto de entrada de radar-core (Spec §2.5). Solo imports relativos con extensión .ts (RT-01): lo revisa
// `deno check packages/radar-core/src/mod.ts` y lo importan el backtest, las Edge Functions y el dashboard.
export { atr, bollinger, ema, rma, rsi, sma } from './indicadores/indicadores.ts'
export type { Bandas } from './indicadores/indicadores.ts'
export { canonicalHash, canonicalJson } from './hash/canonical.ts'

// Motor de simulación (RF-05 · RF-06 · RF-07): lo que se backtestea es lo que el radar operará (Spec §1.5 regla 2).
export { costoOperacionUsd, costoPorLadoPrecio } from './motor/costos.ts'
export type { CostoOperacion } from './motor/costos.ts'
export { llenarOrdenStop, resolverSalida } from './motor/fills.ts'
export type { Llenado, SalidaIntravela, Tramo, VelaOhlc } from './motor/fills.ts'
export { diasFinanciacion, financiacionUsd } from './motor/financiacion.ts'
export type { Financiacion } from './motor/financiacion.ts'
export { calcularTamano, MARGEN_MAX_CAPITAL_LIBRE, RANGO_EJECUTABLE } from './motor/tamano.ts'
export type { EntradaTamano, Tamano } from './motor/tamano.ts'
export { CERRADAS_PARA_SUBIR, crearEscalera, ESCALONES_PCT, RACHA, TOPES } from './motor/escalera.ts'
export type { Cierre, Escalera, EvaluacionEntrada, MotivoEscalera } from './motor/escalera.ts'
export { evaluarPortafolio, LIMITES_PORTAFOLIO, ORDEN_CLUSTERS, permiteDireccion } from './motor/portafolio.ts'
export type { EntradaPortafolio, PosicionPortafolio, ResultadoPortafolio } from './motor/portafolio.ts'
export { ATR_TRAILING, DIA_MAX, DIA_SIN_1R, gestionarPosicion, precioBreakEven, VARIANTES_GESTION } from './motor/gestion.ts'
export type { EntradaGestion, MotivoGestion, SalidaGestion, VarianteGestion, VelaGestion } from './motor/gestion.ts'
// Guardián en vivo (RF-24): las reglas duras de `gestionarPosicion`, evaluadas al cierre sobre una posición real.
export { evaluarGuardian, mercadoAbierto } from './motor/guardian.ts'
export type {
  AccionGuardian,
  CostosGuardian,
  EntradaGuardian,
  HorarioMercado,
  ReglaGuardian,
  ResultadoGuardian,
  VelaGuardian,
} from './motor/guardian.ts'
export { bloqueaViernes, cabeEnFinDeSemana, esCfd, riesgoAbiertoCfd, vetoMacro } from './motor/vetos.ts'
export { simular } from './motor/simular.ts'
// Cierre de una posición real (RF-26): la misma fórmula que `cerrar_posicion()` en Postgres.
export { calcularCierre, MOTIVOS_CIERRE } from './motor/cierre.ts'
export type { DatosCierre, MotivoCierre, ResultadoCierre } from './motor/cierre.ts'
export type {
  Abierta,
  ActivoSimulado,
  Clase,
  ConfigSimulacion,
  Costo,
  Direccion,
  DireccionUsd,
  Estrategia,
  EventoMacro,
  ExitReason,
  Instrumento,
  MotivoRechazo,
  MotivoSaltada,
  MotivoSalida,
  Operacion,
  Rechazada,
  ResultadoSimulacion,
  Saltada,
  Senal,
  Vela,
} from './motor/tipos.ts'

// Estrategias E1, E2 y E3 (RF-09 · RN-20 a RN-23): la señal la decide este código determinista (Spec §1.5 regla 3).
export { alinearDiario } from './estrategias/comun.ts'
// Tramo de E5 (RN-43): los usa la paridad del Pine (RF-30) para comparar `hi` y `lo` con la misma función del backtest.
export { maximoPrevio, minimoPrevio } from './estrategias/comun.ts'
export { e1, reglasE1 } from './estrategias/e1.ts'
export { e2, reglasE2 } from './estrategias/e2.ts'
export { e3, reglasE3 } from './estrategias/e3.ts'
export { e4, reglasE4 } from './estrategias/e4.ts'
export { e5, nivelesE5, reglasE5 } from './estrategias/e5.ts'
export type { EntradaNivelesE5, NivelesE5 } from './estrategias/e5.ts'
export type {
  InstrumentoEstrategia,
  ParamsEstrategias,
  Serie,
  SeriesE1,
  SeriesE2,
  SeriesE3,
  Timeframe,
} from './estrategias/tipos.ts'

// Radar (RF-23): la decisión al llegar el aviso de cierre de vela, con el mismo código del backtest (Spec §1.5 regla 2).
export { detectarSenal, reconstruirEscalera, venceEn } from './radar/detectar.ts'
// Foto de la semana (Tanda 3 · RF-31): escalón y caída con la escalera de `detectar`; la usa la Edge Function `semana`.
export { estadoSemana } from './radar/semana.ts'
export type { EntradaSemana, EstadoSemana } from './radar/semana.ts'
export type {
  AvisoRadar,
  EntradaDetectar,
  EventoMacroRadar,
  PosicionRadar,
  ReglaValidacion,
  ResultadoDetectar,
  ResultadoValidacion,
  SenalDetectada,
  SenalPendienteRadar,
  ValidacionDetectar,
} from './radar/detectar.ts'

// Redactor (RF-27 · RN-40): Claude recibe solo los números de la señal y cada cifra que cita se revisa contra ellos.
export {
  entradaRedactor,
  ESQUEMA_EXPLICACION_V1,
  leerSalidaClaude,
  MAX_TOKENS_EXPLICACION,
  peticionClaude,
  PROMPT_EXPLICACION_V1,
  validarExplicacion,
} from './redactor/explicacion.ts'
export type {
  EntradaRedactor,
  ExplicacionV1,
  PeticionClaude,
  PromptRedactor,
  ResultadoValidacionExplicacion,
  SenalRedactor,
} from './redactor/explicacion.ts'

// Estadística de una corrida (RF-08 · RN-27): métricas, Monte Carlo con semilla fija (RNF-02).
export { crearAzar } from './estadistica/azar.ts'
export { calcularMetricas } from './estadistica/metricas.ts'
export { percentil } from './estadistica/percentil.ts'
export type { Metricas, OpcionesMetricas, OperacionCerrada, SaltadaCorrida } from './estadistica/tipos.ts'

// Clasificación de una corrida (RF-11 · RN-28 · RN-29): la misma regla que `clasificar_backtest()` en Postgres.
export { clasificarBacktest } from './clasificacion/clasificar.ts'
export type {
  Clasificacion,
  ContextoClasificacion,
  Criterios,
  FilaClasificable,
  ResultadoClasificacion,
} from './clasificacion/clasificar.ts'
