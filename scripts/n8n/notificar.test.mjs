// Bloque puro de `RD-notificar` (RF-29 C18 a C20 · RF-31 C1, C3 a C6). Sin red, con valores inventados.
// Contrato de RF-29 (es el que firma la base): las dos specs chocan en la forma de `verificarFirma` y en el
// callback; mandan la firma `verificarFirma({ cuerpo, firma, secreto, crypto })` y el callback con `&firma=`.
import * as crypto from 'node:crypto'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { armarEnvio, armarPushover, respuestaFirma, resultadoEnvio, verificarFirma } from './notificar.mjs'

const SECRETO = 'secreto-hmac-de-prueba'
const ID = '33333333-3333-3333-3333-333333333333'
const CUERPO = `{"notificacion_id": "${ID}"}`
const hmac = (texto, secreto = SECRETO) => createHmac('sha256', secreto).update(texto).digest('hex')

const fuente = () => readFileSync(new URL('./notificar.mjs', import.meta.url), 'utf8')
const bloquePuro = () => fuente().split('// <rd-puro>')[1].split('// </rd-puro>')[0]

describe('RF-29 · RD-notificar', () => {
  it('RF-29 · C18 · firma que no calza → 401', () => {
    const firma = hmac(CUERPO)
    expect(verificarFirma({ cuerpo: CUERPO, firma, secreto: SECRETO, crypto })).toBe(true)
    expect(respuestaFirma({ cuerpo: CUERPO, firma, secreto: SECRETO, crypto })).toBeNull()
    const malos = [
      { cuerpo: CUERPO.replace('3333', '3334'), firma },
      { cuerpo: CUERPO, firma: hmac(CUERPO, 'otro-secreto') },
      { cuerpo: CUERPO, firma: '' },
      { cuerpo: CUERPO, firma: undefined },
      { cuerpo: CUERPO, firma: 'abc' },
    ]
    for (const m of malos) {
      expect(verificarFirma({ ...m, secreto: SECRETO, crypto })).toBe(false)
      expect(respuestaFirma({ ...m, secreto: SECRETO, crypto })).toEqual({ status: 401, cuerpo: { ok: false } })
    }
  })

  it('RF-29 · C19 · Pushover emergency con retry, expire y callback', () => {
    const armar = (prioridad) =>
      armarPushover({
        notificacion: { id: ID, prioridad },
        asunto: 'A',
        texto: 'B',
        token: 'token-de-prueba',
        usuario: 'usuario-de-prueba',
        urlSupabase: 'http://host.docker.internal:54321',
        secreto: SECRETO,
        crypto,
      })
    const base = { token: 'token-de-prueba', user: 'usuario-de-prueba', title: 'A', message: 'B' }
    expect(armar('emergency')).toEqual({
      url: 'https://api.pushover.net/1/messages.json',
      cuerpo: {
        ...base,
        priority: 2,
        retry: 60,
        expire: 7200,
        callback: `http://host.docker.internal:54321/functions/v1/ingest-pushover?id=${ID}&firma=${hmac(ID)}`,
      },
    })
    expect(armar('alta').cuerpo).toEqual({ ...base, priority: 1 })
    expect(armar('normal').cuerpo).toEqual({ ...base, priority: 0 })
  })

  it('RF-29 · C20 · bloque puro copiable al nodo Code', () => {
    const texto = fuente()
    expect(texto.split('// <rd-puro>')).toHaveLength(2)
    expect(texto.split('// </rd-puro>')).toHaveLength(2)
    expect(texto.indexOf('// <rd-puro>')).toBeLessThan(texto.indexOf('// </rd-puro>'))
    const bloque = bloquePuro()
    expect(bloque).not.toMatch(/\bimport\b|\bexport\b|require\(/)
    for (const f of ['verificarFirma', 'respuestaFirma', 'firmarId', 'armarPushover']) expect(bloque).toContain(f)
    expect(texto).toContain('timingSafeEqual')
  })
})

describe('RF-31 · RD-notificar', () => {
  const fila = { id: 'n-1', tipo: 'senal', prioridad: 'normal', canal: 'email', payload: { x: 1 } }
  const config = {
    de: 'radar@ejemplo.invalid',
    para: 'dueno@ejemplo.invalid',
    urlBase: 'http://localhost:54321',
    secreto: SECRETO,
    crypto,
  }
  const dobles = () => ({
    email: vi.fn(() => ({ asunto: 'Asunto de prueba', html: '<p>Prueba</p>' })),
    push: vi.fn(() => ({ titulo: 'Título de prueba', mensaje: 'Mensaje de prueba' })),
  })
  const push = { ...fila, canal: 'pushover', tipo: 'sistema', prioridad: 'emergency' }

  it('RF-31 · C1 · firma válida, de otro secreto, ausente y de otro largo', () => {
    const cuerpo = '{"id":"00000000-0000-4000-8000-000000000001"}'
    const secreto = 'secreto-de-prueba-no-real'
    const inyectado = { createHmac: crypto.createHmac, timingSafeEqual: crypto.timingSafeEqual }
    const ver = (firma) => verificarFirma({ cuerpo, firma, secreto, crypto: inyectado })
    expect(ver(hmac(cuerpo, secreto))).toBe(true)
    expect(ver(hmac(cuerpo, 'otro-secreto'))).toBe(false)
    expect(ver(undefined)).toBe(false)
    expect(ver('abc')).toBe(false)
    expect(bloquePuro()).toContain('timingSafeEqual')
  })

  it('RF-31 · C3 · email por Resend con la plantilla del tipo', () => {
    const plantillas = dobles()
    expect(armarEnvio(fila, config, plantillas)).toEqual({
      canal: 'email',
      notificacion_id: 'n-1',
      cuerpo: {
        from: 'radar@ejemplo.invalid',
        to: ['dueno@ejemplo.invalid'],
        subject: 'Asunto de prueba',
        html: '<p>Prueba</p>',
      },
    })
    expect(plantillas.email).toHaveBeenCalledTimes(1)
    expect(plantillas.email).toHaveBeenCalledWith('senal', { x: 1 })
  })

  it('RF-31 · C4 · Pushover emergency con retry, expire y callback', () => {
    const envio = armarEnvio(push, config, dobles())
    expect(envio.canal).toBe('pushover')
    expect(envio.notificacion_id).toBe('n-1')
    expect(envio.cuerpo).toEqual({
      title: 'Título de prueba',
      message: 'Mensaje de prueba',
      priority: 2,
      retry: 60,
      expire: 7200,
      callback: `http://localhost:54321/functions/v1/ingest-pushover?id=n-1&firma=${hmac('n-1')}`,
    })
  })

  it('RF-31 · C5 · prioridades normal y alta, y sin fila no se envía', () => {
    for (const [prioridad, priority] of [['normal', 0], ['alta', 1]]) {
      expect(armarEnvio({ ...push, prioridad }, config, dobles()).cuerpo).toEqual({
        title: 'Título de prueba',
        message: 'Mensaje de prueba',
        priority,
      })
    }
    const plantillas = dobles()
    expect(armarEnvio(null, config, plantillas)).toBeNull()
    expect(plantillas.email).not.toHaveBeenCalled()
    expect(plantillas.push).not.toHaveBeenCalled()
  })

  it('RF-31 · C6 · resultado del envío sin el cuerpo de la respuesta', () => {
    const tres = [
      resultadoEnvio('n-1', 202, '{"detalle":"detalle-interno-de-prueba"}'),
      resultadoEnvio('n-1', 500, '{"detalle":"detalle-interno-de-prueba"}'),
      resultadoEnvio('n-1', undefined, ''),
    ]
    expect(tres).toEqual([
      { notificacion_id: 'n-1', ok: true, error: null },
      { notificacion_id: 'n-1', ok: false, error: 'http_500' },
      { notificacion_id: 'n-1', ok: false, error: 'sin_respuesta' },
    ])
    expect(JSON.stringify(tres)).not.toContain('detalle-interno-de-prueba')
  })
})
