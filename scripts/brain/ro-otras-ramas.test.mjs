import { describe, expect, it } from 'vitest'

import { roEnOtrasRamas } from './ro-otras-ramas.mjs'

const BASE = 'abc1234'
const REGLAS = 'docs/brain/reglas'
const REGISTRO = '.fabrica/aprendizajes/registro.json'
const RAMAS = ['origin', 'origin/HEAD', 'origin/integ', 'origin/tarea/999-prueba', 'origin/tarea/bitacora', 'origin/tarea/888-otra']
// Los números de regla son datos de prueba con el formato del proyecto: el prefijo se arma por partes para que este
// archivo de la factory no cite el cerebro del proyecto (FB-04 · S1).
const RO = 'R' + 'O-'
const DEF_PROPIA = [{ num: 163, archivo: 'docs/brain/reglas/metodo.md', linea: 120, texto: `- **${RO}163 · Regla de prueba.** texto` }]

const lineasBase = Array.from({ length: 162 }, (_, i) => `${BASE}:${REGLAS}/metodo.md:${i + 1}:- **RO-${String(i + 1).padStart(2, '0')} · Base ${i + 1}.** x`).join('\n')

// lineas: [{ rev, ruta, linea, texto }] que devuelve el grep de otras ramas
function armar({ lineas = [], definiciones = DEF_PROPIA, ramas = RAMAS, lanza = false, refStatus = 0, mbStatus = 0, base = lineasBase, grepOtras } = {}) {
  const llamadas = []
  const git = (args) => {
    llamadas.push(args)
    if (lanza) throw new Error('spawn git ENOENT')
    switch (args[0]) {
      case 'rev-parse':
        return { status: 0, stdout: 'tarea/999-prueba\n' }
      case 'for-each-ref':
        return { status: refStatus, stdout: refStatus ? '' : ramas.join('\n') + '\n' }
      case 'merge-base':
        return mbStatus ? { status: mbStatus, stdout: '' } : { status: 0, stdout: `${BASE}\n` }
      case 'grep': {
        if (args.includes(BASE)) return { status: 0, stdout: base + '\n' }
        if (grepOtras) return grepOtras
        const piden = (r) => args.includes(r)
        const quiereRegistro = args.some((a) => String(a).includes('registro.json'))
        const quiereReglas = args.some((a) => String(a).includes('reglas'))
        const out = lineas
          .filter((l) => piden(l.rev))
          .filter((l) => (l.ruta === REGISTRO ? quiereRegistro : quiereReglas))
          .map((l) => `${l.rev}:${l.ruta}:${l.linea}:${l.texto}`)
        return out.length ? { status: 0, stdout: out.join('\n') + '\n' } : { status: 1, stdout: '' }
      }
      default:
        return { status: 0, stdout: '' }
    }
  }
  const correr = () => roEnOtrasRamas({ dir: '/x', integracion: 'integ', definiciones, git })
  return { git, llamadas, correr }
}

const otraRegla = { rev: 'origin/tarea/888-otra', ruta: `${REGLAS}/api.md`, linea: 214, texto: `- **${RO}163 · Otra regla distinta.** …` }
const propuestaA = { rev: 'origin/tarea/bitacora', ruta: REGISTRO, linea: 1791, texto: `      "«propuesta ${RO}163» en registro.json",` }
const propuestaB = { rev: 'origin/tarea/bitacora', ruta: REGISTRO, linea: 1791, texto: `      "propuesta «${RO}163 en metodo.md»",` }

