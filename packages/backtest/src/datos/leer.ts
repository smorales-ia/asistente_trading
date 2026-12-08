// Lector de `data/raw/` para RF-04 (RF-03 C24 · S8): las velas de una fuente + símbolo + timeframe, a través del
// manifiesto, en orden ascendente de `ts_utc`. No vuelve a verificar el sha256 (lo hace `verificar-datos` antes).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isoUtc, leerVelas, type Vela } from './csv.ts'
import { ordenarUnicas } from './fuentes.ts'
import { carpetaSerie, leerManifiesto, RUTA_MANIFIESTO } from './manifiesto.ts'

export interface Serie {
  fuente: string
  simbolo: string
  timeframe: string
}

export async function leerCrudo(raiz: string, serie: Serie): Promise<Vela[]> {
  const nombre = `${serie.fuente} ${serie.simbolo} ${serie.timeframe}`
  const manifiesto = leerManifiesto(raiz)
  if (manifiesto === null) throw new Error(`sin datos de ${nombre}: no hay ${RUTA_MANIFIESTO}`)
  const carpeta = carpetaSerie(serie.fuente, serie.simbolo, serie.timeframe)
  const entradas = manifiesto.filter((e) => e.path.startsWith(carpeta))
  if (entradas.length === 0) throw new Error(`sin datos de ${nombre} en ${RUTA_MANIFIESTO}`)
  const velas = entradas.flatMap((e) =>
    leerVelas(readFileSync(join(raiz, e.path), 'utf8'), e.path).map((v) => {
      const ms = Date.parse(v.ts_utc)
      if (!Number.isFinite(ms)) throw new Error(`${e.path}: ts_utc inválido «${v.ts_utc}»`)
      return { ...v, ts_utc: isoUtc(ms) }
    }),
  )
  return ordenarUnicas(velas, (v) => v.ts_utc)
}
