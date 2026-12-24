// Excepciones pre-registradas de `criteria.yaml` (`excepciones`, RN-44 · RN-25 v1.2.6): decisiones de Sergio escritas
// antes de abrir el fuera de muestra. Un solo lector para `elecciones.ts`, `decidir.ts` y `firmar.ts`, así las tres
// piezas leen la misma declaración. Sin declaración, nada cambia: `puertaAbierta` da null y `refirmaDeclarada` null.

const seccion = (criterios: Readonly<Record<string, unknown>>, clave: string): Record<string, unknown> | null => {
  const ex = criterios['excepciones']
  const s = ex !== null && typeof ex === 'object' ? (ex as Record<string, unknown>)[clave] : undefined
  return s !== null && typeof s === 'object' ? (s as Record<string, unknown>) : null
}

/**
 * La estrategia con puerta abierta (RN-44): sigue a robustez, no vistos, portafolio y prueba aunque el diseño agrupado
 * la haya descartado; RN-29 es su único juez. `null` si no hay ninguna declarada.
 */
export function puertaAbierta(criterios: Readonly<Record<string, unknown>>): string | null {
  const p = seccion(criterios, 'puerta_abierta')
  const e = p?.['estrategia']
  return typeof e === 'string' && e !== '' ? e : null
}

/**
 * La re-firma declarada (RN-25 v1.2.6): qué hash firmado reemplaza y por qué. `rejuzgaFueraDeMuestra` (v1.2.7) es la
 * declaración explícita de que el vigente ya corrió su fuera de muestra y aun así se reemplaza (solo para re-juzgar las
 * mismas operaciones con la regla corregida, ADR-014); sin ella, un `oos_corrido = true` frena la re-firma.
 * `null` si no hay ninguna.
 */
export function refirmaDeclarada(
  criterios: Readonly<Record<string, unknown>>,
): { reemplazaHash: string; motivo: string; rejuzgaFueraDeMuestra: boolean } | null {
  const r = seccion(criterios, 'refirma')
  const h = r?.['reemplaza_hash']
  const m = r?.['motivo']
  if (typeof h !== 'string' || !/^[0-9a-f]{64}$/.test(h) || typeof m !== 'string' || m.trim() === '') return null
  return { reemplazaHash: h, motivo: m, rejuzgaFueraDeMuestra: r?.['rejuzga_fuera_de_muestra'] === true }
}
