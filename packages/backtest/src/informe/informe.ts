// `pnpm backtest informe [--solo-archivo]` (RF-13 · Spec §3.3 · RNF-02): escribe `results/informe-e1.md`, `-e2` y `-e3`
// y, sin `--solo-archivo`, los sube al bucket privado `backtests` de Storage bajo `informes/` (x-upsert: re-subir
// reemplaza, no duplica) e imprime el enlace de cada uno (lo usa el issue «Puerta 1» de RF-18).
//   - Sin `--solo-archivo` exige SUPABASE_URL y SUPABASE_SECRET_KEY antes de leer nada.
//   - Los datos salen de `results/*/metrics.json` con las funciones de `matriz/` de RF-10 (inyectables en los tests).
//   - Solo escribe en Storage: ninguna tabla. Un paso que falla corta los siguientes. Nunca imprime la clave ni el
//     cuerpo de una respuesta del servicio (RNF-06).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { leerConfiguracion } from '../config.ts'
import { agrupar as agruparMatriz, pfPorCombinacion as pfMatriz } from '../matriz/elecciones.ts'
import { ESTRATEGIAS } from '../matriz/plan.ts'
import type { Resultado } from '../prereg.ts'
import { evaluarEstrategia } from './criterios.ts'
import { type FnAgrupar, type FnPfPorCombinacion, leerCorridas, type Metricas, reunirDatos } from './datos.ts'
import { escribirInforme } from './markdown.ts'

export interface OpcionesInforme {
  /** Lo que sigue a `informe` (`[]` o `['--solo-archivo']`). */
  argv: readonly string[]
  /** Raíz del paquete: `config/` y `results/`. */
  raiz: string
  env: Readonly<Record<string, string | undefined>>
  fetch: typeof fetch
  /** Por defecto, `agrupar` de `matriz/elecciones.ts` (RF-10). */
  agrupar?: FnAgrupar
  /** Por defecto, `pfPorCombinacion` de `matriz/elecciones.ts` (RF-10). */
  pfPorCombinacion?: FnPfPorCombinacion
}

const VARIABLES = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'] as const

const fallo = (stdout: string, mensaje: string): Resultado => ({ codigo: 1, stdout, stderr: `informe: ${mensaje}\n` })

const agruparPorDefecto: FnAgrupar = (codigos, results) => agruparMatriz(codigos, results) as unknown as Metricas

export async function ejecutarInforme(opciones: OpcionesInforme): Promise<Resultado> {
  const desconocidas = opciones.argv.filter((a) => a !== '--solo-archivo')
  if (desconocidas.length) return fallo('', `argumento desconocido «${desconocidas[0] ?? ''}»; uso: pnpm backtest informe [--solo-archivo]`)
  const soloArchivo = opciones.argv.includes('--solo-archivo')

  let url = ''
  let clave = ''
  if (!soloArchivo) {
    const faltan = VARIABLES.filter((v) => !opciones.env[v])
    if (faltan.length) return fallo('', `faltan las variables de entorno ${faltan.join(' y ')}; no se escribió nada`)
    url = String(opciones.env['SUPABASE_URL']).replace(/\/+$/, '')
    clave = String(opciones.env['SUPABASE_SECRET_KEY'])
  }

  const results = join(opciones.raiz, 'results')
  let informes: { estrategia: string; archivo: string; ruta: string; texto: string }[]
  try {
    if (leerCorridas(results).length === 0) return fallo('', 'no hay corridas en results/; no se escribió ningún informe')
    const criterios = leerConfiguracion(join(opciones.raiz, 'config')).criteria
    const agrupar = opciones.agrupar ?? agruparPorDefecto
    const pfPorCombinacion = opciones.pfPorCombinacion ?? ((carpeta: string) => pfMatriz(carpeta))
    informes = ESTRATEGIAS.map((estrategia) => {
      const datos = reunirDatos({ results, estrategia, agrupar, pfPorCombinacion })
      const archivo = `informe-${estrategia.toLowerCase()}.md`
      return { estrategia, archivo, ruta: join(results, archivo), texto: escribirInforme(datos, evaluarEstrategia(datos, criterios)) }
    })
  } catch (e) {
    return fallo('', `no se pudieron reunir los datos del informe (${(e as Error).message}); no se escribió ningún informe`)
  }

  for (const i of informes) writeFileSync(i.ruta, i.texto)
  if (soloArchivo)
    return { codigo: 0, stdout: informes.map((i) => `informe ${i.estrategia}: results/${i.archivo}\n`).join(''), stderr: '' }

  let out = ''
  for (const i of informes) {
    try {
      const r = await opciones.fetch(`${url}/storage/v1/object/backtests/informes/${i.archivo}`, {
        method: 'POST',
        headers: {
          apikey: clave,
          Authorization: `Bearer ${clave}`,
          'Content-Type': 'text/markdown; charset=utf-8',
          'x-upsert': 'true',
        },
        body: new Uint8Array(readFileSync(i.ruta)),
      })
      if (!r.ok) return fallo(out, `Storage respondió ${r.status} al subir informes/${i.archivo}; no se subieron los siguientes`)
    } catch {
      return fallo(out, `no se pudo subir informes/${i.archivo} a Storage; no se subieron los siguientes`)
    }
    out += `informe ${i.estrategia}: ${url}/storage/v1/object/authenticated/backtests/informes/${i.archivo}\n`
  }
  return { codigo: 0, stdout: out, stderr: '' }
}
