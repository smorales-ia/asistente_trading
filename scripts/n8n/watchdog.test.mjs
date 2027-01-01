// RF-31 C7: bloque puro de RD-watchdog. Sin red, con datos inventados.
import { describe, expect, it } from 'vitest'
import { notificacionesDeProblemas } from './watchdog.mjs'

describe('RF-31 · RD-watchdog', () => {
  it('RF-31 · C7 · un 🔴 emergency por problema, sin decidir nada', () => {
    const problemas = [
      { tipo: 'sin_latido', sujeto: 'NAS100USD' },
      { tipo: 'alerta_por_expirar', sujeto: 'e5_xauusd_1d' },
    ]
    expect(notificacionesDeProblemas(problemas)).toEqual(
      problemas.map((p) => ({
        tipo: 'sistema',
        prioridad: 'emergency',
        canal: 'pushover',
        payload: { problema: p.tipo, sujeto: p.sujeto },
      })),
    )
    expect(notificacionesDeProblemas([])).toEqual([])
  })
})
