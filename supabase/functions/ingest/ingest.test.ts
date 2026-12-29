// RF-21 · Edge Function `ingest` (webhook de TradingView): C1 a C11. Sin red ni base: `insertar` es un mock.
//   crearIngest({ secreto, insertar }) → (req: Request) => Promise<Response>
//   insertar(fila) → Promise<{ error: null | { code, message } }>
//   compararSecreto(a, b) → boolean | Promise<boolean>
import { afterEach, describe, expect, it, vi } from 'vitest'
import { compararSecreto, crearIngest, IPS_TRADINGVIEW } from './ingest.ts'

const SECRETO = 'k-prueba-123'
const IPS = ['52.89.214.238', '34.212.75.30', '54.218.53.128', '52.32.178.7']
const IP = '52.89.214.238'
const CUERPO = {
  v: 1, s: 'ninguna', sym: 'OANDA:XAUUSD', t: 1798063200000, c: 2650.5, ema20: 2640.1, ema50: 2620.3, ema200: 2500.7,
  rsi14: 55.2, atr14: 30.4, hi: 2700, lo: 2600, k: SECRETO,
}
const { k: _k, ...SIN_K } = CUERPO

const ok = () => vi.fn(async (_fila: unknown): Promise<{ error: unknown }> => ({ error: null }))

function pedido(cuerpo: unknown = CUERPO, ip: string | null = IP, metodo = 'POST'): Request {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (ip !== null) headers['x-forwarded-for'] = ip
  const init: RequestInit = { method: metodo, headers }
  if (metodo !== 'GET') init.body = typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)
  return new Request('http://localhost/functions/v1/ingest', init)
}

async function enviar(manejar: (r: Request) => Promise<Response>, req: Request): Promise<{ status: number; texto: string }> {
  const r = await manejar(req)
  return { status: r.status, texto: await r.text() }
}

