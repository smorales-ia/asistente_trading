// `pnpm backtest velas` (RF-04): arma `data/velas/<activo>_<tf>.csv` de cada activo de `instruments.yaml` desde lo que
// dejó `descargar` en `data/raw/` (tabla de `origen.ts`, cierre de sesión de RN-19) y después actualiza los eventos
// macro de `events/`. Antes de escribir una sola vela revisa todo:
//   - un activo que se re-muestrea con `session_close_utc: null` (pendiente declarado) queda sin esas velas, con aviso
//     (también el diario de btcusdt, cuyo tramo Bitstamp se re-muestrea);
//   - un empalme (btcusdt, issue #32) junta sus dos tramos en la costura; si falta uno de los dos, la orden falla;
//   - una clave `session_close_utc` ausente o mal formada, un activo sin tabla de origen o sin datos de origen hacen
//     fallar la orden sin escribir nada.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CARPETA_CONFIG, leerConfiguracion } from '../config.ts'
import { escribirVelas, type Vela } from '../datos/csv.ts'
import type { Dormir } from '../datos/http.ts'
import { leerCrudo } from '../datos/leer.ts'
import type { Resultado } from '../prereg.ts'
import { EVENTOS, type OpcionesEventos } from '../eventos/eventos.ts'
import { alinearVelas } from './alinear.ts'
import { FORMA_HORA, type SesionUtc } from './horario.ts'
import { ORIGEN, type Origen, type Timeframe } from './origen.ts'

export interface OpcionesVelas {
  raiz: string
  carpetaConfig?: string
  actualizarEventos: (o: OpcionesEventos) => Promise<Resultado>
  fetch: typeof fetch
  sleep: Dormir
  ahora: () => Date
}

const TIMEFRAMES: readonly Timeframe[] = ['4h', '1d']

/** `null` = pendiente; `SesionUtc` = bien formado; un texto = el motivo por el que está mal. */
function sesionDe(activo: Record<string, unknown>): SesionUtc | null | string {
  if (!('session_close_utc' in activo)) return 'no tiene session_close_utc'
  const s = activo.session_close_utc
  if (s === null) return null
  if (typeof s !== 'object' || Array.isArray(s)) return 'session_close_utc debe ser {invierno, verano}'
  const { invierno, verano } = s as Record<string, unknown>
  for (const [k, v] of [['invierno', invierno], ['verano', verano]] as const)
    if (typeof v !== 'string' || !FORMA_HORA.test(v)) return `session_close_utc.${k} debe ser HH:MM de 00:00 a 23:59 (llegó «${String(v)}»)`
  return { invierno: invierno as string, verano: verano as string }
}

export async function ejecutarVelas(o: OpcionesVelas): Promise<Resultado> {
  let activos: Record<string, Record<string, unknown>>
  try {
    const instruments = leerConfiguracion(o.carpetaConfig ?? CARPETA_CONFIG).instruments
    const a = instruments.activos
    if (a === null || typeof a !== 'object' || Array.isArray(a)) throw new Error('instruments.yaml no tiene «activos»')
    activos = a as Record<string, Record<string, unknown>>
  } catch (e) {
    return { codigo: 1, stdout: '', stderr: `velas: no se pudo leer la configuración (${(e as Error).message})\n` }
  }

  const avisos: string[] = []
  const errores: string[] = []
  const salidas: { archivo: string; texto: string }[] = []
  for (const [id, activo] of Object.entries(activos)) {
    const tabla = ORIGEN[id]
    if (!tabla) {
      errores.push(`${id}: no está en la tabla de origen de las velas`)
      continue
    }
    const sesion = sesionDe(activo ?? {})
    for (const tf of TIMEFRAMES) {
      const origen = tabla[tf]
      if (!origen) continue
      const tramos = origen.modo === 'empalme' ? [origen.antes, origen.despues] : [origen]
      if (tramos.some((t) => t.modo === 'remuestreo')) {
        if (typeof sesion === 'string') {
          errores.push(`${id}: ${sesion}`)
          continue
        }
        if (sesion === null) {
          avisos.push(`${id}: session_close_utc pendiente (null); no se arma ${id}_${tf}.csv`)
          continue
        }
      }
      const sesionValida = sesion !== null && typeof sesion !== 'string' ? sesion : undefined
      /** Velas de un tramo, solo las que abren dentro de `dentro` (antes o desde la costura de un empalme). */
      const armar = async (t: Origen, dentro: (ms: number) => boolean): Promise<Vela[]> => {
        const crudo = (await leerCrudo(o.raiz, t)).filter((v) => dentro(Date.parse(v.ts_utc)))
        const velas = alinearVelas(crudo, {
          modo: t.modo,
          timeframe: tf,
          ...(t.modo === 'remuestreo' && sesionValida ? { sessionCloseUtc: sesionValida, timeframeFuente: t.timeframe } : {}),
        })
        return velas.filter((v) => dentro(Date.parse(v.ts_utc)))
      }
      try {
        let velas: Vela[]
        if (origen.modo === 'empalme') {
          // Empalme (issue #32): cada tramo se copia o re-muestrea por su lado y se juntan sin tocar precios ni
          // rellenar el hueco que quede en la costura.
          const costura = Date.parse(origen.costura)
          const antes = await armar(origen.antes, (ms) => ms < costura)
          const despues = await armar(origen.despues, (ms) => ms >= costura)
          velas = [...antes, ...despues]
        } else velas = await armar(origen, () => true)
        salidas.push({ archivo: `${id}_${tf}.csv`, texto: escribirVelas(velas) })
      } catch (e) {
        errores.push(`${id} ${tf}: ${(e as Error).message}`)
      }
    }
  }

  const stdoutAvisos = avisos.map((a) => `velas: aviso: ${a}\n`).join('')
  if (errores.length > 0)
    return {
      codigo: 1,
      stdout: stdoutAvisos,
      stderr: [...new Set(errores)].map((e) => `velas: ${e}\n`).join('') + 'velas: no se escribió ninguna vela\n',
    }

  const carpeta = join(o.raiz, 'data', 'velas')
  mkdirSync(carpeta, { recursive: true })
  for (const s of salidas) writeFileSync(join(carpeta, s.archivo), s.texto)

  let stdout = stdoutAvisos + `velas: ${salidas.length} archivos en data/velas/\n`
  let stderr = ''
  let codigo = 0
  for (const evento of EVENTOS) {
    const r = await o.actualizarEventos({ raiz: o.raiz, evento, fetch: o.fetch, sleep: o.sleep, ahora: o.ahora })
    stdout += r.stdout
    stderr += r.stderr
    if (r.codigo !== 0) codigo = r.codigo
  }
  return { codigo, stdout, stderr }
}
