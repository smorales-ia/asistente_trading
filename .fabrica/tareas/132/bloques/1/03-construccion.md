# Construcción · tarea 132 · bloque 1/10 (RF-20, RF-25, RF-26) · vuelta 2
Estado: LISTA

## Archivos (vuelta 2)
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| supabase/migrations/0013_radar_decidir_senal.sql | M | Pendiente 1: `precio_real` debe ser un número finito mayor que 0 (`> 0 and < 'Infinity'::numeric`). Pendiente 2: `clusters_de` falla cerrado. Si la fila vigente no trae `portafolio.clusters` (objeto) y `portafolio.anti_usd_largos` (arreglo), da P0001 con `limite_posiciones: los parámetros vigentes no traen los clústeres`. Además se quitó el `coalesce` a `'{}'`. |
| supabase/migrations/0014_radar_cerrar_posicion.sql | M | Pendiente 1: `precio` finito y mayor que 0, `swap_usd` finito (nuevo error 22023 `el swap debe ser un número finito`), `dolar_observado` no nulo finito y mayor que 0. |
| supabase/tests/0013_radar_decidir_senal.test.sql | M | C6: dos casos nuevos, precio `'NaN'` y `'Infinity'` (throws_ok 22023). C12: caso nuevo con una fila vigente de `parametros` sin `portafolio`: throws_like `%limite_posiciones%`, la señal sigue `nueva`, sin posición. Después la fila se borra como postgres. `plan(60)` → `plan(65)`. |
| supabase/tests/0014_radar_cerrar_posicion.test.sql | M | C11: seis filas nuevas en el VALUES (precio NaN e Infinity, swap_usd NaN y -Infinity, dolar_observado NaN e Infinity). `plan(84)` → `plan(90)`. |

Los archivos de la vuelta 1 (0012 y su pgTAP, `cierre.ts`, el fixture y `mod.ts`) no cambian. Las dos migraciones son archivos nuevos de la rama y todavía no están en `dev`, por eso se editan en su sitio: C17 de RF-20 sigue vacío.

## Criterios → test que lo cubre
- RF-20 · C1..C15 → `supabase/tests/0012_radar_esquema.test.sql` (424/424, sin cambios).
- RF-20 · C16 → los tres `grep` sobre `0012_radar_esquema.sql`: 0, 0, 0 (sin cambios).
- RF-20 · C17 → `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'`: vacío (medido en esta vuelta).
- RF-25 · C1..C14 → `supabase/tests/0013_radar_decidir_senal.test.sql` (65/65). C6 y C12 traen los casos nuevos.
- RF-26 · C1..C5 → `packages/radar-core/src/motor/cierre.test.ts` (verde). C6 → `packages/backtest/src/cierre-fixture.test.ts` (verde).
- RF-26 · C7..C16 → `supabase/tests/0014_radar_cerrar_posicion.test.sql` (90/90). C11 trae los casos nuevos.
- RF-26 · C17 → `pnpm deno:check` (no toqué `radar-core`).

**Lo que corrí en esta vuelta:**
- `pnpm exec vitest run packages/radar-core/src/motor/cierre.test.ts packages/backtest/src/cierre-fixture.test.ts` → 2 archivos, 6 tests en verde.
- `pnpm typecheck` → 0.
- `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/132/01-spec.md` → «SIN PLANTILLAS», sale 0.
- `grep -c "'Infinity'::numeric"` → 0013: 1 · 0014: 3.
- **pgTAP** en la base de prueba de la sesión (Postgres 16 + pgTAP 1.3.3 + el shim de la vuelta 1, ya detenida). Es una aproximación: lo que vale es el job `pgtap` de `supabase-test.yml`.
  - Con las migraciones de esta vuelta, todo en verde: 0013 65/65, 0014 90/90, 0012 424/424, 0001 9, 0002 10, 0003 36, 0004 53, 0006 69, 0009 4, 0011 14.
  - Rojo previo, con las funciones de la vuelta 1:
    - 0013 falla en «C6 · … precio NaN» y «… precio Infinity»: se abre una posición con entrada NaN.
    - 0014 falla en «C11 · … precio NaN»: la posición se cierra.
    - Con solo `clusters_de` de la vuelta 1, 0013 falla en los tres casos nuevos de C12 «sin portafolio».

## Pendientes del aprobador (vuelta 2)
- **[rev-codigo] 0014:57/64/67 y 0013:155: números finitos.** Atendido con las guardas que pidió el aprobador, en las cuatro entradas.
  - `'NaN'` y `'Infinity'` ahora se rechazan con 22023 y la fila no cambia.
  - Agregué además `'-Infinity'` para swap.
  - Verificación: los casos nuevos de C11 (0014) y C6 (0013), `plan()` ajustados y el `grep` ≥ 1 en cada migración.
- **[rev-codigo] 0013:33/41: `clusters_de` fallaba en abierto.** Atendido con el `if jsonb_typeof(...) is distinct from ...` justo después de `v_contenido is null`. También quité el `coalesce` a `'{}'`.
  - Va un caso nuevo dentro de C12, con el prefijo «C12 · un clúster por dirección se rechaza ·»: throws_like `%limite_posiciones%`, la señal sigue nueva y no se crea posición.
  - C1..C14 siguen en verde: todas las filas de `parametros` de los pgTAP (0012, 0013, 0014) traen las dos claves.

## Desvíos
- **Mensaje nuevo en 0014.** El swap no finito da `cerrar_posicion: el swap debe ser un número finito` (22023), aparte del de swap nulo, para que el error diga la causa. El resto de los mensajes no cambia.
- **Hallazgos `baja` que no atendí** (no son pendientes, quedan para el aprobador):
  - el orden del nombre del clúster en el choque (0013:91);
  - `objetivo` nulo en `calcularCierre`;
  - el SQLSTATE fijo en los rechazos de C11 de 0014;
  - y los tres de seguridad: `captura_url` y largo de `motivo`, `vence_en` nulo, auditoría de quién decide.

## Notas fuera de alcance (FA-128)
- Las bajas de seguridad (largo de `captura_url`/`motivo`, `vence_en` nulo, `decidida_por`) piden una migración nueva en bloques posteriores (RF-23, RF-33) o una pregunta a Sergio. No las toqué.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
