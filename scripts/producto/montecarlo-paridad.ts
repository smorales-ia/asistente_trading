// Paridad Node–Deno del Monte Carlo de radar-core (RF-08 «Listo cuando» · RNF-02 · S11).
//
//   pnpm exec deno run scripts/producto/montecarlo-paridad.ts
//
// Corre sin permisos: solo importa `packages/radar-core/src/mod.ts` y los dos JSON de `fixtures/estadistica/`.
// Calcula en Deno los mismos siete valores que el C12 de Vitest calcula en Node (`mc_dd_p95`, `mc_pf_p5` de la hoja y
// los 5 primeros de `crearAzar(20261113)`) y los compara con `===` contra `paridad.json`: si los dos calzan con el
// archivo congelado, Node y Deno dan lo mismo. Imprime `paridad montecarlo: OK` y sale 0; si no, nombra el valor y sale 1.
import { calcularMetricas, crearAzar } from '../../packages/radar-core/src/mod.ts'
import type { OperacionCerrada, SaltadaCorrida } from '../../packages/radar-core/src/mod.ts'
import hojaJson from '../../packages/radar-core/fixtures/estadistica/hoja.json' with { type: 'json' }
import paridadJson from '../../packages/radar-core/fixtures/estadistica/paridad.json' with { type: 'json' }

const hoja = hojaJson as unknown as {
  opciones: { capital_inicial: number; semilla: number; remuestreos: number }
  operaciones: OperacionCerrada[]
  saltadas: SaltadaCorrida[]
}
const paridad = paridadJson as unknown as { mc_dd_p95: number; mc_pf_p5: number; azar_primeros: number[] }

const m = calcularMetricas(hoja.operaciones, hoja.saltadas, { ...hoja.opciones, semilla: 20261113 })
const azar = crearAzar(20261113)
const calculados = [m.mc_dd_p95, m.mc_pf_p5, ...Array.from({ length: 5 }, () => azar())]
const congelados = [paridad.mc_dd_p95, paridad.mc_pf_p5, ...paridad.azar_primeros]
const nombres = ['mc_dd_p95', 'mc_pf_p5', 'azar[0]', 'azar[1]', 'azar[2]', 'azar[3]', 'azar[4]']

const distintos = nombres.filter((_, i) => congelados.length !== 7 || calculados[i] !== congelados[i])
// Una excepción sin atrapar hace que Deno salga con código 1.
if (distintos.length > 0) throw new Error(`paridad montecarlo: FALLA en ${distintos.join(', ')}`)
console.log('paridad montecarlo: OK')
