// Prueba de `scripts/tv-sim.ts` (node --test · tarea 132 · RF-38 · C1 a C15). `fetch`, `leer` y `escribir` simulados:
// nada sale a la red. Contrato: simular({ argv, env, fetch, leer, escribir }) → Promise<código de salida>;
// leer(ruta) → Promise<texto>; escribir(línea).
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = join(AQUI, '..', '..')
const SCRIPT = join(AQUI, '..', 'tv-sim.ts')

const SECRETO = 'k-prueba-123'
const ENV = { TV_SECRET: SECRETO }
const LOCAL = 'http://127.0.0.1:54321/functions/v1/ingest'
const A = {
  v: 1, s: 'largo', sym: 'OANDA:XAUUSD', t: 1798063200000, c: 2650.5, ema20: 2640.1, ema50: 2620.3, ema200: 2500.7,
  rsi14: 55.2, atr14: 30.4, hi: 2700, lo: 2600,
}
const B = { ...A, t: 1798149600000 }
const DEV = { TV_SECRET: SECRETO, SUPABASE_URL: 'https://proyecto-prueba.example.test/' }
const URL_DEV = 'https://proyecto-prueba.example.test/functions/v1/ingest'

const responde = (status) => async () => new Response('{"ok":true}', { status })

async function correr({ archivo = A, argv = ['a.json'], env = ENV, fetch = responde(200), leer } = {}) {
  const { simular } = await import(pathToFileURL(SCRIPT).href)
  const llamadas = []
  const salida = []
  const codigo = await simular({
    argv,
    env,
    fetch: async (url, opciones) => {
      llamadas.push({ url: String(url), opciones })
      return fetch(url, opciones, llamadas.length)
    },
    leer: leer ?? (async () => (typeof archivo === 'string' ? archivo : JSON.stringify(archivo))),
    escribir: (linea) => salida.push(String(linea)),
  })
  const lineas = salida.join('\n').split('\n').filter(Boolean)
  return { codigo, llamadas, lineas }
}

const cuerpo = (llamada) => JSON.parse(llamada.opciones.body)
const cabeceras = (llamada) => new Headers(llamada.opciones.headers)

test('C1 · un aviso a local con el secreto y la IP de TradingView', async () => {
  const r = await correr()
  assert.equal(r.codigo, 0)
  assert.equal(r.llamadas.length, 1)
  const [l] = r.llamadas
  assert.equal(l.url, LOCAL)
  assert.equal(l.opciones.method, 'POST')
  assert.equal(cabeceras(l).get('content-type'), 'application/json')
  assert.equal(cabeceras(l).get('x-forwarded-for'), '52.89.214.238')
  assert.ok(l.opciones.signal instanceof AbortSignal)
  assert.deepEqual(cuerpo(l), { ...A, k: SECRETO })
  assert.equal(r.lineas.length, 2)
  assert.match(r.lineas[0], /^\[1\/1\] largo OANDA:XAUUSD 1798063200000 → 200 en \d+ ms$/)
  assert.equal(r.lineas[1], 'tv-sim: 1/1 con el código esperado 200')
})

test('C2 · una lista se envía entera y en orden', async () => {
  const r = await correr({ archivo: [A, B] })
  assert.equal(r.codigo, 0)
  assert.deepEqual(r.llamadas.map((l) => cuerpo(l).t), [A.t, B.t])
  assert.ok(r.lineas[0].startsWith('[1/2]'))
  assert.ok(r.lineas[1].startsWith('[2/2]'))
})

test('C3 · --duplicado repite cada aviso con el mismo cuerpo', async () => {
  const r = await correr({ archivo: [A, B], argv: ['a.json', '--duplicado'] })
  assert.equal(r.codigo, 0)
  assert.deepEqual(r.llamadas.map((l) => cuerpo(l).t), [A.t, A.t, B.t, B.t])
  assert.equal(r.llamadas[0].opciones.body, r.llamadas[1].opciones.body)
  assert.equal(r.llamadas[2].opciones.body, r.llamadas[3].opciones.body)
  assert.equal(r.lineas.at(-1), 'tv-sim: 4/4 con el código esperado 200')
})

test('C4 · --ninguna manda la señal ninguna', async () => {
  const r = await correr({ argv: ['a.json', '--ninguna'] })
  assert.deepEqual(cuerpo(r.llamadas[0]), { ...A, s: 'ninguna', k: SECRETO })
})

