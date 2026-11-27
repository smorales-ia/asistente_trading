import type { Posicion } from './types'

export type ReglaGuardian = Posicion['ultima_regla_guardian']
export type MotivoCierre = NonNullable<Posicion['motivo_cierre']>

export const reglasGuardian: Record<ReglaGuardian, { texto: string; aviso: boolean; accion: string | null }> = {
  ninguna: { texto: 'Sin aviso', aviso: false, accion: null },
  t15: { texto: 'Día 15 sin +1R', aviso: true, accion: 'Cierra a mercado en tu ventana' },
  ema50: { texto: 'Cierre bajo EMA50', aviso: true, accion: 'Cierra a mercado en tu ventana' },
  t25: { texto: 'Día 25', aviso: true, accion: 'Cierra a mercado en tu ventana' },
  gap: { texto: 'Gap en el stop', aviso: true, accion: 'Confirma en tu broker el cierre por gap' },
  be: { texto: 'Breakeven', aviso: false, accion: null },
}

export function tieneAviso(p: Posicion) {
  return reglasGuardian[p.ultima_regla_guardian].aviso
}

export function ordenarPosiciones(posiciones: Posicion[]) {
  return [...posiciones].sort((a, b) => Number(tieneAviso(b)) - Number(tieneAviso(a)) || b.dias - a.dias)
}

export const motivosCierre: { valor: MotivoCierre; texto: string }[] = [
  { valor: 'stop', texto: 'Stop' },
  { valor: 'tp', texto: 'Objetivo' },
  { valor: 'be', texto: 'Breakeven' },
  { valor: 'trail', texto: 'Trailing' },
  { valor: 't15', texto: 'Día 15' },
  { valor: 't25', texto: 'Día 25' },
  { valor: 'ema50', texto: 'EMA50' },
  { valor: 'gap', texto: 'Gap' },
  { valor: 'manual', texto: 'Manual' },
]

export function motivoSugerido(regla: ReglaGuardian): MotivoCierre | '' {
  if (regla === 't15' || regla === 't25' || regla === 'ema50' || regla === 'gap') return regla
  return ''
}

/** En largo el stop solo sube; en corto solo baja. */
export function stopAFavor(p: Pick<Posicion, 'lado' | 'stop_actual'>, nuevo: number) {
  return p.lado === 'largo' ? nuevo > p.stop_actual : nuevo < p.stop_actual
}
