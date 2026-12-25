import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { reunirDatos } from './datos.ts'

// RF-13 · C3 y C4.
// Contrato de la API que fija este test (la spec no nombra las funciones):
//   reunirDatos({ results, estrategia, agrupar, pfPorCombinacion }) => Datos   (síncrona o promesa)
//     agrupar(codigos: string[], results: string) => métricas agrupadas
//     pfPorCombinacion(carpeta: string) => Record<'<activo>-<tf>', number | null>
//   Datos = {
//     estrategia: 'E1' | 'E2' | 'E3',
//     diseno: { codigo, metrics } | null,                       // la corrida `veto` elegida
//     pfPorCombinacion: Record<string, number | null> | null,
//     robustez: { codigo, metrics }[],                          // ordenadas por codigo
//     noVistos: { corridas: { codigo, metrics }[], agrupado: métricas | null },
//     portafolio: { codigo, metrics } | null,
//     prueba: { corridas: { codigo, metrics }[], agrupado: métricas | null },
//   }
type Estr = 'E1' | 'E2' | 'E3'

function escribir(results: string, codigo: string, e: Estr, periodo: string, extra: Record<string, unknown> = {}): void {
  mkdirSync(join(results, codigo), { recursive: true })
  const metrics = { codigo, estrategia_id: e, activo_id: 'agrupado', timeframe: 'agrupado', periodo, variante: 'x', params_hash: 'a'.repeat(64), ...extra }
  writeFileSync(join(results, codigo, 'metrics.json'), JSON.stringify(metrics))
}

/** `results/` de C3. Las carpetas se crean en orden inverso al alfabético para probar el orden por codigo. */
function crearResults(): string {
  const results = join(mkdtempSync(join(tmpdir(), 'informe-datos-')), 'results')
  mkdirSync(results)
  writeFileSync(join(results, 'summary.csv'), 'codigo\n')
  escribir(results, 'veto-e1-agrupado-agrupado-con', 'E1', 'veto', { veto_macro: true, profit_factor: 1.3 })
  escribir(results, 'veto-e1-agrupado-agrupado-sin', 'E1', 'veto', { veto_macro: false, profit_factor: 1.35 })
  escribir(results, 'veto-e2-agrupado-agrupado-con', 'E2', 'veto', { veto_macro: true, profit_factor: 1.3 })
  escribir(results, 'veto-e2-agrupado-agrupado-sin', 'E2', 'veto', { veto_macro: false, profit_factor: 1.3 })
  for (const e of ['E1', 'E3'] as const) {
    const m = e.toLowerCase()
    escribir(results, `prueba-${m}-ndx-1d-be_1r`, e, 'prueba')
    escribir(results, `prueba-${m}-spx-1d-be_1r`, e, 'prueba')
    escribir(results, `portafolio-${m}-agrupado-agrupado-be_1r`, e, 'portafolio')
    escribir(results, `no_vistos-${m}-usdjpy-1d-be_1r`, e, 'no_visto')
    escribir(results, `no_vistos-${m}-dax-1d-be_1r`, e, 'no_visto')
    escribir(results, `robustez-${m}-spx-1d-r2`, e, 'robustez')
    escribir(results, `robustez-${m}-spx-1d-r1`, e, 'robustez')
    escribir(results, `gestion-${m}-agrupado-agrupado-be_1r`, e, 'gestion')
    escribir(results, `diseno-${m}-spx-1d-base`, e, 'diseno')
  }
  return results
}

const MARCA_NV = { profit_factor: 1.11 }
const MARCA_PR = { profit_factor: 1.22 }

function dobles() {
  const agrupar = vi.fn((codigos: readonly string[], _results: string) => (codigos.some((c) => c.startsWith('no_vistos')) ? MARCA_NV : MARCA_PR))
  const pfPorCombinacion = vi.fn((_carpeta: string) => ({ 'spx-1d': 1.2 }) as Record<string, number | null>)
  return { agrupar, pfPorCombinacion }
}

const codigos = (corridas: readonly { codigo: string }[]): string[] => corridas.map((c) => c.codigo)

