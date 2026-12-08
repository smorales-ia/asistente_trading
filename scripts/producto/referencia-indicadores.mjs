#!/usr/bin/env node
// Referencia independiente de los indicadores de radar-core (RF-01 · RN-18 · Spec §3.3).
//
//   node scripts/producto/referencia-indicadores.mjs                       escribe los 5 fixtures
//   node scripts/producto/referencia-indicadores.mjs --verificar           comprueba los del repo
//   node scripts/producto/referencia-indicadores.mjs --verificar --dir <carpeta>
//   (--dir también vale al escribir; por defecto packages/radar-core/fixtures/indicadores)
//
// Genera, por cada uno de los 5 activos de la Tanda 1, 300 velas SINTÉTICAS deterministas (semilla fija, a la escala
// del activo; la nube no baja datos de mercado: RT-12 · DE-12) y los valores esperados de sma20, ema20, ema50, ema200,
// rma14, rsi14, atr14 y bb20_2. Las fórmulas están escritas aquí aparte, vela a vela como las publica el manual de
// referencia de Pine v6 (`ta.sma`, `ta.ema`, `ta.rma`, `ta.rsi`, `ta.atr`, `ta.stdev`/`ta.bb`), con la semilla de RN-18:
// EMA y RMA sembradas con la SMA de las primeras n velas; `tr[0] = high − low`; desviación poblacional.
// No importa nada de packages/radar-core: es la referencia contra la que se prueba ese código.
// `--verificar` regenera en memoria y compara byte a byte: sale 0 si todo calza y 1 nombrando cada archivo distinto.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const DIR_POR_DEFECTO = join(RAIZ, 'packages', 'radar-core', 'fixtures', 'indicadores')
const VELAS = 300
const GENERADOR = 'scripts/producto/referencia-indicadores.mjs'

// Escala de cada activo (precio inicial, volatilidad diaria, decimales) y si cotiza los 7 días (cripto).
export const ACTIVOS = [
  { activo: 'spx', semilla: 1001, precio: 4500, vol: 0.010, decimales: 2, diario: false },
  { activo: 'ndx', semilla: 1002, precio: 15500, vol: 0.013, decimales: 2, diario: false },
  { activo: 'xauusd', semilla: 1003, precio: 1950, vol: 0.009, decimales: 2, diario: false },
  { activo: 'eurusd', semilla: 1004, precio: 1.085, vol: 0.005, decimales: 5, diario: false },
  { activo: 'btcusd', semilla: 1005, precio: 42000, vol: 0.030, decimales: 2, diario: true },
]

