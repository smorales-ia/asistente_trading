// Carga de los eventos macro y de las opciones de los vetos para el motor (RF-07 · RN-12 · RN-13). Es lo que
// `radar-core` no puede hacer por RT-01 (leer archivos). No valida años ni toca `events/*.csv` (eso es RF-04).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ConfigSimulacion, EventoMacro } from 'radar-core'
import { ENCABEZADO_EVENTOS } from './eventos.ts'

export type OpcionesVetos = Pick<ConfigSimulacion, 'vetoMacro' | 'eventosMacro' | 'horasPreviasVeto' | 'riesgoMaxFinDeSemanaPct'>

const FECHA = /^\d{4}-\d{2}-\d{2}$/

/**
 * Lee `<dirEventos>/<e>.csv` por cada evento pedido y devuelve `{ fechaUtc, evento }` ordenado por fecha y evento.
 * Falla nombrando el archivo si falta, si el encabezado no es `date_utc,event,source_url`, si una fecha no es
 * `AAAA-MM-DD` o si no tiene filas (S9: un veto sin eventos no mediría nada).
 */
export function cargarEventosMacro(dirEventos: string, eventos: readonly string[]): EventoMacro[] {
  const out: EventoMacro[] = []
  for (const evento of eventos) {
    const nombre = `${evento}.csv`
    const ruta = join(dirEventos, nombre)
    if (!existsSync(ruta)) throw new Error(`${nombre}: no existe en ${dirEventos}`)
    const [encabezado, ...filas] = readFileSync(ruta, 'utf8')
      .split('\n')
      .map((l) => l.replace(/\r$/, ''))
      .filter((l) => l.trim() !== '')
    if (encabezado !== ENCABEZADO_EVENTOS) throw new Error(`${nombre}: encabezado distinto de «${ENCABEZADO_EVENTOS}»`)
    if (filas.length === 0) throw new Error(`${nombre}: no tiene filas`)
    filas.forEach((fila, i) => {
      const fecha = fila.split(',')[0] ?? ''
      if (!FECHA.test(fecha)) throw new Error(`${nombre}: la fila ${i + 2} trae «${fecha}», que no es AAAA-MM-DD`)
      out.push({ fechaUtc: fecha, evento })
    })
  }
  return out.sort((a, b) =>
    a.fechaUtc < b.fechaUtc ? -1 : a.fechaUtc > b.fechaUtc ? 1 : a.evento < b.evento ? -1 : a.evento > b.evento ? 1 : 0,
  )
}

function mapa(valor: unknown, clave: string): Record<string, unknown> {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) throw new Error(`params.yaml: falta el bloque ${clave}`)
  return valor as Record<string, unknown>
}

function numero(valor: unknown, clave: string): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) throw new Error(`params.yaml: ${clave} debe ser un número`)
  return valor
}

/**
 * Las cuatro opciones de los vetos para `simular`, desde `params.yaml` ya parseado. Con `vetoMacro = false` no lee
 * archivos y deja `eventosMacro = []`.
 */
export function opcionesVetos(params: Record<string, unknown>, vetoMacro: boolean, dirEventos: string): OpcionesVetos {
  const veto = mapa(params['veto_macro'], 'veto_macro')
  const finDeSemana = mapa(params['fin_de_semana'], 'fin_de_semana')
  const horasPreviasVeto = numero(veto['horas_previas'], 'veto_macro.horas_previas')
  const riesgoMaxFinDeSemanaPct = numero(finDeSemana['riesgo_max_pct'], 'fin_de_semana.riesgo_max_pct')
  const lista = veto['eventos']
  if (!Array.isArray(lista) || lista.some((e) => typeof e !== 'string')) throw new Error('params.yaml: veto_macro.eventos debe ser una lista de nombres')
  const eventosMacro = vetoMacro ? cargarEventosMacro(dirEventos, lista as string[]) : []
  return { vetoMacro, eventosMacro, horasPreviasVeto, riesgoMaxFinDeSemanaPct }
}
