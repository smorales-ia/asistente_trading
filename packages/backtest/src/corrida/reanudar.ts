// Reanudación de la corrida (RF-18 · RN-25 · RN-26 · RO-01 · ADR-005): una corrida que se corta no vuelve a empezar de cero.
// Cada bloque que termina deja sus `results/<run_id>/` y una marca en el bucket privado `datos-mercado`, bajo
// `corridas/<pre-registro>/`; la corrida siguiente baja esas carpetas y se salta los bloques ya corridos.
//   - La marca es `corridas/<prereg>/bloques/<bloque>.json` con el bloque, el hash del pre-registro, las corridas que
//     dejó, sus archivos, el commit que las produjo y cuándo terminó. Un archivo por bloque: nadie reescribe la marca
//     de otro, así que no hay lectura-y-escritura que se pueda perder.
//   - **Una marca solo sirve si es del mismo trabajo** (RN-25): mismo pre-registro vigente y mismo `hashPrereg` de
//     `config/` (params, criterios e instrumentos pre-registrados). Si el hash no calza, la marca se ignora y el
//     bloque se corre de nuevo; nunca se mezclan resultados de dos versiones de parámetros.
//   - El commit queda anotado para que el informe diga de qué código salió cada bloque, pero no decide si se reusa:
//     eso lo decide el pre-registro, que es lo que el proyecto declara inmutable.
// Ningún error lleva la clave ni el cuerpo de la respuesta de Storage (RNF-06).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { BUCKET_DATOS, rutaObjeto } from './datos-mercado.ts'
import { ErrorCorrida, llamar, type Cliente } from './supabase.ts'

/** Carpeta de las marcas y de los resultados de un pre-registro dentro del bucket. */
export const prefijoCorrida = (preregId: string): string => `corridas/${preregId}/`
export const rutaMarca = (preregId: string, bloque: string): string => `${prefijoCorrida(preregId)}bloques/${bloque}.json`
export const rutaResultado = (preregId: string, run: string, archivo: string): string =>
  `${prefijoCorrida(preregId)}results/${run}/${archivo}`

/** Nombres que se aceptan como carpeta de corrida o como archivo suyo: sin rutas, sin `.` ni `..`. */
const NOMBRE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const nombreSeguro = (n: unknown): n is string => typeof n === 'string' && n !== '.' && n !== '..' && NOMBRE.test(n)

/** Tipo de contenido por extensión (lo que deja `escribirCorrida`). */
export function tipoDe(archivo: string): string {
  if (archivo.endsWith('.json')) return 'application/json'
  if (archivo.endsWith('.csv')) return 'text/csv'
  if (archivo.endsWith('.svg')) return 'image/svg+xml'
  return 'text/plain'
}

/** Marca de un bloque terminado. */
export interface MarcaBloque {
  bloque: string
  hash_prereg: string
  /** Carpetas de `results/` que dejó el bloque. */
  corridas: string[]
  /** Archivos de cada carpeta, en el mismo orden de `corridas`. */
  archivos: Record<string, string[]>
  commit: string | null
  terminado_en: string
}

/** Lee y valida una marca; devuelve null si no es del formato esperado. */
export function leerMarca(texto: string): MarcaBloque | null {
  let valor: unknown
  try {
    valor = JSON.parse(texto)
  } catch {
    return null
  }
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return null
  const m = valor as Record<string, unknown>
  if (typeof m['bloque'] !== 'string' || typeof m['hash_prereg'] !== 'string' || m['hash_prereg'] === '') return null
  if (!Array.isArray(m['corridas']) || !m['corridas'].every(nombreSeguro)) return null
  const archivos = m['archivos']
  if (archivos === null || typeof archivos !== 'object' || Array.isArray(archivos)) return null
  const porCorrida: Record<string, string[]> = {}
  for (const run of m['corridas'] as string[]) {
    const lista = (archivos as Record<string, unknown>)[run]
    if (!Array.isArray(lista) || lista.length === 0 || !lista.every(nombreSeguro)) return null
    porCorrida[run] = lista as string[]
  }
  return {
    bloque: m['bloque'],
    hash_prereg: m['hash_prereg'],
    corridas: m['corridas'] as string[],
    archivos: porCorrida,
    commit: typeof m['commit'] === 'string' && m['commit'] !== '' ? m['commit'] : null,
    terminado_en: typeof m['terminado_en'] === 'string' ? m['terminado_en'] : '',
  }
}

export interface OpcionesReanudar {
  cliente: Cliente
  raiz: string
  preregId: string
  hashPrereg: string
}

/**
 * Baja del bucket los bloques ya corridos de este pre-registro y deja sus carpetas en `results/`.
 * Devuelve los bloques que la corrida puede saltarse y el texto para el log, una línea por bloque.
 */
