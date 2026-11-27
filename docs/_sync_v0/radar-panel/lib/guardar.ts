import { esperar } from './formato'

/** Simula el guardado con 1 segundo de espera; falla si no hay conexión. */
export async function guardarSimulado() {
  await esperar(1000)
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('sin conexión')
  }
}
