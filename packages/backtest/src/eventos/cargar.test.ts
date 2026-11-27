import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cargarEventosMacro, opcionesVetos } from './cargar.ts'

// RF-07 · C13 y C14 (carga de events/*.csv y opciones de los vetos desde params.yaml).
// Contrato de la API que fija este test (la spec fija nombres y resultados; aquí además que son síncronas):
//   cargarEventosMacro(dirEventos: string, eventos: string[]): { fechaUtc: string; evento: string }[]
//   opcionesVetos(params, vetoMacro: boolean, dirEventos: string): { vetoMacro; eventosMacro; horasPreviasVeto; riesgoMaxFinDeSemanaPct }
//   `params` es el params.yaml ya parseado (claves en snake_case: veto_macro.horas_previas, veto_macro.eventos,
//   fin_de_semana.riesgo_max_pct). Datos inventados en carpetas temporales; sin red.
const ENC = 'date_utc,event,source_url'
const URL = 'https://www.federalreserve.gov/ejemplo'
const fila = (fecha: string, evento: string): string => `${fecha},${evento} ejemplo,${URL}`

function carpeta(archivos: Record<string, string[]>): string {
  const dir = mkdtempSync(join(tmpdir(), 'rf07-eventos-'))
  for (const [nombre, lineas] of Object.entries(archivos)) writeFileSync(join(dir, nombre), lineas.join('\n') + '\n')
  return dir
}
const completos = (): Record<string, string[]> => ({
  'fomc.csv': [ENC, fila('2024-03-20', 'FOMC'), fila('2024-01-31', 'FOMC')],
  'cpi.csv': [ENC, fila('2024-03-12', 'CPI')],
  'nfp.csv': [ENC, fila('2024-03-08', 'NFP')],
})
const EVENTOS = ['fomc', 'cpi', 'nfp']
const ESPERADO = [
  { fechaUtc: '2024-01-31', evento: 'fomc' },
  { fechaUtc: '2024-03-08', evento: 'nfp' },
  { fechaUtc: '2024-03-12', evento: 'cpi' },
  { fechaUtc: '2024-03-20', evento: 'fomc' },
]
const PARAMS = {
  veto_macro: { horas_previas: 24, eventos: ['fomc', 'cpi', 'nfp'], variantes: [true, false] },
  fin_de_semana: { riesgo_max_pct: 2 },
}

describe('RF-07 · carga de eventos macro', () => {
  it('C13 · carga los eventos macro y falla nombrando el archivo', () => {
    expect(cargarEventosMacro(carpeta(completos()), EVENTOS)).toEqual(ESPERADO)

    const sinNfp = completos()
    delete sinNfp['nfp.csv']
    expect(() => cargarEventosMacro(carpeta(sinNfp), EVENTOS)).toThrow(/nfp\.csv/)

    const soloEncabezado = { ...completos(), 'nfp.csv': [ENC] }
    expect(() => cargarEventosMacro(carpeta(soloEncabezado), EVENTOS)).toThrow(/nfp\.csv/)

    const encabezadoMalo = { ...completos(), 'nfp.csv': ['date,event,source_url', fila('2024-03-08', 'NFP')] }
    expect(() => cargarEventosMacro(carpeta(encabezadoMalo), EVENTOS)).toThrow(/nfp\.csv/)

    const fechaMala = { ...completos(), 'nfp.csv': [ENC, fila('2024-3-8', 'NFP')] }
    expect(() => cargarEventosMacro(carpeta(fechaMala), EVENTOS)).toThrow(/nfp\.csv/)
  })

  it('C14 · opciones de los vetos desde params.yaml', () => {
    const dir = carpeta(completos())
    const con = opcionesVetos(PARAMS, true, dir)
    expect(con.vetoMacro).toBe(true)
    expect(con.horasPreviasVeto).toBe(24)
    expect(con.riesgoMaxFinDeSemanaPct).toBe(2)
    expect(con.eventosMacro).toEqual(ESPERADO)

    // sin veto no lee archivos: la carpeta puede no existir
    const inexistente = join(mkdtempSync(join(tmpdir(), 'rf07-vacio-')), 'no-existe')
    const sin = opcionesVetos(PARAMS, false, inexistente)
    expect(sin.vetoMacro).toBe(false)
    expect(sin.eventosMacro).toEqual([])
    expect(sin.horasPreviasVeto).toBe(24)
    expect(sin.riesgoMaxFinDeSemanaPct).toBe(2)
    // gemelo de presencia: con veto y una carpeta que no existe sí falla
    expect(() => opcionesVetos(PARAMS, true, inexistente)).toThrow()
  })
})

