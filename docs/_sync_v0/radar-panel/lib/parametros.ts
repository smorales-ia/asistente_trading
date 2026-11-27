import { ZONA_CHILE, formatoNumero } from './formato'

export type GrupoParametro = 'riesgo' | 'estrategias' | 'gestion' | 'vetos'
export type TipoCampo = 'pct' | 'numero' | 'r' | 'atr' | 'dias' | 'horas' | 'bool'

export type ValoresParametros = {
  riesgo_operacion_pct: number
  tope_abierto_pct: number
  margen_minimo_pct: number
  max_entradas_dia: number
  max_por_activo: number
  e1_activa: boolean
  e2_activa: boolean
  e3_activa: boolean
  btc_solo_largo: boolean
  breakeven_r: number
  trailing_atr: number
  dia_sin_1r: number
  dia_maximo: number
  salida_ema50: boolean
  horas_antes_evento: number
  sin_entradas_viernes: boolean
}

export type ClaveParametro = keyof ValoresParametros
export type ClaveNumerica = {
  [K in ClaveParametro]: ValoresParametros[K] extends number ? K : never
}[ClaveParametro]
export type ClaveBooleana = Exclude<ClaveParametro, ClaveNumerica>

type BaseCampo = { grupo: GrupoParametro; etiqueta: string; descripcion?: string }
export type CampoNumerico = BaseCampo & {
  clave: ClaveNumerica
  tipo: Exclude<TipoCampo, 'bool'>
  min: number
  max: number
  entero?: boolean
}
export type CampoBooleano = BaseCampo & { clave: ClaveBooleana; tipo: 'bool'; textoSi: string; textoNo: string }
export type DefinicionCampo = CampoNumerico | CampoBooleano

export type VersionParametros = {
  version: number
  publicada_en: string
  autor: string
  motivo: string
  emergencia: boolean
  valores: ValoresParametros
}

export type Cambio = { campo: DefinicionCampo; antes: number | boolean; despues: number | boolean }

export const MOTIVO_MINIMO = 10
export const MOTIVO_MINIMO_EMERGENCIA = 60

export const GRUPOS: { id: GrupoParametro; titulo: string; descripcion: string }[] = [
  { id: 'riesgo', titulo: 'Riesgo', descripcion: 'Cuánto arriesgas y cuánto puedes tener abierto' },
  { id: 'estrategias', titulo: 'Estrategias activas', descripcion: 'Qué estrategias pueden generar señales' },
  { id: 'gestion', titulo: 'Gestión', descripcion: 'Cómo el guardián administra cada posición' },
  { id: 'vetos', titulo: 'Vetos', descripcion: 'Cuándo no se abren entradas nuevas' },
]

export const CAMPOS: DefinicionCampo[] = [
  { clave: 'riesgo_operacion_pct', grupo: 'riesgo', etiqueta: 'Riesgo por operación', tipo: 'pct', min: 0.25, max: 2 },
  { clave: 'tope_abierto_pct', grupo: 'riesgo', etiqueta: 'Tope de riesgo abierto', tipo: 'pct', min: 1, max: 6 },
  {
    clave: 'margen_minimo_pct',
    grupo: 'riesgo',
    etiqueta: 'Margen libre mínimo',
    descripcion: 'Bajo este valor no se abren entradas',
    tipo: 'pct',
    min: 10,
    max: 90,
    entero: true,
  },
  { clave: 'max_entradas_dia', grupo: 'riesgo', etiqueta: 'Entradas por día', tipo: 'numero', min: 1, max: 5, entero: true },
  { clave: 'max_por_activo', grupo: 'riesgo', etiqueta: 'Posiciones por activo', tipo: 'numero', min: 1, max: 3, entero: true },
  { clave: 'e1_activa', grupo: 'estrategias', etiqueta: 'E1 · Pullback a EMA20', tipo: 'bool', textoSi: 'Activa', textoNo: 'Pausada' },
  { clave: 'e2_activa', grupo: 'estrategias', etiqueta: 'E2 · Ruptura de 20 días', tipo: 'bool', textoSi: 'Activa', textoNo: 'Pausada' },
  { clave: 'e3_activa', grupo: 'estrategias', etiqueta: 'E3 · Reversión a la media', tipo: 'bool', textoSi: 'Activa', textoNo: 'Pausada' },
  {
    clave: 'btc_solo_largo',
    grupo: 'estrategias',
    etiqueta: 'BTC solo en largo',
    descripcion: 'No se generan cortos en BTC',
    tipo: 'bool',
    textoSi: 'Sí',
    textoNo: 'No',
  },
  { clave: 'breakeven_r', grupo: 'gestion', etiqueta: 'Stop a breakeven al llegar a', tipo: 'r', min: 0.5, max: 3 },
  { clave: 'trailing_atr', grupo: 'gestion', etiqueta: 'Distancia del trailing', tipo: 'atr', min: 1, max: 5 },
  {
    clave: 'dia_sin_1r',
    grupo: 'gestion',
    etiqueta: 'Cierre si no llega a +1R',
    tipo: 'dias',
    min: 5,
    max: 25,
    entero: true,
  },
  { clave: 'dia_maximo', grupo: 'gestion', etiqueta: 'Cierre por tiempo máximo', tipo: 'dias', min: 10, max: 40, entero: true },
  { clave: 'salida_ema50', grupo: 'gestion', etiqueta: 'Cierre bajo EMA50', tipo: 'bool', textoSi: 'Activo', textoNo: 'Desactivado' },
  {
    clave: 'horas_antes_evento',
    grupo: 'vetos',
    etiqueta: 'Sin entradas antes de un evento de alto impacto',
    tipo: 'horas',
    min: 0,
    max: 72,
    entero: true,
  },
  { clave: 'sin_entradas_viernes', grupo: 'vetos', etiqueta: 'Sin entradas el viernes', tipo: 'bool', textoSi: 'Sí', textoNo: 'No' },
]