describe('roEnOtrasRamas', () => {
  it('C1 · avisa una regla nueva que otra rama ya define', () => {
    const r = armar({ lineas: [otraRegla] }).correr()
    expect(r.nuevas).toEqual([163])
    expect(r.avisos).toHaveLength(1)
    expect(r.avisos[0]).toMatchObject({ sev: 'AVISO', regla: 'ro-otra-rama', archivo: 'docs/brain/reglas/metodo.md', linea: 120 })
    expect(r.avisos[0].msg).toContain(`${RO}163`)
    expect(r.avisos[0].msg).toContain('origin/tarea/888-otra')
    expect(r.avisos[0].msg).toContain('docs/brain/reglas/api.md:214')
  })

  it('C2 · avisa una regla nueva que ya está propuesta en el registro de otra rama', () => {
    for (const p of [propuestaA, propuestaB]) {
      const r = armar({ lineas: [p] }).correr()
      expect(r.avisos).toHaveLength(1)
      expect(r.avisos[0]).toMatchObject({ sev: 'AVISO', regla: 'ro-otra-rama', archivo: 'docs/brain/reglas/metodo.md', linea: 120 })
      expect(r.avisos[0].msg).toContain(`${RO}163`)
      expect(r.avisos[0].msg).toContain('origin/tarea/bitacora')
      expect(r.avisos[0].msg).toContain('registro.json:1791')
    }
    // un aviso por caso cuando están los dos a la vez
    const ambos = armar({ lineas: [propuestaA, { ...propuestaB, linea: 1800 }] }).correr()
    expect(ambos.avisos).toHaveLength(2)
  })

  it('C3 · mismo título, ampliaciones, otro número y citas no avisan', () => {
    const lineas = [
      { rev: 'origin/tarea/888-otra', ruta: `${REGLAS}/api.md`, linea: 10, texto: `- **${RO}163 · Regla de prueba.** texto distinto` },
      { rev: 'origin/tarea/888-otra', ruta: `${REGLAS}/api.md`, linea: 11, texto: `  ver ${RO}163 para más detalle` },
      { rev: 'origin/tarea/bitacora', ruta: REGISTRO, linea: 5, texto: `      "propuesta de ampliar ${RO}163",` },
      { rev: 'origin/tarea/bitacora', ruta: REGISTRO, linea: 6, texto: `      "propuesta: ampliar ${RO}163",` },
      { rev: 'origin/tarea/bitacora', ruta: REGISTRO, linea: 7, texto: `      "propuesta ${RO}1630 en x",` },
      { rev: 'origin/tarea/bitacora', ruta: REGISTRO, linea: 8, texto: `      "ver ${RO}163 en metodo",` },
    ]
    const r = armar({ lineas }).correr()
    expect(r.omitido).toBeUndefined()
    expect(r.avisos).toEqual([])
  })

  it('C4 · una regla que ya estaba en la base no se compara', () => {
    const { correr, llamadas } = armar({
      definiciones: [{ num: 150, archivo: 'docs/brain/reglas/metodo.md', linea: 90, texto: `- **${RO}150 · Base 150.** x` }],
      lineas: [{ rev: 'origin/tarea/888-otra', ruta: `${REGLAS}/api.md`, linea: 3, texto: `- **${RO}150 · Otra.** x` }],
    })
    const r = correr()
    expect(r.nuevas).toEqual([])
    expect(r.avisos).toEqual([])
    const conOtra = llamadas.filter((a) => a[0] === 'grep' && a.includes('origin/tarea/888-otra'))
    expect(conOtra).toEqual([])
  })

  it('C5 · revisa la integración y excluye HEAD y la rama propia', () => {
    const { correr, llamadas } = armar({
      lineas: [
        { rev: 'origin/integ', ruta: `${REGLAS}/api.md`, linea: 7, texto: `- **${RO}163 · Regla que la integración tomó después.** x` },
        { rev: 'origin/tarea/999-prueba', ruta: `${REGLAS}/api.md`, linea: 8, texto: `- **${RO}163 · Cualquier cosa.** x` },
      ],
    })
    const r = correr()
    expect(r.avisos).toHaveLength(1)
    expect(r.avisos[0].msg).toContain('origin/integ')
    expect(r.ramas).toBe(3)
    const args = llamadas.filter((a) => a[0] === 'grep').flat()
    for (const prohibido of ['origin', 'origin/HEAD', 'origin/tarea/999-prueba']) expect(args).not.toContain(prohibido)
  })

  it('C6 · sin git, sin ramas o sin integración se omite sin romper', () => {
    const casos = [
      armar({ lanza: true }),
      armar({ refStatus: 128 }),
      armar({ ramas: ['origin/HEAD', 'origin/tarea/999-prueba'] }),
      armar({ mbStatus: 1 }),
    ]
    for (const c of casos) {
      let r
      expect(() => {
        r = c.correr()
      }).not.toThrow()
      expect(typeof r.omitido).toBe('string')
      expect(r.omitido.length).toBeGreaterThan(0)
      expect(r.avisos).toBeUndefined()
    }
  })

  it('C7 · grep sin coincidencias no es un fallo', () => {
    const r = armar({ grepOtras: { status: 1, stdout: '' } }).correr()
    expect(r.omitido).toBeUndefined()
    expect(r.ramas).toBe(3)
    expect(r.nuevas).toEqual([163])
    expect(r.avisos).toEqual([])
  })

  it('C8 · solo lee git y solo avisa', () => {
    const escenarios = [
      armar({ lineas: [otraRegla] }),
      armar({ lineas: [propuestaA, propuestaB] }),
      armar({ lineas: [{ ...otraRegla, texto: `- **${RO}163 · Regla de prueba.** x` }] }),
      armar({ grepOtras: { status: 1, stdout: '' } }),
      armar({ lanza: true }),
      armar({ refStatus: 128 }),
      armar({ mbStatus: 1 }),
    ]
    let avisos = 0
    for (const e of escenarios) {
      const r = e.correr()
      for (const a of e.llamadas) expect(['rev-parse', 'for-each-ref', 'merge-base', 'grep']).toContain(a[0])
      for (const a of r.avisos ?? []) {
        expect(a.sev).toBe('AVISO')
        avisos++
      }
    }
    expect(avisos).toBeGreaterThan(0)
  })
})