// ── Azar con semilla (mulberry32): solo enteros de 32 bits, igual en cualquier máquina ──────────────
function azar(semilla) {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// Normal aproximada de Irwin-Hall (12 uniformes − 6): solo sumas, sin funciones trascendentes.
const normal = (u) => { let s = 0; for (let i = 0; i < 12; i++) s += u(); return s - 6 }

function redondear(x, decimales) {
  const f = 10 ** decimales
  return Math.round(x * f) / f
}

/** 300 velas sintéticas: camino aleatorio con tramos de tendencia, gaps de apertura y mechas. */
export function velasSinteticas({ semilla, precio, vol, decimales, diario }) {
  const u = azar(semilla)
  const velas = []
  let cierre = precio
  let deriva = 0
  const dia = new Date(Date.UTC(2023, 0, 2, 21, 0, 0))
  for (let i = 0; i < VELAS; i++) {
    if (!diario) while (dia.getUTCDay() === 0 || dia.getUTCDay() === 6) dia.setUTCDate(dia.getUTCDate() + 1)
    if (i % 40 === 0) deriva = (u() - 0.5) * vol * 0.6
    const previo = cierre
    const gap = u() < 0.3 ? normal(u) * vol * 0.25 : 0
    const open = redondear(previo * (1 + gap), decimales)
    const close = redondear(open * (1 + deriva + normal(u) * vol), decimales)
    const high = Math.max(redondear(Math.max(open, close) * (1 + Math.abs(normal(u)) * vol * 0.4), decimales), open, close)
    const low = Math.min(redondear(Math.min(open, close) * (1 - Math.abs(normal(u)) * vol * 0.4), decimales), open, close)
    velas.push({ t: dia.toISOString(), open, high, low, close })
    cierre = close
    dia.setUTCDate(dia.getUTCDate() + 1)
  }
  return velas
}

// ── Fórmulas del manual de Pine v6, vela a vela ───────────────────────────────────────────────
// `serie[i - k]` es `x[k]` de Pine; `null` es `na`.
const na = (x) => x === null || x === undefined || Number.isNaN(x)

// pine_sma: suma de x[i] / y para i = 0 … y − 1; na si alguna vela de la ventana es na.
function pineSma(x, y) {
  return x.map((_, barra) => {
    if (barra < y - 1) return null
    let suma = 0
    for (let i = 0; i < y; i++) {
      const v = x[barra - i]
      if (na(v)) return null
      suma = suma + v / y
    }
    return suma
  })
}

// Media recursiva de Pine: sum := na(sum[1]) ? ta.sma(src, length) : alpha * src + (1 − alpha) * nz(sum[1]).
function pineRecursiva(src, length, alpha) {
  const semilla = pineSma(src, length)
  const out = []
  for (let barra = 0; barra < src.length; barra++) {
    const anterior = barra > 0 ? out[barra - 1] : null
    out.push(na(anterior) ? semilla[barra] : alpha * src[barra] + (1 - alpha) * anterior)
  }
  return out
}
const pineEma = (src, length) => pineRecursiva(src, length, 2 / (length + 1))
const pineRma = (src, length) => pineRecursiva(src, length, 1 / length)

// pine_rsi: u = max(x − x[1], 0), d = max(x[1] − x, 0); rs = rma(u) / rma(d); 100 − 100 / (1 + rs).
function pineRsi(x, y) {
  const u = x.map((v, b) => (b === 0 ? null : Math.max(v - x[b - 1], 0)))
  const d = x.map((v, b) => (b === 0 ? null : Math.max(x[b - 1] - v, 0)))
  const ru = pineRma(u, y)
  const rd = pineRma(d, y)
  return x.map((_, b) => {
    if (na(ru[b]) || na(rd[b])) return null
    if (rd[b] === 0) return 100
    if (ru[b] === 0) return 0
    return 100 - 100 / (1 + ru[b] / rd[b])
  })
}

// pine_atr: trueRange = na(high[1]) ? high − low : max(max(high − low, |high − close[1]|), |low − close[1]|).
function pineAtr(velas, length) {
  const tr = velas.map((v, b) =>
    b === 0
      ? v.high - v.low
      : Math.max(Math.max(v.high - v.low, Math.abs(v.high - velas[b - 1].close)), Math.abs(v.low - velas[b - 1].close)),
  )
  return pineRma(tr, length)
}

// pine_stdev (poblacional): avg = sma; suma de (src[i] − avg)²; sqrt(suma / length). ta.bb = basis ± mult × dev.
function pineBb(src, length, mult) {
  const basis = pineSma(src, length)
  const superior = []
  const inferior = []
  for (let barra = 0; barra < src.length; barra++) {
    const avg = basis[barra]
    if (na(avg)) { superior.push(null); inferior.push(null); continue }
    let suma = 0
    for (let i = 0; i < length; i++) {
      const dev = src[barra - i] - avg
      suma = suma + dev * dev
    }
    const desvio = Math.sqrt(suma / length)
    superior.push(avg + mult * desvio)
    inferior.push(avg - mult * desvio)
  }
  return { media: basis, superior, inferior }
}

/** El fixture de un activo (objeto). Falla si las velas no sirven como referencia. */
export function fixture(def) {
  const velas = velasSinteticas(def)
  const cierres = velas.map((v) => v.close)
  // RSI con rma(d) = 0 divide por cero en el manual: la ventana de semilla debe tener subidas y bajadas.
  const difs = cierres.slice(1, 15).map((c, i) => c - cierres[i])
  if (!difs.some((d) => d > 0) || !difs.some((d) => d < 0)) throw new Error(`${def.activo}: la semilla del RSI no tiene subidas y bajadas`)
  if (!velas.some((v, i) => i > 0 && v.open !== velas[i - 1].close)) throw new Error(`${def.activo}: las velas no traen ningún gap`)
  return {
    activo: def.activo,
    origen: 'sintetica',
    generador: GENERADOR,
    semilla: def.semilla,
    velas,
    esperado: {
      sma20: pineSma(cierres, 20),
      ema20: pineEma(cierres, 20),
      ema50: pineEma(cierres, 50),
      ema200: pineEma(cierres, 200),
      rma14: pineRma(cierres, 14),
      rsi14: pineRsi(cierres, 14),
      atr14: pineAtr(velas, 14),
      bb20_2: pineBb(cierres, 20, 2),
    },
  }
}

// Texto estable: una vela por línea y una serie por línea (JSON válido; `null` = na).
const serie = (s) => JSON.stringify(s.map((x) => (na(x) ? null : x)))
export function texto(fx) {
  const e = fx.esperado
  const lineas = [
    '{',
    `  "activo": ${JSON.stringify(fx.activo)},`,
    `  "origen": ${JSON.stringify(fx.origen)},`,
    `  "generador": ${JSON.stringify(fx.generador)},`,
    `  "semilla": ${JSON.stringify(fx.semilla)},`,
    '  "velas": [',
    fx.velas.map((v) => `    ${JSON.stringify(v)}`).join(',\n'),
    '  ],',
    '  "esperado": {',
    ...['sma20', 'ema20', 'ema50', 'ema200', 'rma14', 'rsi14', 'atr14'].map((k) => `    ${JSON.stringify(k)}: ${serie(e[k])},`),
    '    "bb20_2": {',
    `      "media": ${serie(e.bb20_2.media)},`,
    `      "superior": ${serie(e.bb20_2.superior)},`,
    `      "inferior": ${serie(e.bb20_2.inferior)}`,
    '    }',
    '  }',
    '}',
    '',
  ]
  return lineas.join('\n')
}

/** Compara los fixtures de `dir` con los que produce el generador; devuelve los archivos distintos o ausentes. */
export function verificar(dir) {
  const malos = []
  for (const def of ACTIVOS) {
    const ruta = join(dir, `${def.activo}.json`)
    if (!existsSync(ruta)) { malos.push(`${def.activo}.json (no existe)`); continue }
    if (readFileSync(ruta, 'utf8') !== texto(fixture(def))) malos.push(`${def.activo}.json`)
  }
  return malos
}

if (process.argv[1] && /referencia-indicadores\.mjs$/.test(process.argv[1])) {
  const args = process.argv.slice(2)
  const iDir = args.indexOf('--dir')
  if (iDir >= 0 && !args[iDir + 1]) { console.error('referencia-indicadores: falta la carpeta después de --dir'); process.exit(2) }
  const dir = iDir >= 0 ? resolve(args[iDir + 1]) : DIR_POR_DEFECTO
  if (args.includes('--verificar')) {
    const malos = verificar(dir)
    if (malos.length) {
      console.error(`referencia-indicadores: ${malos.length} fixture(s) no calzan con la referencia en ${dir}\n- ${malos.join('\n- ')}`)
      process.exit(1)
    }
    console.log(`OK · referencia-indicadores: los ${ACTIVOS.length} fixtures de ${dir} calzan con la referencia`)
  } else {
    mkdirSync(dir, { recursive: true })
    for (const def of ACTIVOS) writeFileSync(join(dir, `${def.activo}.json`), texto(fixture(def)))
    console.log(`referencia-indicadores: ${ACTIVOS.length} fixtures escritos en ${dir}`)
  }
}
