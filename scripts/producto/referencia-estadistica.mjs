#!/usr/bin/env node
// Referencia independiente de la estadística de radar-core (RF-08 · RN-27 · Spec §3.3 «hoja de cálculo congelada»).
//
//   node scripts/producto/referencia-estadistica.mjs                        escribe la hoja
//   node scripts/producto/referencia-estadistica.mjs --verificar            comprueba la del repo
//   node scripts/producto/referencia-estadistica.mjs [--verificar] --salida <archivo>
//   (por defecto packages/radar-core/fixtures/estadistica/hoja.json)
//
// No hay programa de hoja de cálculo en la nube de la fábrica (S10): la «hoja» es un JSON con operaciones INVENTADAS
// (semilla fija propia) y las cifras que dan las fórmulas de hoja de cálculo escritas aquí aparte, celda a celda:
// SUMA, PROMEDIO, DESVEST.M, RAIZ, MAX, MIN, CONTAR.SI y PERCENTIL.INC, con las reglas S1–S9 de la spec de RF-08.
// No importa nada de packages/radar-core: es la referencia contra la que se prueba ese código.
// `--verificar` regenera en memoria y compara byte a byte: sale 0 si calza y 1 si no.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SALIDA_POR_DEFECTO = join(RAIZ, 'packages', 'radar-core', 'fixtures', 'estadistica', 'hoja.json')
const GENERADOR = 'scripts/producto/referencia-estadistica.mjs'

// Opciones de la corrida (los valores de params.yaml: capital base RN-01, semilla y remuestreos RF-08).
const OPCIONES = { capital_inicial: 5000, semilla: 20261113, remuestreos: 1000 }
const SEMILLA_OPERACIONES = 8029
const OPERACIONES = 72

