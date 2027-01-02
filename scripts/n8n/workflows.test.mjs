// RF-31 C2 y C18 a C24: prueba estática de los JSON de `n8n/workflows/pruebas/`. Sin red ni instancia.
// La copia de `prd/` la cubre RF-31 C27 (derivar-prd.test.mjs).
import { existsSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { derivar } from './derivar-prd.mjs'

const MODULOS = {
  'RD-notificar': 'notificar.mjs',
  'RD-watchdog': 'watchdog.mjs',
  'RD-semana': 'semana.mjs',
  'RD-informe': 'informe.mjs',
  'RD-error': 'error.mjs',
}
const NOMBRES = Object.keys(MODULOS)
const CREDENCIALES = {
  'RD-notificar': ['RD-resend', 'RD-pushover', 'RD-supabase-service', 'RD-firma-HMAC'],
  'RD-watchdog': ['RD-supabase-service', 'RD-healthchecks'],
  'RD-semana': ['RD-supabase-service', 'RD-healthchecks'],
  'RD-informe': ['RD-claude', 'RD-supabase-service', 'RD-healthchecks'],
  'RD-error': ['RD-pushover', 'RD-supabase-service'],
}
const URLS = {
  'RD-notificar': [
    '/rest/v1/rpc/tomar_notificacion',
    '/rest/v1/rpc/marcar_notificacion',
    'api.resend.com/emails',
    'api.pushover.net/1/messages.json',
  ],
  'RD-watchdog': ['/rest/v1/rpc/estado_sistema', '/rest/v1/notificaciones', 'HEALTHCHECKS_PING_'],
  'RD-semana': ['/rest/v1/eventos_macro', '/functions/v1/semana', '/rest/v1/notificaciones', 'HEALTHCHECKS_PING_'],
  'RD-informe': [
    '/rest/v1/metricas_mensuales',
    'api.anthropic.com/v1/messages/batches',
    '/storage/v1/object/informes/',
    '/rest/v1/notificaciones',
    'HEALTHCHECKS_PING_',
  ],
  'RD-error': ['api.pushover.net/1/messages.json'],
}

const texto = (nombre) => readFileSync(new URL(`../../n8n/workflows/pruebas/${nombre}.json`, import.meta.url), 'utf8')
const flujo = (nombre) => JSON.parse(texto(nombre))
const nodos = (nombre, tipo) => flujo(nombre).nodes.filter((n) => n.type === `n8n-nodes-base.${tipo}`)
const pedidos = (nombre) => nodos(nombre, 'httpRequest').map((n) => n.parameters)
const tramos = (s) => [...s.matchAll(/\/\/ <rd-puro>([\s\S]*?)\/\/ <\/rd-puro>/g)].map((m) => m[1])

describe('RF-31 · workflows de pruebas/', () => {
  it('RF-31 · C2 · RD-notificar recibe el cuerpo crudo y puede responder 401', () => {
    const [webhook] = nodos('RD-notificar', 'webhook')
    expect(webhook.parameters).toMatchObject({
      httpMethod: 'POST',
      path: 'pruebas/notificar',
      responseMode: 'responseNode',
      options: { rawBody: true },
    })
    const codigos = nodos('RD-notificar', 'respondToWebhook').map((n) => n.parameters.options?.responseCode)
    expect(codigos).toContain(401)
  })

  // Contrato con la base (RF-29 §3): el cuerpo firmado trae `notificacion_id` y la marca es `enviada` o `fallida`.
  it('RF-31 · C22 · RD-notificar usa el contrato de las RPC de RF-29', () => {
    const t = texto('RD-notificar')
    for (const palabra of ['notificacion_id', 'enviada', 'fallida']) expect(t).toContain(palabra)
  })

  it('RF-31 · C18 · el bloque rd-puro del JSON es idéntico al módulo', () => {
    for (const nombre of NOMBRES) {
      const modulo = tramos(readFileSync(new URL(`./${MODULOS[nombre]}`, import.meta.url), 'utf8'))
      expect(modulo, MODULOS[nombre]).toHaveLength(1)
      expect(modulo[0]).not.toMatch(/import |export |require\(|fetch\(|process\.env|\$env/)
      expect(flujo(nombre).name).toBe(nombre)
      const codigos = nodos(nombre, 'code')
      expect(codigos.length, nombre).toBeGreaterThan(0)
      for (const n of codigos) expect(tramos(n.parameters.jsCode), `${nombre} · ${n.name}`).toEqual(modulo)
    }
  })

  // La marca de apertura lleva texto al lado («copia transpilada de…»): el tramo empieza en la línea siguiente.
  it('RF-31 · C18 · el tramo rd-plantillas del JSON es la transpilación de plantillas.ts', () => {
    const fuente = readFileSync(new URL('./plantillas.ts', import.meta.url), 'utf8')
    const { outputText } = ts.transpileModule(fuente, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, removeComments: true },
    })
    const esperado = outputText.replace(/^export /gm, '').trim()
    expect(esperado).toContain('function renderizar(')

    const copias = nodos('RD-notificar', 'code').flatMap((n) =>
      [...n.parameters.jsCode.matchAll(/\/\/ <rd-plantillas>[^\n]*\n([\s\S]*?)\/\/ <\/rd-plantillas>/g)].map((m) => ({
        nodo: n.name,
        tramo: m[1].trim(),
      })),
    )
    expect(copias.map((c) => c.nodo)).toEqual(['Armar envío'])
    expect(copias[0].tramo).toBe(esperado)
  })

  it('RF-31 · C19 · credenciales solo por nombre y de la lista', () => {
    for (const nombre of NOMBRES) {
      const usadas = flujo(nombre).nodes.flatMap((n) => Object.values(n.credentials ?? {}))
      expect(usadas.length, nombre).toBeGreaterThan(0)
      for (const c of usadas) {
        expect(Object.keys(c), nombre).toEqual(['name'])
        expect(CREDENCIALES[nombre], nombre).toContain(c.name)
      }
    }
  })

  it('RF-31 · C20 · sin host de prd, sin correos ni claves en pruebas/', () => {
    for (const nombre of NOMBRES) {
      const t = texto(nombre)
      expect(t, nombre).not.toContain('radar-n8n-prd')
      expect(t, nombre).not.toContain('supabase.co')
      for (const w of nodos(nombre, 'webhook')) expect(w.parameters.path).not.toMatch(/^prd\//)
      for (const [, host] of t.matchAll(/https?:\/\/([^/"'`\s\\?]+)/g)) {
        expect(['api.resend.com', 'api.pushover.net', 'api.anthropic.com'], nombre).toContain(host)
      }
      expect(t, nombre).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.-]+/)
      expect(t, nombre).not.toMatch(/sk-ant-|\bre_[A-Za-z0-9]{8,}|sb_secret_|eyJ[A-Za-z0-9_-]{10,}\./)
    }
  })

  it('RF-31 · C21 · disparos, zona horaria y error workflow', () => {
    const crones = (nombre) =>
      nodos(nombre, 'scheduleTrigger')
        .flatMap((n) => n.parameters.rule.interval.map((i) => i.expression))
        .sort()
    // Tarea 152 · RF-31 C1: Flujo E, de 19:30 a 21:00 (Spec §9.2), en este orden.
    expect(
      nodos('RD-watchdog', 'scheduleTrigger').flatMap((n) => n.parameters.rule.interval.map((i) => i.expression)),
    ).toEqual(['30,45 19 * * 1-5', '*/15 20 * * 1-5', '0 21 * * 1-5'])
    expect(crones('RD-semana')).toEqual(['30 19 * * 0'])
    expect(crones('RD-informe')).toEqual(['0 7 1 * *'])
    expect(nodos('RD-error', 'errorTrigger')).toHaveLength(1)
    expect(nodos('RD-informe', 'wait').length).toBeGreaterThan(0)
    const idError = flujo('RD-error').id
    expect(typeof idError).toBe('string')
    expect(idError).not.toBe('')
    for (const nombre of NOMBRES) {
      expect(flujo(nombre).settings.timezone, nombre).toBe('America/Santiago')
      if (nombre !== 'RD-error') expect(flujo(nombre).settings.errorWorkflow, nombre).toBe(idError)
    }
  })

  it('RF-31 · C22 · cada workflow llama a lo que dice Spec §9.2', () => {
    for (const nombre of NOMBRES) {
      const urls = pedidos(nombre).map((p) => String(p.url))
      for (const fragmento of URLS[nombre]) {
        expect(urls.some((u) => u.includes(fragmento)), `${nombre} · ${fragmento}`).toBe(true)
      }
    }
  })

  it('RF-31 · C23 · jobs_runs al empezar y al terminar', () => {
    for (const nombre of NOMBRES) {
      const n = pedidos(nombre).filter((p) => String(p.url).includes('/rest/v1/jobs_runs')).length
      expect(n, nombre).toBeGreaterThanOrEqual(nombre === 'RD-error' ? 1 : 2)
    }
  })

  it('RF-31 · C24 · n8n no detecta, no vigila posiciones ni escribe señales', () => {
    for (const nombre of NOMBRES) {
      const lista = pedidos(nombre)
      expect(lista.length, nombre).toBeGreaterThan(0)
      for (const p of lista) {
        const url = String(p.url)
        expect(url, nombre).not.toMatch(/\/functions\/v1\/(detectar|guardian)|tradingview|\/functions\/v1\/ingest(?!-pushover)/i)
        if (/\/rest\/v1\/(senales|posiciones)/.test(url)) expect(p.method ?? 'GET', `${nombre} · ${url}`).toBe('GET')
      }
    }
  })
})

describe('Tanda 3 · RF-31 · variables de n8n-pruebas', () => {
  it('RF-31 · C9 · infra/n8n/README.md nombra las variables que leen los workflows de pruebas', () => {
    const ruta = new URL('../../infra/n8n/README.md', import.meta.url)
    expect(existsSync(ruta), 'falta infra/n8n/README.md').toBe(true)
    const readme = readFileSync(ruta, 'utf8')
    const leidas = new Set(NOMBRES.flatMap((n) => [...texto(n).matchAll(/\$env\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1])))
    expect(leidas.size).toBeGreaterThan(0)
    for (const nombre of [...leidas, 'N8N_ENCRYPTION_KEY']) expect(readme).toMatch(new RegExp(`\\b${nombre}`))
    expect(readme).toContain('radar-n8n-pruebas')
    const pares = [...new Set(readme.match(/\b[A-Z][A-Z0-9_]+=[^\s`|]+/g) ?? [])].sort()
    expect(pares).toEqual(
      [
        'N8N_BLOCK_ENV_ACCESS_IN_NODE=false',
        'NODE_FUNCTION_ALLOW_BUILTIN=crypto',
        'GENERIC_TIMEZONE=America/Santiago',
        'EXECUTIONS_DATA_MAX_AGE=336',
        'N8N_DIAGNOSTICS_ENABLED=false',
        'PORT=5678',
      ].sort(),
    )
  })
})

// Tarea 165 · `RD-humo`, la prueba de instalación (Spec §9.2). Va aparte de `MODULOS`: no tiene Code ni credenciales.
describe('Tarea 165 · RD-humo', () => {
  const RESPUESTA = '{"ok":true,"motor":"n8n"}'
  const humo = (carpeta) => {
    const ruta = new URL(`../../n8n/workflows/${carpeta}/RD-humo.json`, import.meta.url)
    expect(existsSync(ruta), `falta n8n/workflows/${carpeta}/RD-humo.json`).toBe(true)
    return readFileSync(ruta, 'utf8')
  }
  const deTipo = (workflow, tipo) => workflow.nodes.filter((n) => n.type === `n8n-nodes-base.${tipo}`)

  it('C1 · RD-humo: webhook GET pruebas/humo con respuesta fija', () => {
    const workflow = JSON.parse(humo('pruebas'))
    expect(workflow.name).toBe('RD-humo')
    expect(typeof workflow.id).toBe('string')
    expect(workflow.id).not.toBe('')
    expect(workflow.active).toBe(false)
    expect(workflow.settings.timezone).toBe('America/Santiago')
    expect(workflow.nodes).toHaveLength(2)

    const webhooks = deTipo(workflow, 'webhook')
    const respuestas = deTipo(workflow, 'respondToWebhook')
    expect(webhooks).toHaveLength(1)
    expect(respuestas).toHaveLength(1)
    expect(webhooks[0].parameters).toMatchObject({ httpMethod: 'GET', path: 'pruebas/humo', responseMode: 'responseNode' })
    expect(respuestas[0].parameters.respondWith).toBe('json')
    expect(respuestas[0].parameters.responseBody).toBe(RESPUESTA)
    expect(respuestas[0].parameters.options.responseCode).toBe(200)
    expect(respuestas[0].parameters.options.responseHeaders.entries).toEqual([
      { name: 'Content-Type', value: 'application/json' },
    ])
    expect(workflow.connections[webhooks[0].name].main[0][0].node).toBe(respuestas[0].name)
  })

  it('C2 · RD-humo sin credenciales, sin servicios y sin host de prd', () => {
    const t = humo('pruebas')
    const workflow = JSON.parse(t)
    expect(workflow.nodes.map((n) => n.type).sort()).toEqual([
      'n8n-nodes-base.respondToWebhook',
      'n8n-nodes-base.webhook',
    ])
    for (const nodo of workflow.nodes) expect(nodo, nodo.name).not.toHaveProperty('credentials')
    for (const prohibido of ['$env', 'http://', 'https://', 'radar-n8n-prd', 'supabase.co', '/rest/v1/', 'jobs_runs']) {
      expect(t).not.toContain(prohibido)
    }
    expect(t).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.-]+/)
    expect(t).not.toMatch(/sk-ant-|\bre_[A-Za-z0-9]{8,}|sb_secret_|eyJ[A-Za-z0-9_-]{10,}\./)
    const webhooks = deTipo(workflow, 'webhook')
    expect(webhooks).toHaveLength(1)
    for (const w of webhooks) expect(w.parameters.path).not.toMatch(/^prd\//)
  })

  it('C3 · el derivado de prd/ es igual salvo el prefijo del webhook', () => {
    const pruebas = JSON.parse(humo('pruebas'))
    const prd = JSON.parse(humo('prd'))
    expect(prd).toEqual(derivar(pruebas))

    const vuelta = structuredClone(prd)
    const [webhook] = deTipo(vuelta, 'webhook')
    expect(webhook.parameters.path).toBe('prd/humo')
    webhook.parameters.path = 'pruebas/humo'
    expect(vuelta).toEqual(pruebas)
    expect(deTipo(prd, 'respondToWebhook').map((n) => n.parameters.responseBody)).toEqual([RESPUESTA])
  })
})