export const UNIDAD: Record<Exclude<TipoCampo, 'bool'>, string> = {
  pct: '%',
  numero: '',
  r: 'R',
  atr: 'ATR',
  dias: 'días',
  horas: 'h',
}

function decimalesNecesarios(valor: number) {
  return Math.min(2, valor.toString().split('.')[1]?.length ?? 0)
}

export function numeroATexto(valor: number) {
  return formatoNumero(valor, decimalesNecesarios(valor))
}

export function formatoValor(campo: DefinicionCampo, valor: number | boolean): string {
  if (campo.tipo === 'bool') return valor ? campo.textoSi : campo.textoNo
  const n = numeroATexto(valor as number)
  switch (campo.tipo) {
    case 'pct':
      return `${n} %`
    case 'r':
      return `+${n}R`
    case 'atr':
      return `${n} ATR`
    case 'dias':
      return `día ${n}`
    case 'horas':
      return `${n} h`
    default:
      return n
  }
}

export function diferencias(antes: ValoresParametros, despues: ValoresParametros): Cambio[] {
  return CAMPOS.filter((c) => antes[c.clave] !== despues[c.clave]).map((campo) => ({
    campo,
    antes: antes[campo.clave],
    despues: despues[campo.clave],
  }))
}

const mesChile = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_CHILE, year: 'numeric', month: '2-digit' })

/** Regla mensual: solo cuentan las versiones normales; las de emergencia no consumen el cupo del mes. */
export function publicoEsteMes(versiones: VersionParametros[], ahora: Date) {
  const mes = mesChile.format(ahora)
  return versiones.some((v) => !v.emergencia && mesChile.format(new Date(v.publicada_en)) === mes)
}

const valoresV10: ValoresParametros = {
  riesgo_operacion_pct: 1,
  tope_abierto_pct: 3,
  margen_minimo_pct: 30,
  max_entradas_dia: 2,
  max_por_activo: 1,
  e1_activa: true,
  e2_activa: true,
  e3_activa: false,
  btc_solo_largo: false,
  breakeven_r: 1.2,
  trailing_atr: 2,
  dia_sin_1r: 15,
  dia_maximo: 25,
  salida_ema50: true,
  horas_antes_evento: 12,
  sin_entradas_viernes: false,
}

type Paso = Omit<VersionParametros, 'valores'> & { cambios: Partial<ValoresParametros> }

const historia: Paso[] = [
  {
    version: 10,
    publicada_en: '2026-08-19T15:00:00.000Z',
    autor: 'Tú',
    motivo: 'Versión inicial del radar con E1 y E2 en los cinco activos.',
    emergencia: false,
    cambios: {},
  },
  {
    version: 11,
    publicada_en: '2026-09-08T14:00:00.000Z',
    autor: 'Tú',
    motivo:
      'El broker subió el margen de BTC sin aviso y los cortos quedaron caros de mantener. Se limita BTC a largo hasta el informe de septiembre.',
    emergencia: true,
    cambios: { btc_solo_largo: true },
  },
  {
    version: 12,
    publicada_en: '2026-09-24T15:00:00.000Z',
    autor: 'Tú',
    motivo: 'Informe de agosto: dos stops saltaron el día del IPC. Se amplía el veto a 24 h antes de eventos de alto impacto.',
    emergencia: false,
    cambios: { horas_antes_evento: 24 },
  },
  {
    version: 13,
    publicada_en: '2026-10-21T15:00:00.000Z',
    autor: 'Tú',
    motivo: 'Informe de septiembre: 4 de cada 10 operaciones que tocaron +1R terminaron en stop. Se adelanta el breakeven a +1R.',
    emergencia: false,
    cambios: { breakeven_r: 1 },
  },
  {
    version: 14,
    publicada_en: '2026-11-18T15:00:00.000Z',
    autor: 'Tú',
    motivo: 'Informe de octubre: E3 en EUR/USD dio profit factor 1,3 fuera de muestra. Se reactiva E3.',
    emergencia: false,
    cambios: { e3_activa: true },
  },
]

/** Versiones de la más nueva a la más antigua. */
export const versionesParametros: VersionParametros[] = historia
  .reduce<VersionParametros[]>((acc, { cambios, ...meta }) => {
    const previa = acc.at(-1)?.valores ?? valoresV10
    acc.push({ ...meta, valores: { ...previa, ...cambios } })
    return acc
  }, [])
  .reverse()
