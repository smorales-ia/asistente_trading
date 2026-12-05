// `pnpm backtest corrida firmar --firmado-por <cuenta>` (RF-18 · RF-02 · Spec §6.4 `firmar_preregistro`): el primer
// paso del job `automatica` de `backtest-corrida.yml`, al entrar el merge de la Tanda 1 a `dev`.
//   1. Valida el entorno y `--firmado-por` (quien mergeó, `github.actor`).
//   2. Espera el esquema del backtest (lo aplica `supabase-deploy.yml` en paralelo).
//   3. Si ya hay un pre-registro vigente firmado: no escribe nada y deja `ya_firmado=1` en GITHUB_OUTPUT (una segunda
//      entrada a `dev` no repite la corrida).
//   4. Si no: corre `prereg` (RF-02), carga la fila vigente de `criterios` desde `criteria.yaml` si falta (si hay una
//      distinta, falla), llama `firmar_preregistro()` por RPC con el tag `prereg-AAAA-MM-DD` (fecha UTC) y deja
//      `ya_firmado=0` y `tag=…` en GITHUB_OUTPUT. El tag lo crea y lo empuja el paso siguiente del workflow.
// La firma es irreversible (RF-02): GITHUB_OUTPUT solo recibe el tag después de que la RPC respondió bien.
import { appendFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'
import { leerConfiguracion } from '../config.ts'
import type { Resultado } from '../prereg.ts'
import {
  bandera,
  crearCliente,
  ErrorCorrida,
  escribir,
  esperarEsquema,
  fallo,
  leerFilas,
  preregistroVigente,
  type OpcionesCorrida,
} from './supabase.ts'

export const YA_FIRMADO = 'Ya hay un pre-registro firmado: la corrida automática no se repite'
const VERSION_CRITERIOS = 1

const tagDelDia = (d: Date): string => `prereg-${d.toISOString().slice(0, 10)}`

function salidaGithub(env: OpcionesCorrida['env'], lineas: string[]): void {
  const ruta = env['GITHUB_OUTPUT']
  if (ruta) appendFileSync(ruta, lineas.map((l) => `${l}\n`).join(''))
}

export async function ejecutarFirmar(o: OpcionesCorrida): Promise<Resultado> {
  const cliente = crearCliente(o.env, o.fetch)
  if (typeof cliente === 'string') return fallo('', `firmar: ${cliente}`)
  const firmadoPor = bandera(o.argv, '--firmado-por')
  if (firmadoPor === null) return fallo('', 'firmar: falta --firmado-por <cuenta> (quien mergeó a dev); no se hizo nada')

  let out = ''
  try {
    await esperarEsquema(cliente, o.sleep)

    const antes = await preregistroVigente(cliente)
    if (antes?.firmado) {
      salidaGithub(o.env, ['ya_firmado=1'])
      return { codigo: 0, stdout: `${YA_FIRMADO}\n`, stderr: '' }
    }

    const codigo = await o.ejecutar(['prereg'])
    if (codigo !== 0) return fallo(out, `firmar: prereg terminó con código ${codigo}; no se firmó nada`)
    out += 'pre-registro vigente registrado (prereg)\n'

    const vigente = await preregistroVigente(cliente)
    if (vigente === null) return fallo(out, 'firmar: no hay un pre-registro vigente en la base tras prereg; no se firmó nada')
    if (vigente.firmado) {
      salidaGithub(o.env, ['ya_firmado=1'])
      return { codigo: 0, stdout: `${out}${YA_FIRMADO}\n`, stderr: '' }
    }

    let criterios: Record<string, unknown>
    try {
      criterios = leerConfiguracion(join(o.raiz, 'config')).criteria
    } catch (e) {
      return fallo(out, `firmar: no se pudo leer config/criteria.yaml (${(e as Error).message}); no se firmó nada`)
    }
    const filas = await leerFilas(cliente, '/rest/v1/criterios?select=version,contenido&vigente=eq.true', 'consultar los criterios vigentes')
    if (filas.length === 0) {
      await escribir(cliente, '/rest/v1/criterios', 'registrar los criterios vigentes', {
        version: VERSION_CRITERIOS,
        contenido: criterios,
        vigente: true,
      })
      out += `criterios vigentes registrados (versión ${VERSION_CRITERIOS}, de criteria.yaml)\n`
    } else if (!isDeepStrictEqual(filas[0]?.['contenido'], criterios)) {
      return fallo(out, `firmar: la fila vigente de criterios (versión ${String(filas[0]?.['version'])}) no coincide con config/criteria.yaml; no se firmó nada`)
    }

    const tag = tagDelDia(o.ahora())
    await escribir(cliente, '/rest/v1/rpc/firmar_preregistro', 'llamar firmar_preregistro', {
      p_id: vigente.id,
      p_firmado_por: firmadoPor,
      p_tag_git: tag,
    })
    salidaGithub(o.env, ['ya_firmado=0', `tag=${tag}`])
    out += `pre-registro firmado por ${firmadoPor} con el tag ${tag}\n`
    return { codigo: 0, stdout: out, stderr: '' }
  } catch (e) {
    if (e instanceof ErrorCorrida) return fallo(out, `firmar: ${e.message}`)
    throw e
  }
}
