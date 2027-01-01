// Parámetros del radar (RF-36 · Spec §8.3 Parámetros · §6.3 `parametros` · §1.5 regla 9): lectura de la versión
// vigente con la sesión del usuario (RLS), lectura del borrador como objeto JSON y el diff de presentación frente a la
// vigente. Ninguna regla de negocio: la regla mensual, el mes y la emergencia los decide la RPC
// `nueva_version_parametros` en la base.
import type { SupabaseClient } from '@supabase/supabase-js'

export interface ParametrosVigentes {
  version: number
  contenido: Record<string, unknown>
  motivo: string | null
  emergencia: boolean | null
  creado_en: string
}

export type ResultadoVigentes = { estado: 'ok'; vigente: ParametrosVigentes } | { estado: 'vacio' } | { estado: 'error' }

export type LecturaBorrador = { ok: true; contenido: Record<string, unknown> } | { ok: false }

export interface CambioParametro {
  ruta: string
  tipo: 'agrega' | 'cambia' | 'quita'
  antes: unknown
  despues: unknown
}

export type ClienteLecturaParametros = Pick<SupabaseClient, 'from'>

/** Texto propio cuando la RPC rechaza un segundo cambio en el mes (Spec §4.6 RF-36 P3). */
export const TEXTO_YA_PUBLICASTE =
  'Ya publicaste una versión este mes. Si es una emergencia, marca Emergencia y escribe el motivo.'

/** Texto propio cuando el borrador no es un objeto JSON (Spec §4.6 RF-36 P3). */
export const TEXTO_ERROR_FORMATO = 'El borrador tiene un error de formato. Revisa comas, comillas y llaves.'

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export async function cargarParametrosVigentes(cliente: ClienteLecturaParametros): Promise<ResultadoVigentes> {
  try {
    const { data, error } = await cliente
      .from('parametros')
      .select('version, contenido, motivo, emergencia, creado_en')
      .eq('vigente', true)
      .maybeSingle()
    if (error) return { estado: 'error' }
    if (data === null || data === undefined) return { estado: 'vacio' }
    return { estado: 'ok', vigente: data as unknown as ParametrosVigentes }
  } catch {
    return { estado: 'error' }
  }
}

/** El borrador solo sirve si es un objeto JSON (S3): un arreglo, un escalar, `null` o un texto inválido no. */
export function leerBorrador(texto: string): LecturaBorrador {
  try {
    const valor: unknown = JSON.parse(texto)
    return esObjeto(valor) ? { ok: true, contenido: valor } : { ok: false }
  } catch {
    return { ok: false }
  }
}

/** Hojas de un objeto por ruta con punto; los arreglos, los escalares y los objetos vacíos son hojas. */
function hojas(valor: unknown, prefijo: string, salida: Map<string, unknown>): void {
  if (esObjeto(valor) && Object.keys(valor).length > 0) {
    for (const [clave, hijo] of Object.entries(valor)) hojas(hijo, prefijo === '' ? clave : `${prefijo}.${clave}`, salida)
    return
  }
  if (prefijo !== '') salida.set(prefijo, valor)
}

/** JSON con las claves ordenadas: dos valores iguales con las claves en otro orden dan el mismo texto. */
function canonico(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`
  if (esObjeto(valor)) {
    return `{${Object.keys(valor)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonico(valor[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(valor) ?? 'undefined'
}

/** Diff de presentación (C10, C11): lo que se agrega, cambia o quita, por ruta y en orden alfabético. */
export function diffParametros(vigente: Record<string, unknown> | null | undefined, borrador: Record<string, unknown>): CambioParametro[] {
  const antes = new Map<string, unknown>()
  const despues = new Map<string, unknown>()
  hojas(vigente ?? {}, '', antes)
  hojas(borrador, '', despues)
  const rutas = [...new Set([...antes.keys(), ...despues.keys()])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const cambios: CambioParametro[] = []
  for (const ruta of rutas) {
    const enAntes = antes.has(ruta)
    const enDespues = despues.has(ruta)
    if (enAntes && enDespues) {
      if (canonico(antes.get(ruta)) !== canonico(despues.get(ruta))) {
        cambios.push({ ruta, tipo: 'cambia', antes: antes.get(ruta), despues: despues.get(ruta) })
      }
    } else if (enDespues) {
      cambios.push({ ruta, tipo: 'agrega', antes: undefined, despues: despues.get(ruta) })
    } else {
      cambios.push({ ruta, tipo: 'quita', antes: antes.get(ruta), despues: undefined })
    }
  }
  return cambios
}
