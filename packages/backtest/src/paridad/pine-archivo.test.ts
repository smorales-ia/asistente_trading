import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { leerConfiguracion } from '../config.ts'

// RF-30 · C1 a C5: `pine/e5_radar.pine` se verifica como texto (no hay intérprete de Pine en la nube ni en el CI).
const AQUI = dirname(fileURLToPath(import.meta.url))
const RUTA_PINE = join(AQUI, '..', '..', '..', '..', 'pine', 'e5_radar.pine')

/** Se lee dentro de cada caso: sin el archivo, falla el criterio y no la carga de la suite. */
const leer = (): string => readFileSync(RUTA_PINE, 'utf8').replace(/\r/g, '')

/** «Texto normalizado» de la spec: sin espacios y con `"` en vez de `'`. */
const normalizar = (texto: string): string => texto.replace(/\s+/g, '').replace(/'/g, '"')

/** El archivo sin comentarios `//`, respetando las cadenas. */
function sinComentarios(texto: string): string {
  return texto.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\/\/[^\n]*/g, (_, cadena: string | undefined) => cadena ?? '')
}

/** Argumentos de primer nivel de cada llamada `nombre(…)` del código. */
function llamadas(codigo: string, nombre: string): string[][] {
  const inicio = new RegExp(`(?<![\\w.])${nombre.replace(/\./g, '\\.')}\\s*\\(`, 'g')
  return [...codigo.matchAll(inicio)].map((m) => {
    const args: string[] = []
    let actual = ''
    let nivel = 0
    let comilla = ''
    for (let i = (m.index ?? 0) + m[0].length; i < codigo.length; i++) {
      const c = codigo[i] as string
      if (comilla) {
        actual += c
        if (c === '\\') actual += codigo[++i] ?? ''
        else if (c === comilla) comilla = ''
        continue
      }
      if (c === '"' || c === "'") comilla = c
      else if (c === '(' || c === '[') nivel++
      else if (c === ')' || c === ']') {
        if (nivel === 0) break
        nivel--
      } else if (c === ',' && nivel === 0) {
        args.push(actual.trim())
        actual = ''
        continue
      }
      actual += c
    }
    args.push(actual.trim())
    return args
  })
}

const CLAVES = ['v', 's', 'sym', 't', 'c', 'ema20', 'ema50', 'ema200', 'rsi14', 'atr14', 'hi', 'lo', 'k']

