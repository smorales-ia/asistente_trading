import { describe, expect, it, vi } from 'vitest'
import { BUCKET_DATOS, RUTA_MANIFIESTO, cargarManifiesto } from './manifiesto.ts'

// RF-17 · C10 a C12. Contrato: `cargarManifiesto(cliente)` → `{ estado: 'ok', entradas } | { estado: 'vacio' } | { estado: 'error' }`;
// la raíz de manifest.json es un arreglo de entradas con las 7 claves de RF-03.
const HASH = 'c'.repeat(64)
const ENTRADAS = [
  { path: 'data/raw/yahoo/GSPC/1d/2024-01.json', source_url: 'https://ejemplo.invalid/a', downloaded_at_utc: '2026-11-26T20:00:00Z', rows: 21, first_ts: '2024-01-02T00:00:00Z', last_ts: '2024-01-31T00:00:00Z', sha256: HASH },
  { path: 'data/raw/yahoo/GSPC/1d/2024-02.json', source_url: 'https://ejemplo.invalid/b', downloaded_at_utc: '2026-11-26T20:01:00Z', rows: 1234, first_ts: '2024-02-01T00:00:00Z', last_ts: '2024-02-29T00:00:00Z', sha256: HASH },
]

function doble(resp: { data: Blob | null; error: unknown } | 'lanza') {
  const download = vi.fn(async (_ruta: string) => {
    if (resp === 'lanza') throw new Error('detalle interno')
    return resp
  })
  const prohibido = (n: string) => vi.fn(() => {
    throw new Error(`prohibido: ${n}`)
  })
  const bucket = { download, upload: prohibido('upload'), remove: prohibido('remove'), update: prohibido('update') }
  const storage = { from: vi.fn((_b: string) => bucket) }
  return { cliente: { storage, from: prohibido('from'), rpc: prohibido('rpc') }, download, storage, bucket }
}
const blob = (texto: string): { data: Blob; error: null } => ({ data: new Blob([texto]), error: null })

describe('RF-17 · lector del manifiesto', () => {
  it('C10 · baja data/manifest.json del bucket datos-mercado', async () => {
    expect(BUCKET_DATOS).toBe('datos-mercado')
    expect(RUTA_MANIFIESTO).toBe('data/manifest.json')
    const d = doble(blob(JSON.stringify(ENTRADAS)))
    const r = await cargarManifiesto(d.cliente as never)
    expect(r).toEqual({ estado: 'ok', entradas: ENTRADAS })
    expect(d.storage.from).toHaveBeenCalledTimes(1)
    expect(d.storage.from).toHaveBeenCalledWith('datos-mercado')
    expect(d.download).toHaveBeenCalledTimes(1)
    expect(d.download).toHaveBeenCalledWith('data/manifest.json')
    expect(d.bucket.upload).not.toHaveBeenCalled()
    expect(d.bucket.remove).not.toHaveBeenCalled()
    expect(d.bucket.update).not.toHaveBeenCalled()
    expect(d.cliente.from).not.toHaveBeenCalled()
    expect(d.cliente.rpc).not.toHaveBeenCalled()
  })

  it('C11 · sin manifiesto o sin entradas', async () => {
    expect(await cargarManifiesto(doble({ data: null, error: { message: 'Object not found', statusCode: '404' } }).cliente as never)).toEqual({ estado: 'vacio' })
    expect(await cargarManifiesto(doble(blob('[]')).cliente as never)).toEqual({ estado: 'vacio' })
  })

  it('C12 · descarga fallida o manifiesto con otra forma', async () => {
    const sinSha = [{ ...ENTRADAS[0]!, sha256: undefined }]
    const casos: [string, ReturnType<typeof doble>][] = [
      ['(a) error 500', doble({ data: null, error: { message: 'detalle interno', statusCode: '500' } })],
      ['(b) lanza', doble('lanza')],
      ['(c) no es JSON', doble(blob('{no es json'))],
      ['(d) raíz que no es arreglo', doble(blob('{"entradas":[]}'))],
      ['(e) entrada sin sha256', doble(blob(JSON.stringify(sinSha)))],
    ]
    for (const [nombre, d] of casos) {
      const r = await cargarManifiesto(d.cliente as never)
      expect(r, nombre).toEqual({ estado: 'error' })
      expect(JSON.stringify(r)).not.toContain('detalle interno')
    }
  })
})