// ── Azar con semilla (mulberry32, S1): solo enteros de 32 bits ─────────────────────────────────────
function mulberry32(semilla) {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── Fórmulas de hoja de cálculo ────────────────────────────────────────────────────────────────────
const SUMA = (rango) => rango.reduce((s, x) => s + x, 0)
const PROMEDIO = (rango) => SUMA(rango) / rango.length
const RAIZ_ = (x) => Math.sqrt(x)
function DESVEST_M(rango) {
  const m = PROMEDIO(rango)
  return RAIZ_(SUMA(rango.map((x) => (x - m) * (x - m))) / (rango.length - 1))
}
const MAX = (rango) => rango.reduce((m, x) => (x > m ? x : m), -Infinity)
const MIN = (rango) => rango.reduce((m, x) => (x < m ? x : m), Infinity)
const CONTAR_SI = (rango, prueba) => rango.filter(prueba).length
const SUMAR_SI = (rango, prueba) => SUMA(rango.filter(prueba))
function PERCENTIL_INC(rango, p) {
  const x = [...rango].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const h = (x.length - 1) * p
  const k = Math.floor(h)
  const frac = h - k
  if (frac === 0 || x[k + 1] === x[k]) return x[k]
  return x[k] + frac * (x[k + 1] - x[k])
}

// ── Operaciones inventadas: 72 salidas entre 2022 y 2025, con escalones de riesgo, costos y financiación ──
const redondear = (x, d) => Math.round(x * 10 ** d) / 10 ** d
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z')

function inventar() {
  const u = mulberry32(SEMILLA_OPERACIONES)
  const operaciones = []
  let t = Date.UTC(2022, 0, 4, 21, 0, 0)
  for (let i = 0; i < OPERACIONES; i++) {
    t += (3 + Math.floor(u() * 22)) * 86_400_000
    const horas = Math.floor(u() * 4) === 0 ? 4 * (1 + Math.floor(u() * 5)) : 0
    const dias = 1 + Math.floor(u() * 14)
    const llenado = t
    const salida = llenado + dias * 86_400_000 + horas * 3_600_000
    t = salida
    const riesgo = [50, 50, 50, 37.5, 25][Math.floor(u() * 5)]
    const sorteo = u()
    let r
    if (i === 17 || i === 51) r = 0
    else if (sorteo < 0.38) r = redondear(1.2 + u() * 1.6, 2)
    else if (sorteo < 0.5) r = redondear(0.1 + u() * 0.9, 2)
    else r = -redondear(0.7 + u() * 0.45, 2)
    const resultado = redondear(r * riesgo, 2)
    const costos = redondear(riesgo * (0.05 + u() * 0.1), 2)
    const financiacion = redondear((u() - 0.3) * dias * 0.6, 2)
    operaciones.push({
      llenado: iso(llenado),
      salida: iso(salida),
      resultado_usd: resultado,
      r_neto: redondear(resultado / riesgo, 6),
      costos_usd: costos,
      financiacion_usd: financiacion,
      riesgo_usd: riesgo,
    })
  }
  const saltadas = [
    { activo: 'xauusd', tiempoCierreUtc: '2022-03-08T22:00:00Z', motivo: 'riesgo_fuera_de_rango' },
    { activo: 'eurusd', tiempoCierreUtc: '2022-11-15T22:00:00Z', motivo: 'margen' },
    { activo: 'ndx', tiempoCierreUtc: '2023-05-02T21:00:00Z', motivo: 'cluster_risk_on' },
    { activo: 'spx', tiempoCierreUtc: '2024-02-13T22:00:00Z', motivo: 'riesgo_fuera_de_rango' },
    { activo: 'btcusdt', tiempoCierreUtc: '2025-01-21T00:00:00Z', motivo: 'max_posiciones' },
  ]
  return { operaciones, saltadas }
}

// ── Reglas S3–S9 con las fórmulas de arriba ────────────────────────────────────────────────────────
/** Columna de capital cerrado y drawdown en % de cada fila (S5). */
function drawdownMax(resultados, capitalInicial) {
  let capital = capitalInicial
  let pico = capitalInicial
  let dd = 0
  for (const r of resultados) {
    capital += r
    pico = capital > pico ? capital : pico
    const fila = ((pico - capital) / pico) * 100
    dd = fila > dd ? fila : dd
  }
  return dd
}
function pfConInfinito(resultados) {
  const perdido = -SUMAR_SI(resultados, (x) => x < 0)
  return perdido === 0 ? Infinity : SUMAR_SI(resultados, (x) => x > 0) / perdido
}

function esperado(operaciones, saltadas, { capital_inicial, semilla, remuestreos }) {
  const n = operaciones.length
  const res = operaciones.map((o) => o.resultado_usd)
  const rn = operaciones.map((o) => o.r_neto)
  const nGan = CONTAR_SI(res, (x) => x > 0)
  const nPer = CONTAR_SI(res, (x) => x < 0)
  const ganado = SUMAR_SI(res, (x) => x > 0)
  const perdido = -SUMAR_SI(res, (x) => x < 0)
  const neto = SUMA(res)

  const porAnio = {}
  const base = {}
  let capital = capital_inicial
  for (const o of operaciones) {
    const anio = o.salida.slice(0, 4)
    if (!(anio in base)) {
      base[anio] = capital
      porAnio[anio] = 0
    }
    porAnio[anio] += o.resultado_usd
    capital += o.resultado_usd
  }
  for (const anio of Object.keys(porAnio)) porAnio[anio] = (porAnio[anio] / base[anio]) * 100

  let racha = 0
  let rachaMax = 0
  for (const r of res) {
    racha = r < 0 ? racha + 1 : 0
    rachaMax = racha > rachaMax ? racha : rachaMax
  }

  const sd = DESVEST_M(rn)
  const spread = PROMEDIO(operaciones.map((o) => o.costos_usd / o.riesgo_usd))
  const financiacion = PROMEDIO(operaciones.map((o) => o.financiacion_usd / o.riesgo_usd))

  // Monte Carlo (S9): permutaciones Fisher–Yates y bootstrap, cada uno con su generador.
  const azarDd = mulberry32(semilla)
  const dds = []
  for (let k = 0; k < remuestreos; k++) {
    const p = res.slice()
    for (let i = n - 1; i >= 1; i--) {
      const j = Math.floor(azarDd() * (i + 1))
      ;[p[i], p[j]] = [p[j], p[i]]
    }
    dds.push(drawdownMax(p, capital_inicial))
  }
  const azarPf = mulberry32(semilla)
  const pfs = []
  for (let k = 0; k < remuestreos; k++) {
    const m = []
    for (let i = 0; i < n; i++) m.push(res[Math.floor(azarPf() * n)])
    pfs.push(pfConInfinito(m))
  }
  const pf5 = PERCENTIL_INC(pfs, 0.05)
  const anios = Object.values(porAnio)

  return {
    operaciones: n,
    saltadas_por_tamano: CONTAR_SI(saltadas, (s) => s.motivo === 'riesgo_fuera_de_rango' || s.motivo === 'margen'),
    profit_factor: nPer > 0 ? ganado / perdido : null,
    retorno_neto_pct: (neto / capital_inicial) * 100,
    drawdown_max_pct: drawdownMax(res, capital_inicial),
    acierto_pct: (nGan / n) * 100,
    ratio_promedio: nGan > 0 && nPer > 0 ? ganado / nGan / (perdido / nPer) : null,
    expectativa_r: PROMEDIO(rn),
    t_stat: sd > 0 ? PROMEDIO(rn) / (sd / RAIZ_(n)) : null,
    peor_anio_pct: MIN(anios),
    mayor_ganadora_pct: neto > 0 ? (MAX(res) / neto) * 100 : null,
    racha_perdedora: rachaMax,
    costo_promedio_r: spread + financiacion,
    costo_promedio_r_spread: spread,
    costo_promedio_r_financiacion: financiacion,
    dias_promedio: PROMEDIO(operaciones.map((o) => (Date.parse(o.salida) - Date.parse(o.llenado)) / 86_400_000)),
    mc_dd_p95: PERCENTIL_INC(dds, 0.95),
    mc_pf_p5: Number.isFinite(pf5) ? pf5 : null,
    retorno_por_anio: porAnio,
  }
}

/** Texto de la hoja: una operación por línea, para que el diff se lea. */
export function hoja() {
  const { operaciones, saltadas } = inventar()
  const azar = mulberry32(OPCIONES.semilla)
  const azarPrimeros = Array.from({ length: 5 }, () => azar())
  const e = esperado(operaciones, saltadas, OPCIONES)
  const lista = (xs) => `[\n${xs.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]`
  return [
    '{',
    `  "generador": ${JSON.stringify(GENERADOR)},`,
    `  "nota": ${JSON.stringify('RF-08 · hoja congelada: operaciones inventadas (semilla propia) y cifras con fórmulas de hoja de cálculo (SUMA, PROMEDIO, DESVEST.M, RAIZ, PERCENTIL.INC) y las reglas S1–S9. No editar a mano: se regenera con el generador.')},`,
    `  "opciones": ${JSON.stringify(OPCIONES)},`,
    `  "operaciones": ${lista(operaciones)},`,
    `  "saltadas": ${lista(saltadas)},`,
    `  "azar_primeros": ${JSON.stringify(azarPrimeros)},`,
    `  "esperado": ${JSON.stringify(e, null, 2).replace(/\n/g, '\n  ')}`,
    '}',
    '',
  ].join('\n')
}

if (process.argv[1] && /referencia-estadistica\.mjs$/.test(process.argv[1])) {
  const args = process.argv.slice(2)
  const i = args.indexOf('--salida')
  const ruta = i >= 0 && args[i + 1] ? resolve(args[i + 1]) : SALIDA_POR_DEFECTO
  const texto = hoja()
  if (args.includes('--verificar')) {
    const actual = existsSync(ruta) ? readFileSync(ruta, 'utf8') : null
    if (actual !== texto) {
      console.error(`referencia-estadistica: ${ruta} no es la hoja que produce ${GENERADOR}`)
      process.exit(1)
    }
    console.log(`referencia-estadistica: OK (${ruta})`)
    process.exit(0)
  }
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, texto)
  console.log(`referencia-estadistica: escrita ${ruta}`)
}
