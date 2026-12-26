// RF-37 · filtro de Sentry del servidor del dashboard (`beforeSend` de instrumentation.ts; RNF-06). Quita pedido, cuerpo,
// cabeceras, cookies, usuario, rastro, contexto y variables locales; deja pasar un `message` o un `value` solo si es un
// código propio (`http_500`); los demás quedan «[filtrado]». Tags permitidos: `funcion` y `runtime` (spec RF-37 S3).
// Es la misma regla que supabase/functions/_shared/observabilidad.ts: Deno y Next no pueden importar uno del otro, así
// que vive en dos copias y las dos pruebas (C6 y C21) piden lo mismo.

const CODIGO = /^[a-z][a-z0-9_]{0,63}$/
const FILTRADO = '[filtrado]'
const CLAVES_EVENTO = [
  'event_id',
  'level',
  'timestamp',
  'start_timestamp',
  'platform',
  'environment',
  'release',
  'dist',
  'logger',
  'sdk',
  'type',
  'fingerprint',
]
const TAGS_PERMITIDOS = ['funcion', 'runtime']
const CLAVES_FRAME = ['filename', 'function', 'lineno', 'colno', 'in_app']

type Objeto = Record<string, unknown>
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v)
const codigo = (v: unknown): string => (typeof v === 'string' && CODIGO.test(v) ? v : FILTRADO)

function elegir(origen: Objeto, claves: readonly string[]): Objeto {
  const salida: Objeto = {}
  for (const c of claves) if (origen[c] !== undefined) salida[c] = origen[c]
  return salida
}

function limpiarExcepcion(valor: unknown): Objeto | null {
  if (!esObjeto(valor)) return null
  const salida: Objeto = {}
  if (typeof valor['type'] === 'string') salida['type'] = valor['type']
  if (valor['value'] !== undefined) salida['value'] = codigo(valor['value'])
  const pila = valor['stacktrace']
  if (esObjeto(pila) && Array.isArray(pila['frames'])) {
    salida['stacktrace'] = { frames: pila['frames'].filter(esObjeto).map((f) => elegir(f, CLAVES_FRAME)) }
  }
  const mecanismo = valor['mechanism']
  if (esObjeto(mecanismo)) salida['mechanism'] = elegir(mecanismo, ['type', 'handled'])
  return salida
}

/** Filtro de Sentry: el evento sin payloads, secretos ni precios (RNF-06, spec RF-37 S3). */
export function limpiarEvento<T extends object>(evento: T): T {
  const e = evento as unknown as Objeto
  const salida = elegir(e, CLAVES_EVENTO)
  if (e['message'] !== undefined) salida['message'] = codigo(e['message'])
  const tags = e['tags']
  if (esObjeto(tags)) salida['tags'] = elegir(tags, TAGS_PERMITIDOS)
  const excepcion = e['exception']
  if (esObjeto(excepcion) && Array.isArray(excepcion['values'])) {
    salida['exception'] = { values: excepcion['values'].map(limpiarExcepcion).filter((v) => v !== null) }
  }
  return salida as unknown as T
}
