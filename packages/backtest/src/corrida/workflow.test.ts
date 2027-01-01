import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

// RF-18 · C22 a C26 (`packages/backtest/ci/backtest-corrida.yml`, el workflow que una sesión con el OK de Sergio copia
// a `.github/workflows/`: la fábrica no puede escribir `.github/`). Solo lee archivos: sin red ni dobles.
const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ_REPO = join(AQUI, '..', '..', '..', '..')
const RUTA_CI = join(AQUI, '..', '..', 'ci', 'backtest-corrida.yml')
const RUTA_COPIA = join(RAIZ_REPO, '.github', 'workflows', 'backtest-corrida.yml')
const RUTA_DEPLOY = join(RAIZ_REPO, '.github', 'workflows', 'supabase-deploy.yml')

interface Paso {
  id?: string
  if?: string
  uses?: string
  run?: string
  env?: Record<string, string>
  with?: Record<string, unknown>
}
interface Trabajo {
  if?: string
  environment?: string
  permissions?: Record<string, string>
  env?: Record<string, string>
  'runs-on'?: string
  'timeout-minutes'?: number
  steps: Paso[]
}
interface Flujo {
  name: string
  on: Record<string, { branches?: string[]; inputs?: Record<string, { type?: string; options?: string[]; required?: boolean; default?: string }> }>
  permissions: Record<string, string>
  concurrency: Record<string, unknown>
  jobs: Record<string, Trabajo>
}

const texto = readFileSync(RUTA_CI, 'utf8')
const flujo = parse(texto) as Flujo
const BLOQUES = ['base', 'gestion', 'veto', 'sesgo', 'robustez', 'no_vistos', 'portafolio', 'prueba']
const pasos = (job: string): Paso[] => flujo.jobs[job]!.steps
const usos = (job: string, accion: string): Paso | undefined => pasos(job).find((p) => p.uses?.startsWith(`${accion}@`))
const corre = (job: string, trozo: string): Paso | undefined => pasos(job).find((p) => p.run?.includes(trozo))
const esSiempre = (v: unknown): boolean => v === 'always()' || v === '${{ always() }}'

