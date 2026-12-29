// RF-29 C13 a C17: plantillas de los mensajes (Spec §8.3). Puras, sin red, con datos inventados.
// Formas de entrada que fija este test:
//   plantillaSenal({ senal, activo })
//   plantillaCerrar({ activo, posicion, regla, accion, dias, evaluacion })
//   plantillaSistema({ payload, datos })
//   plantillaSemana(payload) · plantillaInforme(payload)   (los `payload` de la cola)
//   renderizar(salida de `tomar_notificacion`) → { asunto, texto, html }
import { describe, expect, it } from 'vitest'
import {
  plantillaCerrar,
  plantillaInforme,
  plantillaSemana,
  plantillaSenal,
  plantillaSistema,
  renderizar,
} from './plantillas.ts'

const validaciones = (resultados: string[]) => resultados.map((resultado, i) => ({ regla: `RN-${i}`, resultado }))
const OCHO_OK = validaciones(Array<string>(8).fill('ok'))

const senal = {
  lado: 'largo',
  entrada: 4088.5,
  stop: 4021,
  objetivo: 4223.5,
  pasos: 6,
  riesgo_real_pct: 0.95,
  vence_en: '2026-03-18T21:00:00Z',
  validaciones: OCHO_OK,
}
const activo = { nombre: 'Oro', paso: 0.1, unidad: 'oz' as string | null }
const deSenal = (cambios: Record<string, unknown> = {}, unidad: string | null = 'oz') =>
  plantillaSenal({ senal: { ...senal, ...cambios }, activo: { ...activo, unidad } })
const linea = (m: { texto: string }, n: number) => m.texto.split('\n')[n]

const cerrar = {
  activo: { nombre: 'Nasdaq' },
  posicion: { lado: 'largo', abierta_en: '2026-10-29T23:00:00Z' },
  dias: 15,
  regla: 't15',
  accion: 'cerrar',
  evaluacion: { r_flotante: 0.4, financiacion_r: 0.17 } as { r_flotante: number; financiacion_r?: number },
}

const SIN_LATIDO =
  '🔴 SISTEMA · sin latido NAS100\n' +
  'La alerta de TradingView no llegó al cierre · Posibles causas: alerta expirada o pausada\n' +
  'Posiciones abiertas: 1 (stop en el broker ✓)'

const semana = {
  semana: '2026-12-21',
  escalon_riesgo_pct: 1,
  drawdown_pct: 3.2,
  eventos: [{ fecha_utc: '2026-12-23T13:30:00Z', pais: 'US', evento: 'IPC' }],
  posiciones_abiertas: 2,
  alertas_por_expirar: [{ alert_name: 'e5_xauusd_1d', vence_el: '2026-12-28' }],
}