describe('pine/e5_radar.pine', () => {
  it('C1 · Pine v6, strategy sin cálculo por tick y prohibiciones de RT-06', () => {
    const texto = leer()
    expect(texto.split('\n').find((l) => l.trim() !== '')?.trim()).toBe('//@version=6')
    expect(llamadas(sinComentarios(texto), 'strategy')).toHaveLength(1)
    expect(normalizar(texto)).toContain('calc_on_every_tick=false')
    for (const prohibido of ['percent_of_equity', 'request.security', '{{', 'strategy.entry', 'strategy.order', 'strategy.exit', 'strategy.close'])
      expect(texto, prohibido).not.toContain(prohibido)
  })

  it('C2 · indicadores de Pine y regla de E5 con la ventana de params.yaml', () => {
    const texto = leer()
    const plano = normalizar(texto)
    for (const ind of ['ta.ema(close,20)', 'ta.ema(close,50)', 'ta.ema(close,200)', 'ta.rsi(close,14)', 'ta.atr(14)'])
      expect(plano).toContain(ind)

    const ventana = (leerConfiguracion().params['e5'] as { ventana_velas: Record<'1d' | '4h', number> }).ventana_velas
    const definicion = sinComentarios(texto)
      .split('\n')
      .find((l) => /^\s*(?:var\s+)?(?:int\s+)?ventana\s*=(?!=)/.test(l))
    expect(definicion, 'la línea que define `ventana`').toBeDefined()
    const linea = normalizar(definicion ?? '')
    expect(linea).toContain('timeframe.isdaily')
    expect(linea).toContain('timeframe.period=="240"')
    expect(linea).toMatch(new RegExp(`(?<!\\d)${ventana['1d']}(?!\\d)`))
    expect(linea).toMatch(new RegExp(`(?<!\\d)${ventana['4h']}(?!\\d)`))
    expect(plano).toContain('runtime.error(')

    for (const regla of ['techo=ta.highest(high,ventana)[1]', 'piso=ta.lowest(low,ventana)[1]', 'close>techo', 'close<piso'])
      expect(plano).toContain(regla)
  })

  it('C3 · hi y lo según la señal (contrato con RF-23 S1)', () => {
    const plano = normalizar(sinComentarios(leer()))
    expect(plano).toContain('hi=s=="corto"?piso:high')
    expect(plano).toContain('lo=s=="largo"?techo:low')
  })

  it('C4 · aviso JSON al cierre confirmado con los 13 campos de RF-30', () => {
    const codigo = sinComentarios(leer())
    expect(codigo).toContain('barstate.isconfirmed')
    const avisos = llamadas(codigo, 'alert')
    expect(avisos.map((a) => (a[1] ?? '').replace(/\s+/g, '').replace(/^freq=/, ''))).toContain('alert.freq_once_per_bar_close')

    const formatos = llamadas(codigo, 'str.format')
    expect(formatos.length, 'llamadas a str.format(').toBeGreaterThan(0)
    // La plantilla del aviso es la que trae la clave `sym`.
    const plantilla = formatos.map((a) => a[0] ?? '').find((p) => /\\?"sym\\?":/.test(p)) ?? ''
    const posiciones = CLAVES.map((k) => plantilla.search(new RegExp(`\\\\?"${k}\\\\?":`)))
    CLAVES.forEach((k, i) => expect(posiciones[i], `clave ${k} en la plantilla`).toBeGreaterThanOrEqual(0))
    expect(posiciones, 'las 13 claves en el orden de RF-30').toStrictEqual([...posiciones].sort((a, b) => a - b))
    expect(plantilla.match(/,number,#/g)?.length ?? 0).toBeGreaterThanOrEqual(9)

    expect(codigo).toContain('syminfo.ticker')
    expect(codigo).toContain('time_close')
    expect(codigo).not.toContain('syminfo.tickerid')
  })

  it('C5 · el secreto es un input vacío y el export no lo imprime', () => {
    const texto = leer()
    const codigo = sinComentarios(texto)
    expect(normalizar(codigo)).toContain('clave=input.string("",')
    const aviso = llamadas(codigo, 'str.format').find((a) => /\\?"k\\?":/.test(a[0] ?? ''))
    expect(aviso, 'el str.format( del aviso').toBeDefined()
    expect(aviso?.slice(1)).toContain('clave')
    expect(texto).not.toContain('TV_SECRET')

    const titulos = llamadas(codigo, 'plot').map((a) => {
      const titulo = a.find((x) => /^title\s*=/.test(x))?.replace(/^title\s*=\s*/, '') ?? a[1] ?? ''
      return titulo.replace(/'/g, '"')
    })
    for (const t of ['t', 'ema20', 'ema50', 'ema200', 'rsi14', 'atr14', 'senal', 'hi', 'lo']) expect(titulos).toContain(`"${t}"`)

    const registros = llamadas(codigo, 'log.info')
    expect(registros.length, 'llamadas a log.info(').toBeGreaterThan(0)
    for (const linea of texto.split('\n').filter((l) => l.includes('log.info('))) expect(linea).not.toMatch(/\bclave\b/)
    // Tampoco por partes ni a través del mensaje del aviso, que ya trae `k`.
    const mensajes = llamadas(codigo, 'alert').map((a) => a[0] ?? '').filter((m) => /^\w+$/.test(m))
    for (const args of registros)
      for (const prohibido of ['clave', ...mensajes]) expect(args.join(',')).not.toMatch(new RegExp(`\\b${prohibido}\\b`))
  })

  // Tanda 3 · RF-30 P3: la vía Pine Logs necesita las velas para que radar-core calcule sobre ellas.
  it('C10 · el log.info exporta high, low y close para la paridad', () => {
    const texto = leer()
    const registros = llamadas(sinComentarios(texto), 'log.info')
    expect(registros).toHaveLength(1)
    const [plantilla = '', ...args] = registros[0] ?? []
    expect(args).toStrictEqual(
      ['time', 'time_close', 'high', 'low', 'close', 'ema20', 'ema50', 'ema200', 'rsi14', 'atr14', 'senal', 'hi', 'lo'],
    )
    for (let n = 0; n <= 12; n++) expect(plantilla, `marcador {${n}`).toMatch(new RegExp(`\\{${n}[,}]`))
    expect(plantilla).not.toMatch(/\{13[,}]/)
    // high, low y close sin separador de miles (S2 de la Tanda 2).
    for (const n of [2, 3, 4]) expect(plantilla, `formato de {${n}`).toContain(`{${n},number,#0.`)
    for (const linea of texto.split('\n').filter((l) => l.includes('log.info('))) expect(linea).not.toMatch(/\bclave\b/)
    const comentarios = texto.split('\n').filter((l) => l.trim().startsWith('//'))
    expect(comentarios.join('\n')).toContain('time,t,high,low,close,ema20,ema50,ema200,rsi14,atr14,senal,hi,lo')
  })
})
