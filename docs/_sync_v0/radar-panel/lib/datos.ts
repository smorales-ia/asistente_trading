import { posicionesAbiertas, riesgoAbierto, senalesHoy } from './mock-data'
import { esperar } from './formato'
import { registrosJournal } from './journal-data'
import { construirDatosSistema, type DatosSistema } from './sistema'
import { versionesParametros, type VersionParametros } from './parametros'

export type VistaParametrosDemo = 'libre' | 'error' | undefined

/** `libre` simula que aún no publicas la versión de este mes. */
export async function obtenerVersionesParametros(vista: VistaParametrosDemo): Promise<VersionParametros[]> {
  await esperar(500)
  if (vista === 'error') throw new Error('red')
  if (vista === 'libre') return versionesParametros.slice(1)
  return versionesParametros
}
import type { Posicion, RegistroJournal, RiesgoAbierto, Senal } from './types'

export type VistaDemo = 'vacio' | 'error' | undefined
export type VistaSistemaDemo = 'sano' | 'error' | undefined

export async function obtenerSistema(vista: VistaSistemaDemo): Promise<DatosSistema> {
  await esperar(500)
  if (vista === 'error') throw new Error('red')
  return construirDatosSistema(new Date(), vista === 'sano')
}

/** Simula la lectura del día. `vista` permite revisar los estados vacío y de error. */
export async function obtenerSenalesDelDia(vista: VistaDemo): Promise<Senal[]> {
  await esperar(500)
  if (vista === 'error') throw new Error('red')
  if (vista === 'vacio') return []
  return [...senalesHoy].sort((a, b) => b.creado_en.localeCompare(a.creado_en))
}

export async function obtenerJournal(vista: VistaDemo): Promise<RegistroJournal[]> {
  await esperar(500)
  if (vista === 'error') throw new Error('red')
  if (vista === 'vacio') return []
  return registrosJournal
}

export async function obtenerPosiciones(
  vista: VistaDemo,
): Promise<{ posiciones: Posicion[]; riesgo: RiesgoAbierto }> {
  await esperar(500)
  if (vista === 'error') throw new Error('red')
  if (vista === 'vacio') {
    return { posiciones: [], riesgo: { ...riesgoAbierto, riesgo_abierto_pct: 0, apalancamiento: 0, margen_libre_pct: 100 } }
  }
  return { posiciones: posicionesAbiertas, riesgo: riesgoAbierto }
}