test('C5 · destino dev desde SUPABASE_URL e IP elegida', async () => {
  const sinIp = await correr({ env: DEV, argv: ['a.json', '--destino', 'dev'] })
  assert.equal(sinIp.llamadas[0].url, URL_DEV)
  assert.equal(cabeceras(sinIp.llamadas[0]).has('x-forwarded-for'), false)
  const conIp = await correr({ env: DEV, argv: ['a.json', '--destino', 'dev', '--ip', '52.32.178.7'] })
  assert.equal(conIp.llamadas[0].url, URL_DEV)
  assert.equal(cabeceras(conIp.llamadas[0]).get('x-forwarded-for'), '52.32.178.7')
  const local = await correr({ argv: ['a.json', '--ip', '203.0.113.5'] })
  assert.equal(local.llamadas[0].url, LOCAL)
  assert.equal(cabeceras(local.llamadas[0]).get('x-forwarded-for'), '203.0.113.5')
})

test('C6 · destino sin URL o desconocido → 2 sin enviar', async () => {
  const sinUrl = await correr({ argv: ['a.json', '--destino', 'dev'] })
  assert.equal(sinUrl.codigo, 2)
  assert.equal(sinUrl.llamadas.length, 0)
  assert.ok(sinUrl.lineas.some((l) => l.includes('SUPABASE_URL')))
  for (const destino of ['prd', 'qa', 'https://otro.example.test']) {
    const r = await correr({ env: DEV, argv: ['a.json', '--destino', destino] })
    assert.equal(r.codigo, 2, destino)
    assert.equal(r.llamadas.length, 0, destino)
  }
})

test('C7 · con el entorno de prd no envía nada', async () => {
  for (const marca of [{ DOPPLER_CONFIG: 'prd' }, { DOPPLER_ENVIRONMENT: 'prd' }]) {
    for (const argv of [['a.json'], ['a.json', '--destino', 'dev']]) {
      const r = await correr({ env: { ...DEV, ...marca }, argv })
      assert.equal(r.codigo, 2)
      assert.equal(r.llamadas.length, 0)
    }
  }
})

test('C8 · sin TV_SECRET → 2 sin enviar', async () => {
  for (const env of [{}, { TV_SECRET: '' }]) {
    const r = await correr({ env })
    assert.equal(r.codigo, 2)
    assert.equal(r.llamadas.length, 0)
    assert.ok(r.lineas.some((l) => l.includes('TV_SECRET')))
  }
})

test('C9 · entrada inválida → 2 sin enviar', async () => {
  const casos = [
    { leer: async () => { throw new Error('ENOENT') } },
    ...['no es json', '[]', '[1]', '"texto"', JSON.stringify([A, null])].map((archivo) => ({ archivo })),
    { argv: [] },
    { argv: ['a.json', '--opcion-rara'] },
    { argv: ['a.json', '--ip'] },
  ]
  for (const [i, caso] of casos.entries()) {
    const r = await correr(caso)
    assert.equal(r.codigo, 2, `caso ${i}`)
    assert.equal(r.llamadas.length, 0, `caso ${i}`)
    if (caso.argv && caso.argv.length === 0) assert.ok(r.lineas[0].startsWith('uso:'))
  }
})

test('C10 · --secreto-malo con el 401 esperado', async () => {
  const r = await correr({ argv: ['a.json', '--secreto-malo', '--esperar', '401'], fetch: responde(401) })
  assert.equal(r.codigo, 0)
  const { k } = cuerpo(r.llamadas[0])
  assert.equal(typeof k, 'string')
  assert.ok(k.length > 0)
  assert.notEqual(k, SECRETO)
  assert.equal(r.lineas.at(-1), 'tv-sim: 1/1 con el código esperado 401')
})

test('C11 · código esperado y código de salida', async () => {
  const mixto = await correr({ archivo: [A, B], fetch: async (_u, _o, n) => new Response('{}', { status: n === 1 ? 200 : 500 }) })
  assert.equal(mixto.codigo, 1)
  assert.equal(mixto.llamadas.length, 2)
  assert.match(mixto.lineas[1], /→ 500 en \d+ ms$/)
  assert.equal(mixto.lineas.at(-1), 'tv-sim: 1/2 con el código esperado 200')
  assert.equal((await correr({ argv: ['a.json', '--esperar', '403'], fetch: responde(403) })).codigo, 0)
  for (const argv of [['a.json', '--esperar', 'abc'], ['a.json', '--esperar', '99'], ['a.json', '--esperar']]) {
    const r = await correr({ argv })
    assert.equal(r.codigo, 2, argv.join(' '))
    assert.equal(r.llamadas.length, 0, argv.join(' '))
  }
})

