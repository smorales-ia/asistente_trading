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
