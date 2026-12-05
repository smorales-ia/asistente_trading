// Lector de la configuración pre-registrada del backtest (RF-02 · RN-25): los tres yaml y `prereg.md` de una carpeta
// (por defecto `config/` de este paquete). Solo lee y parsea; los valores los fija el pre-registro, no este código.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

/** Carpeta `config/` del paquete backtest. */
export const CARPETA_CONFIG = join(dirname(fileURLToPath(import.meta.url)), '..', 'config')

export const ARCHIVOS = {
  params: 'params.yaml',
  criteria: 'criteria.yaml',
  instruments: 'instruments.yaml',
  prereg: 'prereg.md',
} as const

export type Yaml = Record<string, unknown>

export interface Configuracion {
  params: Yaml
  criteria: Yaml
  instruments: Yaml
  /** Texto completo de `prereg.md`. */
  prereg: string
}

function leerYaml(carpeta: string, archivo: string): Yaml {
  const valor: unknown = parse(readFileSync(join(carpeta, archivo), 'utf8'))
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor))
    throw new Error(`${archivo}: se esperaba un mapa de claves en la raíz`)
  return valor as Yaml
}

/** Lee y parsea `params.yaml`, `criteria.yaml`, `instruments.yaml` y `prereg.md` de `carpeta`. */
export function leerConfiguracion(carpeta: string = CARPETA_CONFIG): Configuracion {
  return {
    params: leerYaml(carpeta, ARCHIVOS.params),
    criteria: leerYaml(carpeta, ARCHIVOS.criteria),
    instruments: leerYaml(carpeta, ARCHIVOS.instruments),
    prereg: readFileSync(join(carpeta, ARCHIVOS.prereg), 'utf8'),
  }
}
