# Reglas · datos del radar (RPC, triggers y Edge Functions)

Lo que vale para las funciones que leen configuración y deciden en la base o en una Edge Function (`supabase/migrations/`,
`supabase/functions/`). Cómo se escribe en la base: skill `plataforma-datos` y [supabase](../supabase.md).

## Reglas

- **RO-04 · Una regla de riesgo leída de configuración falla en cerrado.** Síntoma: en la Tanda 2 (#132) el límite de
  1 posición por clúster (Spec §1.5 regla 5) quedaba apagado si la fila vigente de `parametros` no traía `portafolio`
  (`coalesce` a vacío en `0013_radar_decidir_senal.sql`), y en `detectar` los límites de portafolio y margen dejaban
  pasar un NaN (`Number(x) < limite` da falso); costó la vuelta del aprobador en los bloques 1 y 2. Causa: las reglas se
  escribieron «rechazar si supera», y un dato ausente, nulo o NaN nunca supera. Regla: toda regla de riesgo o límite que
  lee su valor de una tabla, de un `jsonb` o de una entrada exige el dato y que sea un número finito
  (`x > 0 and x < 'Infinity'::numeric` en SQL, `Number.isFinite` en TypeScript) antes de comparar; si falta, es nulo o
  es ambiguo (dos filas donde se espera una), rechaza con error y nunca sigue. Desde 2026-12-26, #132.
- **RO-08 · Las cifras que Claude puede citar llegan con su precisión y su contexto escritos en el prompt.** Síntoma:
  en la Tanda 2 (#132, bloque 7) el prompt v1 de la explicación marcaba como incoherente un riesgo de 0,7 % que con el
  escalón de 0,5 % es correcto; en la Tanda 3 (#152, bloque 4) el prompt del informe mensual ordenaba copiar las cifras
  «tal cual» y la vista entrega `numeric` sin redondear (66,6666666666667 % junto a la línea determinista que dice
  66,7 %). Cada una costó una vuelta del aprobador. Causa: el prompt confiaba en que la base le daba las cifras listas
  para citar y sin el contexto del motor. Regla: todo prompt versionado que recibe cifras calculadas dice a cuántos
  decimales se cita cada una (los mismos de la plantilla determinista) o la consulta las entrega ya redondeadas, y trae
  el contexto que las hace correctas (escalón vigente, dirección); su test afirma esa frase del system y el hash se
  recalcula con `canonicalHash` (RN-40). Desde 2027-01-01, #132 y #152.
