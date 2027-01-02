// RF-31 C25 a C27: derivación `pruebas/` → `prd/`. Sin red. `--raiz <dir>` es una carpeta con forma de repo:
// el script lee y compara `<dir>/n8n/workflows/{pruebas,prd}/`.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { derivar, WORKFLOWS } from './derivar-prd.mjs'

const RAIZ = fileURLToPath(new URL('../../', import.meta.url))
const NOMBRES = ['RD-error', 'RD-humo', 'RD-informe', 'RD-notificar', 'RD-semana', 'RD-watchdog']
const leer = (raiz, carpeta, nombre) =>
  JSON.parse(readFileSync(join(raiz, 'n8n', 'workflows', carpeta, `${nombre}.json`), 'utf8'))

const flujo = (path = 'pruebas/notificar', credencial = 'RD-resend') => ({
  name: 'RD-notificar',
  nodes: [
    { name: 'w', type: 'n8n-nodes-base.webhook', parameters: { httpMethod: 'POST', path } },
    { name: 'e', type: 'n8n-nodes-base.httpRequest', parameters: {}, credentials: { a: { name: credencial } } },
    { name: 'f', type: 'n8n-nodes-base.code', parameters: {}, credentials: { b: { name: 'RD-firma-HMAC' } } },
  ],
  settings: { timezone: 'America/Santiago' },
})

describe('RF-31 · derivar-prd', () => {
  it('RF-31 · C25 · pruebas/ pasa a prd/ y nada más cambia', () => {
    const entrada = flujo()
    expect(derivar(entrada)).toEqual(flujo('prd/notificar'))
    expect(entrada).toEqual(flujo())
  })

  it('RF-31 · C26 · credencial fuera de la lista o webhook sin prefijo fallan', () => {
    expect(() => derivar(flujo('pruebas/notificar', 'RD-otra'))).toThrow('RD-otra')
    expect(() => derivar(flujo('notificar'))).toThrow('notificar')
  })

  it('RF-31 · C27 · prd/ es exactamente la derivación de pruebas/', () => {
    expect(readdirSync(join(RAIZ, 'n8n', 'workflows', 'prd')).sort()).toEqual(NOMBRES.map((n) => `${n}.json`))
    for (const n of NOMBRES) expect(leer(RAIZ, 'prd', n)).toEqual(derivar(leer(RAIZ, 'pruebas', n)))

    const script = join(RAIZ, 'scripts', 'n8n', 'derivar-prd.mjs')
    const correr = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: RAIZ, encoding: 'utf8' })
    expect(correr('--check').status).toBe(0)

    const copia = mkdtempSync(join(tmpdir(), 'derivar-prd-'))
    try {
      cpSync(join(RAIZ, 'n8n', 'workflows'), join(copia, 'n8n', 'workflows'), { recursive: true })
      expect(correr('--check', '--raiz', copia).status).toBe(0)
      const malo = leer(copia, 'prd', 'RD-error')
      malo.nodes[0].name = 'nodo cambiado'
      writeFileSync(join(copia, 'n8n', 'workflows', 'prd', 'RD-error.json'), JSON.stringify(malo, null, 2))
      const r = correr('--check', '--raiz', copia)
      expect(r.status).not.toBe(0)
      expect(`${r.stdout}${r.stderr}`).toContain('RD-error.json')
    } finally {
      rmSync(copia, { recursive: true, force: true })
    }
  })

  it('C4 · RD-humo se deriva y el script reproduce el archivo de prd/', () => {
    expect(WORKFLOWS).toEqual(['RD-error', 'RD-humo', 'RD-informe', 'RD-notificar', 'RD-semana', 'RD-watchdog'])
    expect(readdirSync(join(RAIZ, 'n8n', 'workflows', 'prd')).sort()).toEqual(WORKFLOWS.map((n) => `${n}.json`))

    const script = join(RAIZ, 'scripts', 'n8n', 'derivar-prd.mjs')
    const correr = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: RAIZ, encoding: 'utf8' })
    const check = correr('--check')
    expect(check.status).toBe(0)
    expect(check.stdout).toContain('OK · n8n/workflows/prd/: 6 workflows iguales a su derivación de pruebas/')

    const copia = mkdtempSync(join(tmpdir(), 'derivar-prd-humo-'))
    try {
      cpSync(join(RAIZ, 'n8n', 'workflows'), join(copia, 'n8n', 'workflows'), { recursive: true })
      const derivado = join('n8n', 'workflows', 'prd', 'RD-humo.json')
      rmSync(join(copia, derivado))
      const r = correr('--raiz', copia)
      expect(r.status).toBe(0)
      expect(r.stdout).toContain('derivar-prd: 6 workflows escritos en n8n/workflows/prd/')
      expect(readFileSync(join(copia, derivado)).equals(readFileSync(join(RAIZ, derivado)))).toBe(true)
    } finally {
      rmSync(copia, { recursive: true, force: true })
    }
  })
})