test('C12 · sin respuesta: corte a los 3 s o error de red', async () => {
  const r = await correr({
    archivo: [A, B],
    fetch: async (_u, _o, n) => {
      if (n === 1) throw Object.assign(new Error('timeout'), { name: 'TimeoutError' })
      throw new TypeError('fetch failed')
    },
  })
  assert.equal(r.codigo, 1)
  assert.equal(r.llamadas.length, 2)
  assert.ok(r.lineas[0].endsWith('→ sin respuesta (corte a los 3 s)'), r.lineas[0])
  assert.ok(r.lineas[1].endsWith('→ sin respuesta (error de red)'), r.lineas[1])
})

test('C13 · el secreto nunca se escribe', async () => {
  const conK = await correr({ archivo: { ...A, k: 'k-del-archivo' } })
  assert.equal(cuerpo(conK.llamadas[0]).k, SECRETO)
  const malo = await correr({ argv: ['a.json', '--secreto-malo', '--esperar', '401'], fetch: responde(401) })
  const kMalo = cuerpo(malo.llamadas[0]).k
  const archivo = { ...A, k: 'k-del-archivo' }
  const casos = [
    { archivo },
    { archivo: [archivo, B] },
    { archivo, argv: ['a.json', '--duplicado'] },
    { archivo, argv: ['a.json', '--ninguna'] },
    { archivo, env: DEV, argv: ['a.json', '--destino', 'dev'] },
    { archivo, argv: ['a.json', '--destino', 'dev'] },
    { archivo, env: { ...DEV, DOPPLER_CONFIG: 'prd' } },
    { archivo: `{"k":"k-del-archivo", "x": ${SECRETO}` },
    { archivo, argv: ['a.json', '--secreto-malo'], fetch: responde(401) },
    { archivo, fetch: responde(500) },
    { archivo, fetch: async () => { throw new TypeError(`fallo con ${SECRETO} y k-del-archivo`) } },
    { archivo, argv: ['a.json', '--opcion-rara'] },
  ]
  const lineas = [...conK.lineas, ...malo.lineas]
  for (const caso of casos) lineas.push(...(await correr(caso)).lineas)
  assert.ok(lineas.length > 10)
  for (const linea of lineas) {
    for (const secreto of [SECRETO, 'k-del-archivo', kMalo]) assert.ok(!linea.includes(secreto), 'una línea escribe un secreto')
  }
})

function proceso(args) {
  const env = { ...process.env }
  delete env.TV_SECRET
  delete env.NODE_TEST_CONTEXT
  try {
    const salida = execFileSync(process.execPath, args, { cwd: RAIZ, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { codigo: 0, salida }
  } catch (e) {
    return { codigo: e.status, salida: `${e.stdout}${e.stderr}` }
  }
}

test('C14 · corre con node y al importarse no envía nada', () => {
  const sinArgumentos = proceso(['scripts/tv-sim.ts'])
  assert.equal(sinArgumentos.codigo, 2)
  assert.ok(sinArgumentos.salida.includes('uso:'))
  assert.equal(proceso(['scripts/tv-sim.ts', '/no/existe/aviso.json']).codigo, 2)
  const guion = [
    "globalThis.fetch = async () => { process.stdout.write('LLAMO-A-FETCH'); return new Response('') }",
    `await import(${JSON.stringify(pathToFileURL(SCRIPT).href)})`,
  ].join('\n')
  const importado = proceso(['--no-warnings', '--input-type=module', '-e', guion])
  assert.deepEqual(importado, { codigo: 0, salida: '' })
})

test('C15 · solo node:* y sin URL de proyecto', () => {
  const lineas = readFileSync(SCRIPT, 'utf8').split('\n')
  const ajenos = lineas.filter((l) => /^import /.test(l) && !/from 'node:[a-z/_]+'/.test(l))
  assert.deepEqual(ajenos, [])
  assert.deepEqual(lineas.filter((l) => /vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co/.test(l)), [])
  assert.ok(lineas.some((l) => l.includes('process.argv[1]')))
})
