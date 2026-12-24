// `pnpm backtest corrida firmar --firmado-por <cuenta>` (RF-18 · RF-02 · Spec §6.4 `firmar_preregistro`): el primer
// paso del job `automatica` de `backtest-corrida.yml`, al entrar el merge de la Tanda 1 a `dev`.
//   1. Valida el entorno y `--firmado-por` (quien mergeó, `github.actor`).
//   2. Espera el esquema del backtest (lo aplica `supabase-deploy.yml` en paralelo).
//   3. Si ya hay un pre-registro vigente firmado: no escribe nada y deja `ya_firmado=1` en GITHUB_OUTPUT (una segunda
//      entrada a `dev` no repite la corrida). Excepción (RN-25 v1.2.6): si `criteria.yaml` declara `excepciones.refirma`
//      con `reemplaza_hash` igual al hash del vigente firmado y los archivos ya tienen otro hash, llama
//      `refirmar_preregistro()` (nueva fila firmada y vigente, la anterior queda no vigente, criterios nuevos si
//      cambiaron) y deja `ya_firmado=0`: la corrida completa vuelve a correr una vez. Si el fuera de muestra ya corrió
//      con el vigente (`oos_corrido`), solo con `rejuzga_fuera_de_muestra: true` declarado (v1.2.7, ADR-014).
//   4. Si no: corre `prereg` (RF-02), carga la fila vigente de `criterios` desde `criteria.yaml` si falta (si hay una
//      distinta, falla), llama `firmar_preregistro()` por RPC con el tag `prereg-AAAA-MM-DD` (fecha UTC) y deja
//      `ya_firmado=0` y `tag=…` en GITHUB_OUTPUT. El tag lo crea y lo empuja el paso siguiente del workflow.
// La firma es irreversible (RF-02): GITHUB_OUTPUT solo recibe el tag después de que la RPC respondió bien.
import { appendFileSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'
import { ARCHIVOS, leerConfiguracion } from '../config.ts'
import { refirmaDeclarada } from '../excepciones.ts'
import { hashPrereg, sinLineaHash, type Resultado } from '../prereg.ts'
import {
  bandera,
  crearCliente,
  ErrorCorrida,
  escribir,
  escribirEsperandoRpc,
  esperarColumna,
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

interface Refirma {
  reemplazaHash: string
  hash: string
  contenidoMd: string
  criterios: Record<string, unknown>
  motivo: string
  rejuzgaFueraDeMuestra: boolean
}

/**
 * La re-firma declarada en `criteria.yaml` que aplica al vigente firmado (RN-25 v1.2.6), o `null` si no hay ninguna,
 * si declara reemplazar otro hash (ya se aplicó, o no es para este vigente) o si los archivos siguen con el hash vigente.
 */
async function refirmaPendiente(o: OpcionesCorrida, hashVigente: string | null): Promise<Refirma | null> {
  const carpeta = join(o.raiz, 'config')
  const cfg = leerConfiguracion(carpeta)
  const declarada = refirmaDeclarada(cfg.criteria)
  if (declarada === null || hashVigente === null || declarada.reemplazaHash !== hashVigente) return null
  const hash = await hashPrereg(carpeta)
  if (hash === hashVigente) return null
  return {
    reemplazaHash: declarada.reemplazaHash,
    hash,
    contenidoMd: sinLineaHash(readFileSync(join(carpeta, ARCHIVOS.prereg), 'utf8')),
    criterios: cfg.criteria,
    motivo: declarada.motivo,
    rejuzgaFueraDeMuestra: declarada.rejuzgaFueraDeMuestra,
  }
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
      const refirma = await refirmaPendiente(o, antes.canonicalHash)
      if (refirma === null) {
        salidaGithub(o.env, ['ya_firmado=1'])
        return { codigo: 0, stdout: `${YA_FIRMADO}\n`, stderr: '' }
      }
      if (antes.oosCorrido && !refirma.rejuzgaFueraDeMuestra)
        return fallo(out, 'firmar: el fuera de muestra ya corrió con el pre-registro vigente y la re-firma no declara rejuzga_fuera_de_muestra; no se re-firma (RN-25)')
      // La RPC y sus columnas las traen las migraciones 0010 y 0011, que `supabase-deploy.yml` aplica en paralelo a este
      // job: se espera la columna más nueva y, si la RPC aún responde 404 (caché de PostgREST), se reintenta.
      await esperarColumna(cliente, o.sleep, 'preregistros', 'rejuzga_oos')
      // Una re-firma lleva el hash corto en el tag: el del día ya existe (lo puso la primera firma o una re-firma
      // anterior) y dos firmas el mismo día chocaban en `git push` (corrida 51644955897, 24-dic-2026).
      const tag = `${tagDelDia(o.ahora())}-${refirma.hash.slice(0, 8)}`
      await escribirEsperandoRpc(cliente, o.sleep, '/rest/v1/rpc/refirmar_preregistro', 'llamar refirmar_preregistro', {
        p_reemplaza_hash: refirma.reemplazaHash,
        p_canonical_hash: refirma.hash,
        p_contenido_md: refirma.contenidoMd,
        p_criterios: refirma.criterios,
        p_firmado_por: firmadoPor,
        p_tag_git: tag,
        p_motivo: refirma.motivo,
        p_rejuzga_fuera_de_muestra: refirma.rejuzgaFueraDeMuestra,
      })
      salidaGithub(o.env, ['ya_firmado=0', `tag=${tag}`])
      out += `pre-registro re-firmado por ${firmadoPor} con el tag ${tag}: ${refirma.hash.slice(0, 8)}… reemplaza a ${refirma.reemplazaHash.slice(0, 8)}… (${refirma.motivo})\n`
      return { codigo: 0, stdout: out, stderr: '' }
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
