// RF-29 C21 a C24: callback de Pushover (`ingest-pushover`). Sin red ni base: `confirmar` es un mock.
//   crearConfirmar({ secreto, confirmar }) → (req: Request) => Promise<Response>
//   confirmar(id, confirmadaEnIso) → Promise<boolean>
//   firmaValida(id, firma, secreto) → Promise<boolean>
import * as nodeCrypto from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { armarPushover } from '../../../scripts/n8n/notificar.mjs'
import { crearConfirmar, firmaValida } from './confirmar.ts'

const SECRETO = 'secreto-hmac-de-prueba'
const ID = '33333333-3333-3333-3333-333333333333'
const firmaDe = (id: string) => nodeCrypto.createHmac('sha256', SECRETO).update(id).digest('hex')
const FIRMA = firmaDe(ID)
const cambiada = (f: string) => f.slice(0, -1) + (f.endsWith('0') ? '1' : '0')
const FORMULARIO = 'receipt=r-prueba&acknowledged=1&acknowledged_at=1773789300&acknowledged_by=usuario-de-prueba'

const URL_CALLBACK = (): string =>
  armarPushover({
    notificacion: { id: ID, prioridad: 'emergency' },
    asunto: 'A',
    texto: 'B',
    token: 'token-de-prueba',
    usuario: 'usuario-de-prueba',
    urlSupabase: 'http://host.docker.internal:54321',
    secreto: SECRETO,
    crypto: nodeCrypto,
  }).cuerpo['callback' as never] as unknown as string

const base = 'http://host.docker.internal:54321/functions/v1/ingest-pushover'

function pedido(url = URL_CALLBACK(), cuerpo: string = FORMULARIO, metodo = 'POST'): Request {
  const init: RequestInit = { method: metodo, headers: { 'content-type': 'application/x-www-form-urlencoded' } }
  if (metodo !== 'GET') init.body = cuerpo
  return new Request(url, init)
}

const respuesta = async (r: Response) => ({ status: r.status, texto: await r.text() })
const ok = () => vi.fn(async (_id: string, _en: string) => true)

afterEach(() => {
  vi.restoreAllMocks()
})

async function invalidos(confirmar: ReturnType<typeof ok>) {
  const manejar = crearConfirmar({ secreto: SECRETO, confirmar })
  const casos: [number, Request][] = [
    [401, pedido(`${base}?id=${ID}&firma=${cambiada(FIRMA)}`)],
    [401, pedido(`${base}?id=${ID}`)],
    [401, pedido(`${base}?firma=${FIRMA}`)],
    [401, pedido(`${base}?id=${ID}&firma=${firmaDe('44444444-4444-4444-4444-444444444444')}`)],
    [405, pedido(URL_CALLBACK(), '', 'GET')],
    [400, pedido(URL_CALLBACK(), 'acknowledged=0&acknowledged_at=1773789300')],
    [400, pedido(URL_CALLBACK(), 'acknowledged=1')],
    [400, pedido(URL_CALLBACK(), 'acknowledged=1&acknowledged_at=ayer')],
  ]
  for (const [status, req] of casos) {
    const r = await respuesta(await manejar(req))
    expect(r.status).toBe(status)
    if (status === 401) expect(r.texto).toBe('{"ok":false}')
  }
  for (const secreto of ['', undefined]) {
    const r = await crearConfirmar({ secreto, confirmar })(pedido())
    expect(r.status).toBe(500)
  }
}

describe('RF-29 · ingest-pushover', () => {
  it('RF-29 · C21 · callback válido marca confirmada_en', async () => {
    for (const resultado of [true, false]) {
      const confirmar = vi.fn(async (_id: string, _en: string) => resultado)
      const r = await respuesta(await crearConfirmar({ secreto: SECRETO, confirmar })(pedido()))
      expect(r).toEqual({ status: 200, texto: '{"ok":true}' })
      expect(confirmar).toHaveBeenCalledTimes(1)
      expect(confirmar).toHaveBeenCalledWith(ID, '2026-03-17T23:15:00.000Z')
    }
  })

  it('RF-29 · C22 · firma mala, método, secreto o formulario inválidos', async () => {
    const confirmar = ok()
    await invalidos(confirmar)
    expect(confirmar).not.toHaveBeenCalled()
  })

  it('RF-29 · C23 · error sin detalle y sin secretos en el log', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    )
    const rechaza = vi.fn(async (_id: string, _en: string): Promise<boolean> => {
      throw new Error('detalle-interno-db')
    })
    const r = await respuesta(await crearConfirmar({ secreto: SECRETO, confirmar: rechaza })(pedido()))
    expect(r).toEqual({ status: 500, texto: '{"ok":false}' })
    expect(rechaza).toHaveBeenCalledTimes(1)
    await crearConfirmar({ secreto: SECRETO, confirmar: ok() })(pedido())
    await invalidos(ok())
    for (const argumento of espias.flatMap((e) => e.mock.calls).flat()) {
      for (const texto of [String(argumento), String(JSON.stringify(argumento))]) {
        for (const prohibido of [SECRETO, FIRMA, 'usuario-de-prueba']) expect(texto).not.toContain(prohibido)
      }
    }
  })

  it('RF-29 · C24 · firmaValida', async () => {
    expect(await firmaValida(ID, FIRMA, SECRETO)).toBe(true)
    expect(await firmaValida(ID, cambiada(FIRMA), SECRETO)).toBe(false)
  })
})
