import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'yaml'

// #134 · RF-14 · C7 a C12 (`packages/backtest/ci/backtest-fixtures.yml`, el workflow que una sesión con el OK de Sergio
// copia a `.github/workflows/`: la fábrica no puede escribir `.github/`). Solo lee archivos: sin red.
const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ_REPO = join(AQUI, '..', '..', '..', '..')
const RUTA_CI = join(AQUI, '..', '..', 'ci', 'backtest-fixtures.yml')
const RUTA_COPIA = join(RAIZ_REPO, '.github', 'workflows', 'backtest-fixtures.yml')
const RUTA_DEPLOY = join(RAIZ_REPO, '.github', 'workflows', 'supabase-deploy.yml')

interface Paso {
  uses?: string
  run?: string
  env?: Record<string, string>
  with?: Record<string, unknown>
}
interface Trabajo {
  environment?: string
  permissions?: Record<string, string>
  env?: Record<string, string>
  'runs-on'?: string
  'timeout-minutes'?: number
  steps: Paso[]
}
interface Flujo {
  name: string
  on: Record<string, unknown>
  env?: Record<string, string>
  permissions: Record<string, string>
  concurrency: Record<string, unknown>
  jobs: Record<string, Trabajo>
}

function texto(): string {
  expect(existsSync(RUTA_CI), 'falta packages/backtest/ci/backtest-fixtures.yml').toBe(true)
  return readFileSync(RUTA_CI, 'utf8')
}
const flujo = (): Flujo => parse(texto()) as Flujo
function trabajo(): Trabajo {
  const job = flujo().jobs['fixtures']
  expect(job, 'falta el job fixtures').toBeDefined()
  return job!
}
const CORRE = 'pnpm backtest corrida fixtures'
const esLaSuborden = (p: Paso): boolean => p.run?.trim() === CORRE
const esElPr = (p: Paso): boolean => p.run?.includes('gh pr create') === true

