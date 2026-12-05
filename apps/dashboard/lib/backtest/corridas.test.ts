import { describe, expect, it } from 'vitest'

// RF-15 · C19 y C20. Contrato de las funciones puras (la spec no nombra las funciones):
//   rutaEnBucket(url: string | null): string | null      (bucket `backtests`, URL `<SUPABASE_URL>/storage/v1/object/authenticated/backtests/<ruta>`)
//   leerCsv(texto: string): { encabezado: string[]; filas: string[][] }
import { leerCsv, rutaEnBucket } from './corridas.ts'

describe('RF-15 · funciones puras de corridas', () => {
  it('C19 · ruta en el bucket desde csv_url y curva_url', () => {
    expect(rutaEnBucket('https://ejemplo.invalid/storage/v1/object/authenticated/backtests/base-e2-ndx-4h-base/trades.csv')).toBe('base-e2-ndx-4h-base/trades.csv')
    expect(rutaEnBucket('https://ejemplo.invalid/storage/v1/object/authenticated/otro-bucket/x.csv')).toBeNull()
    expect(rutaEnBucket('https://ejemplo.invalid/storage/v1/object/public/backtests/x.csv')).toBeNull()
    expect(rutaEnBucket('https://ejemplo.invalid/storage/v1/object/authenticated/backtests/../x.csv')).toBeNull()
    expect(rutaEnBucket(null)).toBeNull()
  })

  it('C20 · lectura del CSV de operaciones', () => {
    const r = leerCsv('trade_id,nota\n1,"con, coma"\n2,"dice ""hola"""\n')
    expect(r.encabezado).toEqual(['trade_id', 'nota'])
    expect(r.filas).toEqual([['1', 'con, coma'], ['2', 'dice "hola"']])
    const vacio = leerCsv('')
    expect(vacio.encabezado).toEqual([])
    expect(vacio.filas).toEqual([])
  })
})
