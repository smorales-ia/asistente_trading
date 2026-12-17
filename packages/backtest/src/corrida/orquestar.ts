// `pnpm backtest corrida <firmar|automatica|manual>` (RF-18 · DE-12 · RN-25 · RN-26): la lógica de
// `backtest-corrida.yml`, probada con dobles (nunca corre de verdad desde un test ni desde la nube de la fábrica).
//   - `firmar --firmado-por <cuenta>`: firma el pre-registro (firmar.ts).
//   - `automatica --mencion <cuenta>`: exige pre-registro firmado; datos; los 8 bloques en el orden de RN-26; `subir`
//     de cada corrida de `results/`; `informe` (RF-13); `decidir` (RF-16); y `results/puerta1.md` para el issue.
//   - `manual --bloque <bloque>`: exige pre-registro firmado; datos; ese bloque; `subir` de cada corrida de `results/`.
// Se corta en el primer paso que falla. Las órdenes se invocan con `ejecutar`, no se reescriben.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { BLOQUES } from '../matriz/plan.ts'
import type { Resultado } from '../prereg.ts'
import { prepararDatos } from './datos-mercado.ts'
import { ejecutarFirmar } from './firmar.ts'
import { escribirPuerta1 } from './puerta1.ts'
import { bandera, crearCliente, ErrorCorrida, fallo, preregistroVigente, type OpcionesCorrida } from './supabase.ts'

export type { OpcionesCorrida } from './supabase.ts'

export const SUBORDENES = ['firmar', 'automatica', 'manual'] as const

const USO = `uso: pnpm backtest corrida <${SUBORDENES.join('|')}>`

/** Carpetas de `results/` con `metrics.json` (las corridas que deja `correr`), en orden alfabético. */
function corridas(raiz: string): string[] {
  const results = join(raiz, 'results')
  if (!existsSync(results)) return []
  return readdirSync(results, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(results, d.name, 'metrics.json')))
    .map((d) => d.name)
    .sort()
}

async function paso(o: OpcionesCorrida, argv: string[]): Promise<void> {
  const codigo = await o.ejecutar(argv)
  if (codigo !== 0) throw new ErrorCorrida(`«${argv.join(' ')}» terminó con código ${codigo}; la corrida se detuvo ahí`)
}

/**
 * Lo común a las dos secuencias: firma, datos, bloques y subida de las corridas.
 *
 * `anotar` recibe cada tramo apenas se sabe, en vez de devolver todo al final: así lo que ya pasó queda en el log
 * aunque después falle un paso. Antes el `throw` se llevaba `datos.stdout` entero, y el log de una corrida que moría
 * descargando no decía si el bucket tenía el manifiesto, si se usó la semilla ni cuántos archivos había bajado cada
 * fuente — justo lo que hace falta para entender por qué murió (corridas 49880377423 y 49940654825).
 */
async function secuencia(o: OpcionesCorrida, bloques: readonly string[], anotar: (tramo: string) => void): Promise<void> {
  const cliente = crearCliente(o.env, o.fetch)
  if (typeof cliente === 'string') throw new ErrorCorrida(cliente)
  const vigente = await preregistroVigente(cliente)
  if (!vigente?.firmado)
    throw new ErrorCorrida('no hay un pre-registro firmado vigente: ningún bloque corre sin pre-registro firmado (RF-02); no se corrió nada')

  const datos = await prepararDatos(o)
  anotar(datos.stdout)
  if (datos.codigo !== 0) throw new ErrorCorrida(datos.stderr.trim().replace(/^corrida: /, ''))
  for (const b of bloques) await paso(o, ['correr', '--bloque', b])
  anotar(`bloques corridos: ${bloques.join(', ')}\n`)
  const ids = corridas(o.raiz)
  for (const id of ids) await paso(o, ['subir', id])
  anotar(`corridas subidas: ${ids.length}\n`)
}

async function automatica(o: OpcionesCorrida): Promise<Resultado> {
  const mencion = bandera(o.argv, '--mencion')
  if (mencion === null) return fallo('', 'automatica: falta --mencion <cuenta> (quien recibe el issue «Puerta 1»); no se hizo nada')
  let out = ''
  try {
    await secuencia(o, BLOQUES, (tramo) => {
      out += tramo
    })
    await paso(o, ['informe'])
    await paso(o, ['decidir'])
  } catch (e) {
    if (e instanceof ErrorCorrida) return fallo(out, `automatica: ${e.message}`)
    throw e
  }
  const p = await escribirPuerta1({ raiz: o.raiz, env: o.env, fetch: o.fetch, mencion })
  return { codigo: p.codigo, stdout: out + p.stdout, stderr: p.stderr }
}

async function manual(o: OpcionesCorrida): Promise<Resultado> {
  const bloque = bandera(o.argv, '--bloque')
  if (bloque === null || !(BLOQUES as readonly string[]).includes(bloque))
    return fallo('', `manual: --bloque «${bloque ?? ''}» no es un bloque; válidos: ${BLOQUES.join(', ')}; no se hizo nada`)
  let out = ''
  try {
    await secuencia(o, [bloque], (tramo) => {
      out += tramo
    })
    return { codigo: 0, stdout: out, stderr: '' }
  } catch (e) {
    if (e instanceof ErrorCorrida) return fallo(out, `manual: ${e.message}`)
    throw e
  }
}

/** Despachador de `corrida` (argv = lo que sigue a `corrida`). */
export async function ejecutarCorrida(o: OpcionesCorrida): Promise<Resultado> {
  const [sub, ...resto] = o.argv
  const op = { ...o, argv: resto }
  switch (sub) {
    case 'firmar':
      return ejecutarFirmar(op)
    case 'automatica':
      return automatica(op)
    case 'manual':
      return manual(op)
    default:
      return fallo('', `subórden desconocida «${sub ?? ''}»; ${USO}`)
  }
}
