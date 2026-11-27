import type { NivelSemaforo } from '@/components/semaforo'

/** Verde bajo 2 %, ámbar desde 2 %, rojo al llegar al tope. */
export function nivelRiesgoAbierto(pct: number, tope: number): Exclude<NivelSemaforo, 'neutro'> {
  if (pct >= tope) return 'sistema'
  if (pct >= 2) return 'atencion'
  return 'senal'
}

export const textoNivelRiesgo: Record<Exclude<NivelSemaforo, 'neutro'>, string> = {
  senal: 'Holgado',
  atencion: 'Cerca del tope',
  sistema: 'En el tope',
}

export const fondoNivel: Record<Exclude<NivelSemaforo, 'neutro'>, string> = {
  senal: 'bg-senal',
  atencion: 'bg-atencion',
  sistema: 'bg-sistema',
}