describe('workflow backtest-fixtures', () => {
  it('#134 · C7 · solo a mano', () => {
    const f = flujo()
    expect(f.name).toBe('backtest-fixtures')
    expect(Object.keys(f.on)).toEqual(['workflow_dispatch'])
    expect(texto()).not.toContain('pull_request_target')
  })

  it('#134 · C8 · job, environment, permisos y concurrencia', () => {
    const f = flujo()
    expect(f.permissions).toEqual({ contents: 'read' })
    expect(f.concurrency).toEqual({ group: 'backtest-corrida', 'cancel-in-progress': false })
    expect(Object.keys(f.jobs)).toEqual(['fixtures'])
    const job = trabajo()
    expect(job.environment).toBe('dev')
    expect(job['runs-on']).toBe('ubuntu-24.04')
    expect(typeof job['timeout-minutes']).toBe('number')
    expect(job['timeout-minutes']!).toBeGreaterThanOrEqual(60)
    expect(job['timeout-minutes']!).toBeLessThanOrEqual(240)
    expect(job.permissions).toEqual({ contents: 'write', 'pull-requests': 'write', actions: 'write' })
  })

  it('#134 · C9 · pasos y secretos solo donde se usan', () => {
    const job = trabajo()
    const p = job.steps
    expect(p[0]!.uses).toMatch(/^actions\/checkout@/)
    expect(p[0]!.with?.['persist-credentials']).toBe(false)
    expect(p[1]!.uses).toMatch(/^pnpm\/action-setup@/)
    expect(p[2]!.uses).toMatch(/^actions\/setup-node@/)
    expect(p[2]!.with?.['node-version-file']).toBe('.nvmrc')
    expect(p[3]!.run?.trim()).toBe('pnpm install --frozen-lockfile')

    const suborden = p.find(esLaSuborden)
    expect(suborden, `falta el paso «${CORRE}»`).toBeDefined()
    expect(suborden!.env?.['SUPABASE_URL']).toBe('https://${{ secrets.SUPABASE_PROJECT_REF }}.supabase.co')
    expect(suborden!.env?.['SUPABASE_SECRET_KEY']).toBe('${{ secrets.SUPABASE_SECRET_KEY }}')
    // los secretos de Supabase no llegan por ningún otro lado: ni el workflow, ni el job, ni otro paso
    expect(job.env?.['SUPABASE_SECRET_KEY']).toBeUndefined()
    const resto = JSON.stringify([flujo().env ?? {}, job.env ?? {}, p.filter((s) => !esLaSuborden(s))])
    expect(resto).not.toContain('secrets.SUPABASE_')

    const pr = p.findIndex(esElPr)
    expect(pr, 'falta el paso que abre el PR').toBeGreaterThan(p.findIndex(esLaSuborden))
  })

  it('#134 · C10 · rama propia, PR a dev y gate', () => {
    const paso = trabajo().steps.find(esElPr)
    expect(paso, 'falta el paso que corre gh pr create').toBeDefined()
    expect(paso!.env?.['GH_TOKEN']).toBe('${{ github.token }}')
    expect(paso!.env?.['SUPABASE_SECRET_KEY']).toBeUndefined()
    const run = paso!.run!
    for (const trozo of [
      'git add -- packages/backtest/fixtures packages/radar-core/fixtures',
      '--cached --quiet',
      'backtest-fixtures/$GITHUB_RUN_ID',
      'github-actions[bot]',
      '::add-mask::',
      'git push origin',
      'gh pr create --base dev',
      'feat(backtest): fixtures de equivalencia de las combinaciones activas (RF-14)',
      'gh workflow run gate.yml',
    ])
      expect(run, trozo).toContain(trozo)
    for (const prohibido of ['--force', 'git push origin dev', 'git push origin main']) expect(run, prohibido).not.toContain(prohibido)
    // la comprobación de «no hay cambios» va después de preparar los archivos y antes de empujar
    expect(run.indexOf('--cached --quiet')).toBeGreaterThan(run.indexOf('git add -- '))
    expect(run.indexOf('git push origin')).toBeGreaterThan(run.indexOf('--cached --quiet'))
  })

  it('#134 · C11 · sin interpolar en run y acciones por SHA', () => {
    const p = trabajo().steps
    const runs = p.flatMap((s) => (s.run === undefined ? [] : [s.run]))
    expect(runs.length).toBeGreaterThanOrEqual(3)
    for (const run of runs) {
      for (const prohibido of ['${{', 'set -x', 'printenv', 'SUPABASE_SECRET_KEY']) expect(run, prohibido).not.toContain(prohibido)
    }
    const propios: Record<string, string> = {}
    for (const paso of p) {
      if (paso.uses === undefined) continue
      expect(paso.uses, paso.uses).toMatch(/@[0-9a-f]{40}$/)
      const [accion, sha] = paso.uses.split('@') as [string, string]
      propios[accion] = sha
    }
    const despliegue = parse(readFileSync(RUTA_DEPLOY, 'utf8')) as { jobs: Record<string, { steps: Paso[] }> }
    const delDespliegue: Record<string, string> = {}
    for (const j of Object.values(despliegue.jobs)) {
      for (const paso of j.steps) {
        if (paso.uses === undefined) continue
        const [accion, sha] = paso.uses.split('@') as [string, string]
        delDespliegue[accion] = sha
      }
    }
    for (const accion of ['actions/checkout', 'actions/setup-node', 'pnpm/action-setup']) {
      expect(propios[accion], accion).toBeDefined()
      expect(propios[accion], accion).toBe(delDespliegue[accion])
    }
  })

  it('#134 · C12 · la copia en .github es idéntica', () => {
    const original = Buffer.from(texto())
    const aviso = vi.spyOn(console, 'warn')
    if (!existsSync(RUTA_COPIA)) {
      console.warn('Falta copiar packages/backtest/ci/backtest-fixtures.yml a .github/workflows/ (pendiente del PR)')
      expect(aviso).toHaveBeenCalledWith(expect.stringContaining('packages/backtest/ci/backtest-fixtures.yml'))
    } else {
      expect(readFileSync(RUTA_COPIA).equals(original)).toBe(true)
    }
    aviso.mockRestore()
  })
})