const KO = '{"ok":false}'
const sin = (s: string, v: unknown): Record<string, unknown> => {
  const o: Record<string, unknown> = { ...CUERPO, [s]: v }
  if (v === undefined) delete o[s]
  return o
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('RF-21 · ingest', () => {
  it('C1 · IP fuera de la lista o sin cabecera → 403', async () => {
    const insertar = ok()
    const manejar = crearIngest({ secreto: SECRETO, insertar })
    for (const ip of ['203.0.113.5', null]) {
      expect(await enviar(manejar, pedido(CUERPO, ip))).toEqual({ status: 403, texto: KO })
    }
    expect(insertar).not.toHaveBeenCalled()
  })

  it('C2 · IP de TradingView y secreto bueno → 200 y una fila', async () => {
    expect([...IPS_TRADINGVIEW].sort()).toEqual([...IPS].sort())
    const insertar = ok()
    const manejar = crearIngest({ secreto: SECRETO, insertar })
    const cabeceras = [...IPS, '52.89.214.238, 10.0.0.1']
    for (const [n, cabecera] of cabeceras.entries()) {
      expect(await enviar(manejar, pedido(CUERPO, cabecera))).toEqual({ status: 200, texto: '{"ok":true}' })
      expect(insertar).toHaveBeenCalledTimes(n + 1)
      const fila = insertar.mock.calls[n]?.[0] as Record<string, unknown>
      expect(fila).toStrictEqual({
        alert_name: 'ninguna',
        symbol: 'OANDA:XAUUSD',
        bar_time: '2026-12-23T22:00:00.000Z',
        payload: SIN_K,
        ip_origen: cabecera.split(',')[0],
      })
      expect(Object.keys(fila['payload'] as object)).toHaveLength(12)
      expect(fila['payload']).not.toHaveProperty('k')
    }
  })

  it('C3 · secreto malo, ausente o cuerpo inválido → 401', async () => {
    const insertar = ok()
    const manejar = crearIngest({ secreto: SECRETO, insertar })
    for (const cuerpo of [sin('k', 'k-prueba-124'), sin('k', undefined), sin('k', 123), 'no es json']) {
      expect(await enviar(manejar, pedido(cuerpo))).toEqual({ status: 401, texto: KO })
    }
    expect(insertar).not.toHaveBeenCalled()
  })

  it('C4 · compararSecreto: true solo si son iguales, comparando los resúmenes SHA-256', async () => {
    const digest = vi.spyOn(crypto.subtle, 'digest')
    expect(await compararSecreto(SECRETO, SECRETO)).toBe(true)
    expect(digest.mock.calls.length).toBeGreaterThanOrEqual(2)
    for (const otro of ['k-prueba-12', 'k-prueba-1234', '']) {
      expect(await compararSecreto(SECRETO, otro)).toBe(false)
    }
  })

  it('C5 · faltan campos de la clave única → 400', async () => {
    const insertar = ok()
    const manejar = crearIngest({ secreto: SECRETO, insertar })
    for (const cuerpo of [sin('sym', undefined), sin('sym', ''), sin('s', undefined), sin('t', 'ayer')]) {
      expect(await enviar(manejar, pedido(cuerpo))).toEqual({ status: 400, texto: KO })
    }
    expect(insertar).not.toHaveBeenCalled()
  })

  it('C6 · duplicado → 200 sin error', async () => {
    const insertar = ok()
    insertar
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate key value violates unique constraint' } })
    const manejar = crearIngest({ secreto: SECRETO, insertar })
    for (let n = 0; n < 2; n++) {
      expect(await enviar(manejar, pedido())).toEqual({ status: 200, texto: '{"ok":true}' })
    }
    expect(insertar).toHaveBeenCalledTimes(2)
    expect(insertar.mock.calls[1]?.[0]).toStrictEqual(insertar.mock.calls[0]?.[0])
  })

  it('C7 · error de la base → 500 sin detalle', async () => {
    const conError = ok()
    conError.mockResolvedValue({ error: { code: 'XX000', message: 'detalle-interno-db' } })
    const rechaza = ok()
    rechaza.mockRejectedValue(new Error('detalle-interno-db'))
    for (const insertar of [conError, rechaza]) {
      const r = await enviar(crearIngest({ secreto: SECRETO, insertar }), pedido())
      expect(r).toEqual({ status: 500, texto: KO })
      expect(insertar).toHaveBeenCalledTimes(1)
    }
  })

  it('C8 · sin TV_SECRET configurado → 500', async () => {
    for (const secreto of ['', undefined]) {
      const insertar = ok()
      const manejar = crearIngest({ secreto: secreto as string, insertar })
      expect(await enviar(manejar, pedido())).toEqual({ status: 500, texto: KO })
      expect(insertar).not.toHaveBeenCalled()
    }
  })

  it('C9 · el log no imprime el secreto', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    const bien = crearIngest({ secreto: SECRETO, insertar: ok() })
    const duplicado = ok()
    duplicado.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } })
    const falla = ok()
    falla.mockResolvedValue({ error: { code: 'XX000', message: 'detalle-interno-db' } })
    const rechaza = ok()
    rechaza.mockRejectedValue(new Error('detalle-interno-db'))
    const respuestas: string[] = []
    const probar = async (m: (r: Request) => Promise<Response>, req: Request) => respuestas.push((await enviar(m, req)).texto)

    for (const ip of ['203.0.113.5', null]) await probar(bien, pedido(CUERPO, ip))
    for (const ip of IPS) await probar(bien, pedido(CUERPO, ip))
    for (const c of [sin('k', 'k-prueba-124'), sin('k', undefined), sin('k', 123), 'no es json', `{"k":"${SECRETO}",`]) await probar(bien, pedido(c))
    for (const c of [sin('sym', undefined), sin('sym', ''), sin('s', undefined), sin('t', 'ayer')]) await probar(bien, pedido(c))
    await probar(crearIngest({ secreto: SECRETO, insertar: duplicado }), pedido())
    await probar(crearIngest({ secreto: SECRETO, insertar: falla }), pedido())
    await probar(crearIngest({ secreto: SECRETO, insertar: rechaza }), pedido())
    await probar(crearIngest({ secreto: '', insertar: ok() }), pedido())
    for (const metodo of ['GET', 'PUT']) await probar(bien, pedido(CUERPO, IP, metodo))

    expect(respuestas.length).toBeGreaterThan(20)
    const escrito = espias.flatMap((e) => e.mock.calls.flat()).map((a) => `${String(a)} ${JSON.stringify(a)}`)
    for (const texto of [...escrito, ...respuestas]) {
      expect(texto).not.toContain(SECRETO)
      expect(texto).not.toContain('k-prueba-124')
    }
  })

  it('C10 · solo POST', async () => {
    const insertar = ok()
    const manejar = crearIngest({ secreto: SECRETO, insertar })
    for (const metodo of ['GET', 'PUT']) {
      expect(await enviar(manejar, pedido(CUERPO, IP, metodo))).toEqual({ status: 405, texto: KO })
    }
    expect(insertar).not.toHaveBeenCalled()
  })

  it('C11 · responde en menos de 300 ms', async () => {
    const manejar = crearIngest({ secreto: SECRETO, insertar: ok() })
    const req = pedido()
    const inicio = performance.now()
    const r = await manejar(req)
    expect(performance.now() - inicio).toBeLessThan(300)
    expect(r.status).toBe(200)
  })

  // Tanda 3 (tarea 152): el aviso de Spec §4.6. Fija un comportamiento que ya existe (spec RF-21 §6).
  it('RF-21 · C1 · contrato del aviso de §4.6 (sym sin prefijo, alert_name = s)', async () => {
    const aviso = {
      v: 1, s: 'largo', sym: 'XAUUSD', t: 1772575200000, c: 1995, ema20: 1980, ema50: 1960, ema200: 1900, rsi14: 55,
      atr14: 20, hi: 2000, lo: 1990, k: SECRETO,
    }
    const { k: _secreto, ...sinK } = aviso
    const insertar = ok()
    const manejar = crearIngest({ secreto: SECRETO, insertar })
    for (const s of ['largo', 'corto']) {
      expect(await enviar(manejar, pedido({ ...aviso, s }))).toEqual({ status: 200, texto: '{"ok":true}' })
    }
    expect(insertar).toHaveBeenCalledTimes(2)
    const filas = insertar.mock.calls.map((c) => c[0] as Record<string, unknown>)
    const primera = {
      alert_name: 'largo',
      symbol: 'XAUUSD',
      bar_time: '2026-03-03T22:00:00.000Z',
      payload: sinK,
      ip_origen: IP,
    }
    expect(filas[0]).toStrictEqual(primera)
    expect(filas[1]).toStrictEqual({ ...primera, alert_name: 'corto', payload: { ...sinK, s: 'corto' } })
    for (const fila of filas) {
      expect(fila['alert_name']).not.toBe('e5_xauusd_1d')
      expect(Object.keys(fila['payload'] as object)).toHaveLength(12)
    }
  })
})