describe('workflow backtest-corrida', () => {
  it('C22 · sola al entrar a dev y a mano con bloque y ambiente', () => {
    expect(flujo.name).toBe('backtest-corrida')
    expect(Object.keys(flujo.on).sort()).toEqual(['push', 'workflow_dispatch'])
    expect(flujo.on['push']!.branches).toEqual(['dev'])
    const entradas = flujo.on['workflow_dispatch']!.inputs!
    expect(entradas['bloque']!.type).toBe('choice')
    expect(entradas['bloque']!.options).toEqual(BLOQUES)
    expect(entradas['bloque']!.required).toBe(false)
    expect(entradas['ambiente']!.type).toBe('choice')
    expect(entradas['ambiente']!.options).toEqual(['dev', 'prd'])
    expect(texto).not.toContain('pull_request_target')
  })

  it('#49 C1 · automatica no exige elegir bloque', () => {
    const bloque = flujo.on['workflow_dispatch']!.inputs!['bloque']!
    expect(bloque.type).toBe('choice')
    expect(bloque.required).toBe(false)
    expect(Object.keys(bloque)).not.toContain('default')
    expect(bloque.options).toEqual(BLOQUES)
  })

  it('#49 C2 · ambiente y modo no cambian', () => {
    const entradas = flujo.on['workflow_dispatch']!.inputs!
    expect(entradas['ambiente']).toMatchObject({ type: 'choice', required: true, default: 'dev', options: ['dev', 'prd'] })
    expect(entradas['modo']).toMatchObject({ type: 'choice', required: true, default: 'manual', options: ['manual', 'automatica'] })
  })

  it('#49 C3 · automatica ignora bloque y ambiente', () => {
    const auto = JSON.stringify(flujo.jobs['automatica'])
    expect(auto).toContain('pnpm backtest corrida automatica')
    expect(auto).not.toContain('inputs.bloque')
    expect(auto).not.toContain('inputs.ambiente')
    const manual = corre('manual', 'pnpm backtest corrida manual --bloque "$BLOQUE"')
    expect(manual).toBeDefined()
    expect(manual!.env?.['BLOQUE']).toBe('${{ inputs.bloque }}')
  })

  it('C23 · jobs, environments y permisos', () => {
    expect(Object.keys(flujo.jobs).sort()).toEqual(['automatica', 'manual'])
    const auto = flujo.jobs['automatica']!
    const manual = flujo.jobs['manual']!
    expect(auto.if).toBe("${{ github.event_name == 'push' || inputs.modo == 'automatica' }}")
    expect(auto.environment).toBe('dev')
    expect(auto.permissions).toEqual({ contents: 'write', issues: 'write' })
    expect(manual.if).toBe("${{ github.event_name == 'workflow_dispatch' && inputs.modo == 'manual' }}")
    expect(manual.environment).toBe("${{ inputs.ambiente == 'prd' && 'produccion' || 'dev' }}")
    expect(manual.permissions).toEqual({ contents: 'read' })
    expect(flujo.permissions).toEqual({ contents: 'read' })
    expect(flujo.concurrency).toEqual({ group: 'backtest-corrida', 'cancel-in-progress': false })
    for (const j of [auto, manual]) {
      expect(j['runs-on']).toBe('ubuntu-24.04')
      expect(typeof j['timeout-minutes']).toBe('number')
      expect(j['timeout-minutes']!).toBeLessThanOrEqual(360)
    }
    expect(auto['timeout-minutes']!).toBeGreaterThanOrEqual(120)
  })

  it('C24 · pasos en el orden de RF-18', () => {
    for (const job of ['automatica', 'manual']) {
      const p = pasos(job)
      expect(p[0]!.uses, job).toMatch(/^actions\/checkout@/)
      expect(p[1]!.uses, job).toMatch(/^pnpm\/action-setup@/)
      expect(p[2]!.uses, job).toMatch(/^actions\/setup-node@/)
      expect(p[2]!.with?.['node-version-file'], job).toBe('.nvmrc')
      expect(p[3]!.run, job).toContain('pnpm install --frozen-lockfile')
      const ultimo = p[p.length - 1]!
      expect(ultimo.uses, job).toMatch(/^actions\/upload-artifact@/)
      expect(esSiempre(ultimo.if), job).toBe(true)
      expect(ultimo.with?.['name'], job).toBe('results')
      expect(ultimo.with?.['path'], job).toBe('packages/backtest/results/')
      expect(ultimo.with?.['retention-days'], job).toBe(14)
    }

    const p = pasos('automatica')
    const firma = corre('automatica', 'pnpm backtest corrida firmar --firmado-por "$FIRMADO_POR"')
    const etiqueta = corre('automatica', 'git tag "$TAG" "$GITHUB_SHA"')
    const correr = corre('automatica', 'pnpm backtest corrida automatica --mencion "$MENCION"')
    const incidencia = corre('automatica', 'gh issue create --title "Puerta 1" --body-file packages/backtest/results/puerta1.md')
    for (const [nombre, paso] of Object.entries({ firma, etiqueta, correr, incidencia })) expect(paso, nombre).toBeDefined()
    expect(firma!.id).toBe('firma')
    expect(firma!.env?.['FIRMADO_POR']).toBe('${{ github.actor }}')
    expect(etiqueta!.run).toContain('git push origin "refs/tags/$TAG"')
    expect(etiqueta!.env?.['TAG']).toBe('${{ steps.firma.outputs.tag }}')
    expect(correr!.env?.['MENCION']).toBe('${{ github.repository_owner }}')
    expect(incidencia!.env?.['GH_TOKEN']).toBe('${{ github.token }}')
    for (const paso of [etiqueta, correr, incidencia]) expect(paso!.if).toContain("steps.firma.outputs.ya_firmado == '0'")
    // orden: firma → etiqueta → corrida → incidencia → artefacto
    const idx = [firma, etiqueta, correr, incidencia].map((s) => p.indexOf(s!))
    expect([...idx].sort((a, b) => a - b)).toEqual(idx)
    expect(idx[0]).toBeGreaterThanOrEqual(4)
    expect(idx[3]).toBeLessThan(p.length - 1)

    const manual = corre('manual', 'pnpm backtest corrida manual --bloque "$BLOQUE"')
    expect(manual).toBeDefined()
    expect(manual!.env?.['BLOQUE']).toBe('${{ inputs.bloque }}')
    expect(pasos('manual').indexOf(manual!)).toBeGreaterThanOrEqual(4)
  })

  it('C25 · secretos por env y acciones por SHA', () => {
    for (const job of ['automatica', 'manual']) {
      const env = flujo.jobs[job]!.env ?? {}
      expect(env['SUPABASE_URL'], job).toBe('https://${{ secrets.SUPABASE_PROJECT_REF }}.supabase.co')
      expect(env['SUPABASE_SECRET_KEY'], job).toBe('${{ secrets.SUPABASE_SECRET_KEY }}')
      for (const paso of pasos(job)) {
        if (paso.run === undefined) continue
        for (const prohibido of ['${{', 'set -x', 'printenv', 'SUPABASE_SECRET_KEY']) expect(paso.run, `${job}: ${prohibido}`).not.toContain(prohibido)
      }
    }
    const propios: Record<string, string> = {}
    for (const job of ['automatica', 'manual']) {
      for (const paso of pasos(job)) {
        if (paso.uses === undefined) continue
        expect(paso.uses, paso.uses).toMatch(/@[0-9a-f]{40}$/)
        const [accion, sha] = paso.uses.split('@') as [string, string]
        propios[accion] = sha
      }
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
    expect(usos('automatica', 'actions/upload-artifact')).toBeDefined()
  })

  it('C1 · workflow_dispatch trae la opción modo', () => {
    const entradas = flujo.on['workflow_dispatch']!.inputs!
    const modo = entradas['modo'] as { type?: string; options?: string[]; required?: boolean; default?: string } | undefined
    expect(modo).toBeDefined()
    expect(modo!.type).toBe('choice')
    expect(modo!.required).toBe(true)
    expect(modo!.default).toBe('manual')
    expect(modo!.options).toEqual(['manual', 'automatica'])
    expect(entradas['bloque']!.options).toEqual(BLOQUES)
    expect(entradas['ambiente']!.options).toEqual(['dev', 'prd'])
  })

  it('C2 · cada modo corre un solo job', () => {
    expect(Object.keys(flujo.jobs).sort()).toEqual(['automatica', 'manual'])
    expect(flujo.jobs['automatica']!.if).toBe("${{ github.event_name == 'push' || inputs.modo == 'automatica' }}")
    expect(flujo.jobs['automatica']!.environment).toBe('dev')
    expect(flujo.jobs['manual']!.if).toBe("${{ github.event_name == 'workflow_dispatch' && inputs.modo == 'manual' }}")
  })

  it('C3 · a mano no firma ni empuja tag', () => {
    const firma = corre('automatica', 'pnpm backtest corrida firmar --firmado-por "$FIRMADO_POR"')
    const etiqueta = corre('automatica', 'git tag "$TAG" "$GITHUB_SHA"')
    expect(firma).toBeDefined()
    expect(etiqueta).toBeDefined()
    expect(firma!.id).toBe('firma')
    expect(firma!.if).toBe("${{ github.event_name == 'push' }}")
    expect(etiqueta!.if).toBe("${{ github.event_name == 'push' && steps.firma.outputs.ya_firmado == '0' }}")
  })

  it('C4 · a mano relanza la secuencia completa', () => {
    const condicion = "${{ github.event_name == 'workflow_dispatch' || steps.firma.outputs.ya_firmado == '0' }}"
    const p = pasos('automatica')
    const firma = corre('automatica', 'pnpm backtest corrida firmar')
    const etiqueta = corre('automatica', 'git tag "$TAG"')
    const correr = corre('automatica', 'pnpm backtest corrida automatica')
    const incidencia = corre('automatica', 'gh issue create')
    expect(correr!.if).toBe(condicion)
    expect(incidencia!.if).toBe(condicion)
    expect(correr!.run!.trim()).toBe('pnpm backtest corrida automatica --mencion "$MENCION"')
    expect(incidencia!.run!.trim()).toBe('gh issue create --title "Puerta 1" --body-file packages/backtest/results/puerta1.md --repo "$GITHUB_REPOSITORY"')
    const idx = [firma, etiqueta, correr, incidencia].map((s) => p.indexOf(s!))
    expect([...idx].sort((a, b) => a - b)).toEqual(idx)
    expect(idx[3]).toBeLessThan(p.length - 1)
  })

  it('C5 · sube events como artefacto', () => {
    for (const job of ['automatica', 'manual']) {
      const p = pasos(job)
      const eventos = p.filter((s) => s.uses?.startsWith('actions/upload-artifact@') && s.with?.['name'] === 'events')
      expect(eventos, job).toHaveLength(1)
      const ev = eventos[0]!
      expect(ev.uses, job).toBe('actions/upload-artifact@b7c566a772e6b6bfb58ed0dc250532a479d7789f')
      expect(esSiempre(ev.if), job).toBe(true)
      expect(ev.with?.['path'], job).toBe('packages/backtest/events/*.csv')
      expect(ev.with?.['retention-days'], job).toBe(14)
      const correr = corre(job, job === 'automatica' ? 'corrida automatica' : 'corrida manual')
      const resultados = p.find((s) => s.uses?.startsWith('actions/upload-artifact@') && s.with?.['name'] === 'results')
      expect(p.indexOf(ev), job).toBeGreaterThan(p.indexOf(correr!))
      expect(p.indexOf(ev), job).toBeLessThan(p.indexOf(resultados!))
      expect(p.indexOf(resultados!), job).toBe(p.length - 1)
    }
  })

  it('C26 · la copia en .github es idéntica', () => {
    if (!existsSync(RUTA_COPIA)) {
      console.warn('Falta copiar packages/backtest/ci/backtest-corrida.yml a .github/workflows/ (pendiente del PR)')
      return
    }
    expect(readFileSync(RUTA_COPIA).equals(readFileSync(RUTA_CI))).toBe(true)
  })
})