describe('RF-29 · plantillas', () => {
  it('RF-29 · C13 · 🟢 señal con el formato literal de §8.3', () => {
    const lineas = [
      '🟢 SEÑAL · ORO · largo',
      'Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5',
      'Tamaño 6 pasos (0,6 oz) · riesgo 0,95 % · Vence: próximo cierre',
      'Validaciones: 8 de 8 ✓',
    ]
    expect(deSenal()).toEqual({ asunto: lineas[0], texto: lineas.join('\n'), html: lineas.join('<br>') })
    const corto = deSenal({ lado: 'corto' })
    expect(linea(corto, 0)).toMatch(/· corto$/)
    expect(linea(corto, 1)).toContain('(sell-stop)')
    expect(linea(deSenal({}, null), 2)).toBe('Tamaño 6 pasos (0,6) · riesgo 0,95 % · Vence: próximo cierre')
    const siete = deSenal({ validaciones: validaciones(['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'no_aplica']) })
    expect(linea(siete, 3)).toBe('Validaciones: 7 de 7 ✓')
    const fx = deSenal({ entrada: 1.105, stop: 1.09, objetivo: 1.135 })
    expect(linea(fx, 1)).toBe('Entrada 1,105 (buy-stop) · Stop 1,090 · Objetivo 1,135')
  })

  it('RF-29 · C14 · 🟠 cerrar con el formato literal de §8.3', () => {
    expect(plantillaCerrar(cerrar).texto).toBe(
      '🟠 CERRAR · NASDAQ · día 15\n' +
        'Posición largo del 29 oct · Regla: 15 días sin tocar +1R\n' +
        'Flotante +0,4R · financiación 0,17R · Acción: cerrar a mercado en tu ventana',
    )
    for (const [regla, texto] of [
      ['t25', 'Regla: día 25'],
      ['ema50', 'Regla: cierre diario contra EMA50'],
      ['be', 'Regla: BE según la variante aprobada'],
    ] as const) {
      expect(linea(plantillaCerrar({ ...cerrar, regla }), 1)).toBe(`Posición largo del 29 oct · ${texto}`)
    }
    expect(linea(plantillaCerrar({ ...cerrar, accion: 'mover_stop_be' }), 2)).toMatch(
      /· Acción: mover el stop a BE en tu ventana$/,
    )
    expect(linea(plantillaCerrar({ ...cerrar, evaluacion: { r_flotante: -0.3, financiacion_r: 0.17 } }), 2)).toMatch(
      /^Flotante -0,3R · /,
    )
    expect(linea(plantillaCerrar({ ...cerrar, evaluacion: { r_flotante: 0.4 } }), 2)).toBe(
      'Flotante +0,4R · Acción: cerrar a mercado en tu ventana',
    )
    const marzo = { ...cerrar, posicion: { lado: 'largo', abierta_en: '2026-03-03T02:00:00Z' } }
    expect(linea(plantillaCerrar(marzo), 1)).toContain('del 2 mar ·')
  })

  it('RF-29 · C15 · 🔴 sistema con el formato literal de §8.3', () => {
    const datos = { posiciones_abiertas: 1 }
    expect(plantillaSistema({ payload: { motivo: 'sin_latido', symbol: 'NAS100' }, datos }).texto).toBe(SIN_LATIDO)
    const noEnviado = plantillaSistema({ payload: { motivo: 'notificacion_fallida', tipo_original: 'cerrar' }, datos })
    expect(noEnviado.texto.split('\n').slice(0, 2)).toEqual([
      '🔴 SISTEMA · aviso no enviado',
      'El aviso cerrar no salió después de 3 intentos · Revisa el dashboard del radar',
    ])
    const otro = plantillaSistema({ payload: { motivo: 'otro', asunto: 'detectar con error', detalle: 'a <b> & c' }, datos })
    expect(otro.texto.split('\n').slice(0, 2)).toEqual(['🔴 SISTEMA · detectar con error', 'a <b> & c'])
    expect(otro.html).toContain('a &lt;b&gt; &amp; c')
    expect(otro.html).not.toContain('<b>')
  })

  it('RF-29 · C16 · semana e informe', () => {
    const s = plantillaSemana(semana)
    expect(s.asunto).toBe('RADAR · Semana 52')
    expect(s.texto).toBe(
      [
        'RADAR · Semana 52',
        'Escalón de riesgo 1,00 % · drawdown 3,2 %',
        'Eventos de los próximos 8 días: 1',
        '23 dic · US · IPC',
        'Posiciones abiertas: 2',
        'Alertas de TradingView por expirar: 1',
        'e5_xauusd_1d · vence el 28 dic',
      ].join('\n'),
    )
    const i = plantillaInforme({ mes: '2026-11', narrativa: 'Línea uno\nLínea dos' })
    expect(i.asunto).toBe('RADAR · Informe mensual · noviembre 2026')
    expect(i.texto).toBe(`${i.asunto}\nLínea uno\nLínea dos`)
  })

  it('RF-29 · C17 · renderizar elige la plantilla por tipo', () => {
    const n = (tipo: string, payload: Record<string, unknown>, datos: Record<string, unknown>) => ({
      id: '33333333-3333-3333-3333-333333333333',
      tipo,
      prioridad: 'normal',
      canal: 'email',
      intentos: 1,
      payload,
      datos,
    })
    expect(renderizar(n('senal', { senal_id: 's-1' }, { senal, activo }))).toEqual(deSenal())
    const payloadCerrar = { posicion_id: 'p-1', dia: '2026-11-13', regla: 't15', accion: 'cerrar', dias: 15 }
    expect(
      renderizar(
        n('cerrar', payloadCerrar, { posicion: cerrar.posicion, activo: cerrar.activo, evaluacion: cerrar.evaluacion }),
      ),
    ).toEqual(plantillaCerrar(cerrar))
    const sistema = { motivo: 'sin_latido', symbol: 'NAS100' }
    expect(renderizar(n('sistema', sistema, { posiciones_abiertas: 1 })).texto).toBe(SIN_LATIDO)
    expect(renderizar(n('semana', semana, {}))).toEqual(plantillaSemana(semana))
    const informe = { mes: '2026-11', narrativa: 'Línea uno' }
    expect(renderizar(n('informe', informe, {}))).toEqual(plantillaInforme(informe))
    expect(() => renderizar(n('otro', {}, {}))).toThrow()
  })

  // Puente con lo que encolan RD-watchdog (RF-31 C7), RD-semana (RF-31 C10) y RD-informe (RF-31 C15).
  it('RF-29 · C15 · también con el payload que encola RD-watchdog', () => {
    const datos = { posiciones_abiertas: 1 }
    expect(plantillaSistema({ payload: { problema: 'sin_latido', sujeto: 'NAS100' }, datos }).texto).toBe(SIN_LATIDO)
    for (const problema of ['job_sin_ok', 'alerta_por_expirar', 'notificacion_fallida']) {
      const m = plantillaSistema({ payload: { problema, sujeto: 'sujeto-de-prueba' }, datos })
      expect(m.asunto).toMatch(/^🔴 SISTEMA · /)
      expect(m.texto).toContain('sujeto-de-prueba')
      expect(m.texto).not.toMatch(/undefined|null/)
    }
  })

  it('RF-29 · C16 · también con los payload que encolan RD-semana y RD-informe', () => {
    const s = plantillaSemana({
      ...semana,
      semana: '53',
      lunes: '2026-12-28',
      alertas_por_expirar: ['e5_xauusd_1d'],
    })
    expect(s.asunto).toBe('RADAR · Semana 53')
    expect(s.texto).toContain('e5_xauusd_1d')
    expect(s.texto).not.toMatch(/undefined|NaN|Invalid/)
    const i = plantillaInforme({ mes: '2026-11', narrativa: null, metricas: [], informe_ruta: 'informes/2026-11.md' })
    expect(i.asunto).toBe('RADAR · Informe mensual · noviembre 2026')
    expect(i.texto).not.toMatch(/undefined|null/)
  })
})