export async function bloquesYaCorridos(o: OpcionesReanudar, bloques: readonly string[]): Promise<{ hechos: Set<string>; stdout: string }> {
  const hechos = new Set<string>()
  let stdout = ''
  for (const bloque of bloques) {
    const ruta = rutaMarca(o.preregId, bloque)
    const que = `consultar la marca del bloque ${bloque} en el bucket ${BUCKET_DATOS}`
    const r = await llamar(o.cliente, rutaObjeto(ruta), que)
    if (r.status === 400 || r.status === 404) continue
    if (!r.ok) throw new ErrorCorrida(`Storage respondió ${r.status} al ${que}`)
    const marca = leerMarca(await r.text())
    if (marca === null) {
      stdout += `reanudar: la marca del bloque ${bloque} no tiene el formato esperado; el bloque se corre de nuevo\n`
      continue
    }
    if (marca.hash_prereg !== o.hashPrereg) {
      stdout += `reanudar: el bloque ${bloque} se corrió con otros parámetros pre-registrados; se corre de nuevo\n`
      continue
    }
    for (const run of marca.corridas) {
      for (const archivo of marca.archivos[run] ?? []) {
        const path = rutaResultado(o.preregId, run, archivo)
        const queArchivo = `bajar ${path} del bucket ${BUCKET_DATOS}`
        const ra = await llamar(o.cliente, rutaObjeto(path), queArchivo)
        if (!ra.ok) throw new ErrorCorrida(`Storage respondió ${ra.status} al ${queArchivo}`)
        const destino = join(o.raiz, 'results', run, archivo)
        mkdirSync(dirname(destino), { recursive: true })
        writeFileSync(destino, Buffer.from(await ra.arrayBuffer()))
      }
    }
    hechos.add(bloque)
    const desde = marca.commit === null ? '' : ` (commit ${marca.commit})`
    stdout += `reanudar: el bloque ${bloque} ya estaba corrido${desde}: ${marca.corridas.length} corrida(s) bajadas, no se vuelve a correr\n`
  }
  return { hechos, stdout }
}

/** Archivos de `results/<run>/` que se guardan (los que deja `escribirCorrida`), en orden. */
export function archivosDe(raiz: string, run: string): string[] {
  const dir = join(raiz, 'results', run)
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isFile() && nombreSeguro(d.name))
    .map((d) => d.name)
    .sort()
}

/**
 * Sube los resultados de un bloque recién corrido y deja su marca. La marca se escribe **al final**: si la subida de
 * un archivo falla, el bloque queda sin marca y la corrida siguiente lo vuelve a correr entero.
 */
export async function guardarBloque(
  o: OpcionesReanudar,
  bloque: string,
  corridas: readonly string[],
  commit: string | null,
  ahora: () => Date,
): Promise<string> {
  const archivos: Record<string, string[]> = {}
  for (const run of corridas) {
    const lista = archivosDe(o.raiz, run)
    if (lista.length === 0) continue
    archivos[run] = lista
    for (const archivo of lista) {
      const cuerpo = new Uint8Array(readFileSync(join(o.raiz, 'results', run, archivo)))
      await subirAlBucket(o.cliente, rutaResultado(o.preregId, run, archivo), cuerpo, tipoDe(archivo))
    }
  }
  const guardadas = Object.keys(archivos).sort()
  const marca: MarcaBloque = {
    bloque,
    hash_prereg: o.hashPrereg,
    corridas: guardadas,
    archivos,
    commit,
    terminado_en: ahora().toISOString(),
  }
  const texto = JSON.stringify(marca, null, 2) + '\n'
  await subirAlBucket(o.cliente, rutaMarca(o.preregId, bloque), new TextEncoder().encode(texto), 'application/json')
  return `reanudar: el bloque ${bloque} quedó guardado en el bucket ${BUCKET_DATOS} (${guardadas.length} corrida(s))\n`
}

/** Sube un contenido al bucket con upsert; el error nombra la operación y el código, nunca el cuerpo (RNF-06). */
export async function subirAlBucket(c: Cliente, path: string, cuerpo: Uint8Array, tipo: string): Promise<void> {
  const que = `subir ${path} al bucket ${BUCKET_DATOS}`
  const r = await llamar(c, rutaObjeto(path), que, {
    metodo: 'POST',
    cuerpo,
    extra: { 'Content-Type': tipo, 'x-upsert': 'true' },
  })
  if (!r.ok) throw new ErrorCorrida(`Storage respondió ${r.status} al ${que}`)
}

/** El commit que corre, si Actions lo pasó por el entorno. */
export const commitDelEntorno = (env: Readonly<Record<string, string | undefined>>): string | null => {
  const sha = env['GITHUB_SHA']
  return typeof sha === 'string' && /^[0-9a-f]{7,40}$/.test(sha) ? sha : null
}

/** Carpetas de `results/` con `metrics.json`, en orden alfabético (las corridas que deja `correr`). */
export function corridasEnDisco(raiz: string): string[] {
  const results = join(raiz, 'results')
  if (!existsSync(results)) return []
  return readdirSync(results, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(results, d.name, 'metrics.json')))
    .map((d) => d.name)
    .sort()
}
