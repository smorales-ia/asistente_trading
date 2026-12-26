// RF-37 · observabilidad común de las Edge Functions (Spec §4.3 RF-37, RNF-06, RNF-05). Solo APIs web: corre en Deno y en
// Vitest. Dos piezas:
// - `limpiarEvento`: el filtro de Sentry (`beforeSend`). Quita pedido, cuerpo, cabeceras, usuario, rastro, contexto y
//   variables locales; deja pasar un `message` o un `value` solo si es un código propio (spec RF-37 S3). Así a Sentry no
//   llegan payloads, secretos ni precios de una señal. La misma regla vive en apps/dashboard/lib/observabilidad.ts.
// - `conObservabilidad`: envuelve el manejador de una función. La respuesta pasa sin cambios; un error lanzado responde
//   500 `{"ok":false}`; un error o un 5xx va a Sentry; con `registrar`, deja `jobs_runs` al empezar y al terminar. El
//   trabajo de fondo nunca retrasa ni cambia la respuesta (RNF-05): se entrega a `esperarFondo`.

/** Códigos propios que pueden llegar a Sentry tal cual (`http_500`, `guardian_fallo`). */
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

export type EstadoJob = 'ok' | 'error' | 'omitido'

export interface RegistroJobs {
  empezar(job: string): Promise<string | null>
  terminar(id: string, estado: EstadoJob, detalle: { http: number }): Promise<void>
}

export interface OpcionesObservabilidad {
  /** Nombre de la Edge Function: tag de Sentry y `job` de `jobs_runs`. */
  funcion: string
  /** Manda el error a Sentry (`iniciarSentry`); en las pruebas, un doble. */
  capturar: (error: unknown, contexto: { funcion: string }) => unknown
  /** Escribe `jobs_runs` (`crearRegistroJobs`); solo en las funciones que no lo escriben por sí mismas. */
  registrar?: RegistroJobs
  /** Mantiene vivo el trabajo de fondo después de responder (`EdgeRuntime.waitUntil`). */
  esperarFondo?: (trabajo: Promise<unknown>) => unknown
}

/** `estado` de `jobs_runs` según el código HTTP (spec RF-37 S4): 2xx ok, 4xx omitido, 5xx error. */
export function estadoPorHttp(status: number): EstadoJob {
  if (status >= 500) return 'error'
  if (status >= 400) return 'omitido'
  return 'ok'
}

const errorInterno = (): Response =>
  new Response('{"ok":false}', { status: 500, headers: { 'content-type': 'application/json' } })

/** Envuelve el manejador de una Edge Function con Sentry y, si se pide, `jobs_runs`. */
export function conObservabilidad(
  manejar: (req: Request) => Promise<Response> | Response,
  { funcion, capturar, registrar, esperarFondo }: OpcionesObservabilidad,
): (req: Request) => Promise<Response> {
  const alFondo = (trabajo: () => unknown): void => {
    // Nunca rechaza: un fallo de Sentry o de `jobs_runs` no cambia la respuesta ni queda sin manejar.
    const seguro = Promise.resolve()
      .then(trabajo)
      .then(
        () => undefined,
        () => undefined,
      )
    try {
      esperarFondo?.(seguro)
    } catch {
      // `esperarFondo` es solo una ayuda del runtime.
    }
  }

  return async (req: Request): Promise<Response> => {
    const inicio = registrar ? Promise.resolve().then(() => registrar.empezar(funcion)) : null
    // Manejada desde ya: si `empezar` rechaza mientras corre el manejador, no queda un rechazo sin manejar.
    inicio?.catch(() => undefined)
    let respuesta: Response
    let lanzado: { error: unknown } | null = null
    try {
      respuesta = await manejar(req)
    } catch (error) {
      lanzado = { error }
      respuesta = errorInterno()
    }
    const status = respuesta.status
    if (lanzado !== null) {
      const { error } = lanzado
      alFondo(() => capturar(error, { funcion }))
    } else if (status >= 500) {
      alFondo(() => capturar(new Error(`http_${status}`), { funcion }))
    }
    if (inicio !== null && registrar) {
      alFondo(() =>
        inicio.then((id) => (id === null || id === undefined ? undefined : registrar.terminar(id, estadoPorHttp(status), { http: status }))),
      )
    }
    return respuesta
  }
}
