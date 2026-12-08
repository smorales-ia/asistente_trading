import { describe, expect, it, vi } from 'vitest'
import { cargarPreregistro } from './preregistro.ts'

// RF-17 · C1 a C3. Contrato: `cargarPreregistro(cliente)` → `{ estado: 'ok', preregistro } | { estado: 'vacio' } | { estado: 'error' }`.
const FILA = {
  canonical_hash: 'f'.repeat(64), tag_git: 'prereg-2026-11-27', contenido_md: 'Texto de prueba del pre-registro',
  firmado_en: '2026-11-27T15:30:00Z', firmado_por: 'usuario-de-prueba', oos_corrido: false,
}

function doble(respuesta: { data: unknown; error: unknown } | 'lanza') {
  const llamadas: { m: string; a: unknown[] }[] = []
  const tablas: string[] = []
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'order', 'limit', 'single', 'maybeSingle']) {
    q[m] = (...a: unknown[]) => {
      llamadas.push({ m, a })
      return q
    }
  }
  q['then'] = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
    (respuesta === 'lanza' ? Promise.reject(new Error('detalle interno')) : Promise.resolve(respuesta)).then(ok, ko)
  const prohibido = (n: string) => vi.fn(() => {
    throw new Error(`prohibido: ${n}`)
  })
  const cliente = {
    from: vi.fn((t: string) => {
      tablas.push(t)
      return q
    }),
    rpc: prohibido('rpc'),
  }
  return { cliente, llamadas, tablas }
}

describe('RF-17 · lector del pre-registro', () => {
  it('C1 · lee la fila vigente de preregistros', async () => {
    const d = doble({ data: FILA, error: null })
    const r = await cargarPreregistro(d.cliente as never)
    expect(r).toEqual({ estado: 'ok', preregistro: FILA })
    expect(d.tablas).toEqual(['preregistros'])
    const select = String(d.llamadas.find((x) => x.m === 'select')!.a[0])
    for (const c of ['canonical_hash', 'tag_git', 'contenido_md', 'firmado_en', 'firmado_por', 'oos_corrido']) expect(select).toContain(c)
    expect(d.llamadas.some((x) => x.m === 'eq' && x.a[0] === 'vigente' && x.a[1] === true)).toBe(true)
    expect(d.llamadas.some((x) => ['insert', 'update', 'upsert', 'delete'].includes(x.m))).toBe(false)
    expect(d.cliente.rpc).not.toHaveBeenCalled()
  })

  it('C2 · sin pre-registro vigente', async () => {
    expect(await cargarPreregistro(doble({ data: null, error: null }).cliente as never)).toEqual({ estado: 'vacio' })
  })

  it('C3 · error de la base sin detalles técnicos', async () => {
    const a = await cargarPreregistro(doble({ data: null, error: { message: 'detalle interno', code: 'PGRST301' } }).cliente as never)
    expect(a).toEqual({ estado: 'error' })
    expect(JSON.stringify(a)).not.toMatch(/detalle interno|PGRST301/)
    const b = await cargarPreregistro(doble('lanza').cliente as never)
    expect(b).toEqual({ estado: 'error' })
    expect(JSON.stringify(b)).not.toContain('detalle interno')
  })
})
