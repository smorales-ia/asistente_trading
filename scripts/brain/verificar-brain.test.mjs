import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const R = path.resolve(fileURLToPath(new URL('../..', import.meta.url)))
const SCRIPT = path.join(R, 'scripts', 'brain', 'verificar-brain.mjs')
let T

const correr = (args, cwd) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8', timeout: 60000 })

describe('verificar-brain · carpeta revisada', () => {
  beforeAll(() => {
    T = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-'))
  })
  afterAll(() => {
    fs.rmSync(T, { recursive: true, force: true })
  })

  it('C1 · sin --repo revisa la raíz del script aunque se corra desde otra carpeta', () => {
    const r = correr([], T)
    expect([0, 1]).toContain(r.status)
    const lineas = r.stdout.split('\n')
    const prefijo = `verificar-brain · repo ${R} · rama `
    expect(lineas[0].startsWith(prefijo)).toBe(true)
    expect(lineas[0].slice(prefijo.length)).toMatch(/^(\S+|ninguna \(HEAD [0-9a-f]{4,}\)|desconocida) · hoy /)
    expect(lineas[0]).not.toContain(T)
    expect(lineas[1]).toMatch(/^archivos vivos: [1-9]\d*/)
  }, 60000)

  it('C2 · con --repo revisa esa carpeta y sin git dice rama desconocida', () => {
    const r = correr(['--repo', T], R)
    expect(r.stdout.split('\n')[0].startsWith(`verificar-brain · repo ${T} · rama desconocida · hoy `)).toBe(true)
    expect(r.status).toBe(1)
  }, 60000)

  it('C8 · la salida --json no cambia de forma', () => {
    const r = correr(['--repo', T, '--json'], R)
    const claves = Object.keys(JSON.parse(r.stdout)).sort()
    expect(claves).toEqual(['avisos', 'errores', 'hoy', 'info', 'specVigente', 'vencimientos'])
  }, 60000)

  it('C9 · sin git la comprobación de otras ramas se omite', () => {
    const r = correr(['--repo', T, '--json'], R)
    expect(r.status).not.toBe(2)
    const j = JSON.parse(r.stdout)
    expect(typeof j.info.roOtrasRamas.omitido).toBe('string')
    expect(j.info.roOtrasRamas.omitido.length).toBeGreaterThan(0)
    for (const h of [...j.avisos, ...j.errores]) expect(h.regla).not.toBe('ro-otra-rama')
  }, 60000)

  // Intermitente en el gate de la nube con la suite completa en paralelo (dic-2026): salió 0 o 1 sin la
  // línea. Se reintenta y, si falla, la aserción muestra stderr para ver la causa.
  it('C10 · la salida dice qué revisó en otras ramas', { retry: 2, timeout: 60000 }, () => {
    const r = correr([], T)
    expect([0, 1], `estado ${r.status} · ${r.error?.message ?? ''} · stderr: ${String(r.stderr).slice(-500)}`).toContain(r.status)
    expect(r.stdout.split('\n').some((l) => l.startsWith('RO en otras ramas: ')), `sin la línea · estado ${r.status} · stderr: ${String(r.stderr).slice(-500)} · stdout: ${String(r.stdout).slice(-300)}`).toBe(true)
  })
})