describe('informe · reunirDatos', () => {
  it('C3 · elige el diseño agrupado y separa las secciones', async () => {
    const results = crearResults()
    const d = dobles()
    const e1 = await reunirDatos({ results, estrategia: 'E1', ...d })
    const e2 = await reunirDatos({ results, estrategia: 'E2', ...d })
    expect(e1.diseno?.codigo).toBe('veto-e1-agrupado-agrupado-sin')
    expect(e2.diseno?.codigo).toBe('veto-e2-agrupado-agrupado-con')
    expect(e1.diseno?.metrics['profit_factor']).toBe(1.35)
    expect(codigos(e1.robustez)).toEqual(['robustez-e1-spx-1d-r1', 'robustez-e1-spx-1d-r2'])
    expect(codigos(e1.noVistos.corridas)).toEqual(['no_vistos-e1-dax-1d-be_1r', 'no_vistos-e1-usdjpy-1d-be_1r'])
    expect(e1.portafolio?.codigo).toBe('portafolio-e1-agrupado-agrupado-be_1r')
    expect(codigos(e1.prueba.corridas)).toEqual(['prueba-e1-ndx-1d-be_1r', 'prueba-e1-spx-1d-be_1r'])
    const todas = [e1.diseno, e1.portafolio, ...e1.robustez, ...e1.noVistos.corridas, ...e1.prueba.corridas].map((c) => c?.codigo ?? '')
    for (const c of todas) {
      expect(c).not.toMatch(/^(diseno|gestion|sesgo)-/)
      expect(c).not.toMatch(/-e3-/)
    }
    expect(todas.some((c) => c.startsWith('veto-e1'))).toBe(true)
  })

  it('C4b · si el bloque trae su corrida agrupada, esa es «agrupado» (RN-29 v1.2.7) y no se suma', async () => {
    const results = crearResults()
    const AGRUPADA = { operaciones: 50, profit_factor: 1.59 }
    escribir(results, 'prueba-e1-agrupado-agrupado-be_1r', 'E1', 'prueba', AGRUPADA)
    const { agrupar, pfPorCombinacion } = dobles()
    const e1 = reunirDatos({ results, estrategia: 'E1', agrupar, pfPorCombinacion })
    expect(codigos(e1.prueba.corridas)).toEqual(['prueba-e1-agrupado-agrupado-be_1r', 'prueba-e1-ndx-1d-be_1r', 'prueba-e1-spx-1d-be_1r'])
    expect(e1.prueba.agrupado).toMatchObject(AGRUPADA)
    // agrupar no se llama para prueba (sí para no vistos, que no trae corrida agrupada)
    for (const llamada of agrupar.mock.calls) expect(llamada[0].some((c: string) => c.startsWith('prueba'))).toBe(false)
    expect(e1.noVistos.agrupado).toBe(MARCA_NV)
  })

  it('C4 · agrupa no vistos y fuera de muestra', async () => {
    const results = crearResults()
    const d = dobles()
    const e1 = await reunirDatos({ results, estrategia: 'E1', ...d })
    expect(d.pfPorCombinacion).toHaveBeenCalledTimes(1)
    expect(d.pfPorCombinacion.mock.calls[0]?.[0]).toBe(join(results, 'veto-e1-agrupado-agrupado-sin'))
    expect(e1.pfPorCombinacion).toEqual({ 'spx-1d': 1.2 })
    expect(d.agrupar).toHaveBeenCalledTimes(2)
    const llamados = d.agrupar.mock.calls.map((c) => [...c[0]])
    expect(llamados).toContainEqual(['no_vistos-e1-dax-1d-be_1r', 'no_vistos-e1-usdjpy-1d-be_1r'])
    expect(llamados).toContainEqual(['prueba-e1-ndx-1d-be_1r', 'prueba-e1-spx-1d-be_1r'])
    expect(e1.noVistos.agrupado).toBe(MARCA_NV)
    expect(e1.prueba.agrupado).toBe(MARCA_PR)

    // E2 sin no vistos ni prueba: agrupar no se llama y quedan en null
    const d2 = dobles()
    const e2 = await reunirDatos({ results, estrategia: 'E2', ...d2 })
    expect(d2.agrupar).not.toHaveBeenCalled()
    expect(e2.noVistos.agrupado).toBeNull()
    expect(e2.prueba.agrupado).toBeNull()

    // E3 sin corridas veto: diseño null y pfPorCombinacion no se llama
    const d3 = dobles()
    const e3 = await reunirDatos({ results, estrategia: 'E3', ...d3 })
    expect(e3.diseno).toBeNull()
    expect(e3.pfPorCombinacion).toBeNull()
    expect(d3.pfPorCombinacion).not.toHaveBeenCalled()
  })
})
