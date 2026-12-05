// Azar con semilla fija para el Monte Carlo (RF-08 · RNF-02 · S1): mulberry32, solo aritmética entera de 32 bits,
// así da la misma secuencia en Node y en Deno. Nunca el azar sin semilla del motor de JavaScript.

/** Generador mulberry32: cada llamada devuelve un valor en [0, 1). */
export function crearAzar(semilla: number): () => number {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
