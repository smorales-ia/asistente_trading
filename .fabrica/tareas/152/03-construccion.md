# Construcción · tarea 152 · bloque 5/7 (RF-30 · Pine y paridad) · vuelta 2
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/paridad/pine.ts | M | Pendiente de rev-codigo: una operación con señal exacta cuya fila del CSV no tiene `ventana` velas previas (`k < ventana`, Pine Logs guarda solo una parte, S3) ya no se juzga en hi/lo: suma a `sinHistoria` y `continue` antes de `conHiLo++`; la línea `hi/lo:` agrega ` · N sin historia suficiente en el CSV (no se comparan)` solo con N > 0. De paso (baja de rev-ux, permitida en los descartes): con 0 velas comparadas, la línea `indicadores:` agrega ` · el CSV necesita más de 2.000 velas para comparar los indicadores` |
| pine/e5_radar.pine | M | De paso (baja de rev-codigo, permitida en los descartes): solo el comentario de cabecera, líneas 10-12, que ahora dice que los indicadores y hi/lo se comparan con radar-core sobre las velas del CSV, y la señal con los fixtures. No cambia código del Pine |

No toqué `pine.test.ts` ni `pine-archivo.test.ts` (candado), ni radar-core, `config/**`, `package.json` o `radar.ts`. No agregué archivos (CE1: §4 trae solo esos cuatro).

## Criterios → test que lo cubre
Verde en local: `pnpm exec vitest run packages/backtest/src/paridad/pine.test.ts packages/backtest/src/paridad/pine-archivo.test.ts` → 15/15. `pnpm --filter backtest test` → 450 pasados, 1 omitido. `pnpm typecheck` sin errores en los tres paquetes. `pnpm lint` sin errores.
- RF-30 · C1 → `pine.test.ts` › «C1 · indicadores contra radar-core sobre las velas del CSV → PASA» (sigue diciendo `20 operaciones con hi/lo`: con N = 0 la línea no cambia)
- RF-30 · C2 → `pine.test.ts` › «C2 · indicador fuera de 1e-6 tras el warmup → FALLA» (con 2.000 filas sigue `0 velas comparadas`, ahora con la causa al final)
- RF-30 · C3 → `pine.test.ts` › «C3 · los indicadores del backtest ya no son la vara»
- RF-30 · C4 → `pine.test.ts` › «C4 · la diferencia de precios con el backtest se informa y no decide»
- RF-30 · C5 → `pine.test.ts` › «C5 · hi/lo contra el tramo de E5 sobre las velas del CSV» (sigue `19 operaciones con hi/lo`)
- RF-30 · C6 → `pine.test.ts` › «C6 · señal exacta ≥ 90 % de las operaciones (RNF-01)»
- RF-30 · C7 → `pine.test.ts` › «C7 · orden mal dada, columnas que faltan o sin fixtures»
- RF-30 · C8 → `pine.test.ts` › «C8 · time en milisegundos, segundos o ISO»
- RF-30 · C9 → `pine.test.ts` › «C9 · determinista y solo lectura»; `grep -nE "fetch\(|writeFile|mkdirSync|appendFile|rmSync" pine.ts` no imprime nada
- RF-30 · C10 → `pine-archivo.test.ts` › «C10 · el log.info exporta high, low y close para la paridad»
- RF-30 · C11 → el `git diff -U0 origin/dev...HEAD -- 'pine/e5_radar.pine' …` con los filtros de la spec no imprime nada, y tampoco contra el árbol de trabajo (`git diff -U0 origin/dev -- pine/e5_radar.pine`): el cambio de esta vuelta es solo comentario; «C1 · …» a «C5 · …» de `pine-archivo.test.ts` en verde sin cambios
- RF-30 · C12 → `grep -n "from 'radar-core'" pine.ts` da la línea 15 con `atr, ema, maximoPrevio, minimoPrevio, rsi`; `pnpm --filter backtest test` y `pnpm typecheck` en 0. Primer comando: medido sobre el bloque, como dice el descarte del aprobador (este bloque no toca esas rutas)

`node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/152/01-spec.md` → código 0 (sus avisos son de los JSON de n8n del bloque 3, no de este bloque).

## Pendientes del aprobador (vuelta 2)
- [rev-codigo] `pine.ts:242`, operación exacta sin historia en el CSV → atendido como pide: `if (k < ventana) { sinHistoria++; continue }` después de `exactas++` y antes de `conHiLo++`, y el sufijo en la línea `hi/lo:` solo con N > 0. Verificación pedida:
  - `grep -n "sin historia suficiente en el CSV" pine.ts` → una línea (300);
  - `grep -n "k < ventana" pine.ts` → una línea (243), antes de `conHiLo++` (247);
  - los dos archivos de test → 15/15 en verde.
  - Además lo probé aparte con un script suelto en el scratchpad (no está en el repo): un CSV desde la vela 2.000 con una operación exacta en la vela 2.100 (solo 100 velas previas en el CSV). Salida: `hi/lo: 19 operaciones con hi/lo … · 0 distintas · 1 sin historia suficiente en el CSV (no se comparan)`. Antes de este cambio esa operación salía «distinta» y la paridad fallaba.

## Desvíos
- Atendí de paso las dos bajas que el aprobador dejó como deuda opcional (comentario del Pine y causa con 0 velas comparadas). El 2.000 del mensaje va escrito literal y no con `toLocaleString`, para que la salida no dependa del ICU de Node (C9 determinista).

## Tests que creo mal (no los toqué: decide el aprobador)
- ninguno nuevo. Lo de C12 (primer comando sobre toda la rama) ya lo resolvió el aprobador en sus descartes.

## Notas para el director
- `supabase/functions/detectar/deno.lock` ya no aparece en `git status`. Igual conviene no usar `git add -A` en el commit del bloque.
