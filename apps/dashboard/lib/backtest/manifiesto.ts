// Lector del manifiesto de datos (RF-17 · Spec §8.2 «Datos» · §7.1 · RF-03): baja `data/manifest.json` del bucket
// privado `datos-mercado` con el cliente que recibe (la sesión, bajo RLS) y valida su forma: un arreglo de entradas con
// las 7 claves de RF-03 (S3). Sin el objeto, «vacío»; una descarga fallida u otra forma, «error» (S8).

export const BUCKET_DATOS = 'datos-mercado'
export const RUTA_MANIFIESTO = 'data/manifest.json'

export interface EntradaManifiesto {
  path: string
  source_url: string
  downloaded_at_utc: string
  rows: number
  first_ts: string
  last_ts: string
  sha256: string
}

export type ResultadoManifiesto = { estado: 'ok'; entradas: EntradaManifiesto[] } | { estado: 'vacio' } | { estado: 'error' }

/** Lo mínimo del cliente de Supabase que se usa (así se prueba con un doble). */
export interface ClienteAlmacen {
  storage: {
    from(bucket: string): {
      download(ruta: string): PromiseLike<{ data: Blob | null; error: unknown }>
    }
  }
}

const TEXTOS = ['path', 'source_url', 'downloaded_at_utc', 'first_ts', 'last_ts', 'sha256'] as const

/** «No existe el objeto»: un error de Storage con estado 404 o un mensaje «not found» (S8). */
function noExiste(error: unknown): boolean {
  if (error === null || typeof error !== 'object') return false
  const e = error as Record<string, unknown>
  const estado = String(e['statusCode'] ?? e['status'] ?? '')
  return estado === '404' || /not found/i.test(String(e['message'] ?? ''))
}

function esEntrada(x: unknown): x is EntradaManifiesto {
  if (x === null || typeof x !== 'object' || Array.isArray(x)) return false
  const e = x as Record<string, unknown>
  return TEXTOS.every((k) => typeof e[k] === 'string') && typeof e['rows'] === 'number' && Number.isFinite(e['rows'])
}

export async function cargarManifiesto(cliente: ClienteAlmacen): Promise<ResultadoManifiesto> {
  try {
    const { data, error } = await cliente.storage.from(BUCKET_DATOS).download(RUTA_MANIFIESTO)
    if (error) return noExiste(error) ? { estado: 'vacio' } : { estado: 'error' }
    if (!data) return { estado: 'vacio' }
    const valor: unknown = JSON.parse(await data.text())
    if (!Array.isArray(valor) || !valor.every(esEntrada)) return { estado: 'error' }
    if (valor.length === 0) return { estado: 'vacio' }
    return { estado: 'ok', entradas: valor }
  } catch {
    return { estado: 'error' }
  }
}
