# Construcción · tarea 41 · vuelta 1 (reanudada tras el desbloqueo)
Estado: LISTA

## Premisa medida en este turno (FA-48 · FA-172): el cambio ya está en `origin/dev`
- El PR #173 (merge `34d5908`, commit `262184b`, «chore(radar): sube a riesgo medio tres rutas del backtest») sumó a
  `riesgo.reglas_proyecto` de `factory.config.json`, con el OK escrito de Sergio (ADR-028), la fila de §3 SÍ **literal**,
  justo después de `packages/radar-core/src/estrategias/**` (hoy línea 85). En el mismo PR entraron otras dos filas de la
  tarea #42 (`packages/backtest/src/matriz/**` y `packages/backtest/ci/**`): `git diff --numstat 262184b^ 262184b -- factory.config.json` → `3	0`.
- La rama ya mezcló `origin/dev` (`d5dc412`). `git diff --stat origin/dev...HEAD` solo trae `.fabrica/tareas/41/`:
  no queda nada que construir. No se tocó ningún archivo fuera de la carpeta de la tarea (ni se podía: `factory.config.json` sigue en `FIJAS`).

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| factory.config.json | — (sin tocar) | la fila ya viene de `origin/dev` (PR #173); repetirla sería un duplicado y el candado la cierra |
| .fabrica/tareas/41/03-construccion.md | M | este informe |
| .fabrica/tareas/41/aprendizajes/03-constructor-vuelta1.json | M | captura de la vuelta |

## Criterios → cómo se verifican (por comando, spec §5; sin test de vitest, 02-pruebas.md)
- C1 → `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/velas/origen.ts` → `"nivel": "medio"` y un solo motivo: `archivo` = `packages/backtest/src/velas/origen.ts`, `nivel` = `medio`, `regla` = `cambia de qué fuente salen las velas del backtest (packages/backtest/src/velas/origen.ts)`. **Verde.**
- C2 → mismo script con `origen.test.ts` → `"nivel": "bajo"`, `"motivos": []`. **Verde.**
- C3 → mismo script con `construir.ts` → `"nivel": "bajo"`, `"motivos": []`. **Verde.**
- C4 → `git diff --numstat origin/dev...HEAD -- factory.config.json ':(exclude).fabrica'` → **salida vacía** (se esperaba `1	0	factory.config.json`). No se cumple al pie de la letra: la línea llegó por `origin/dev`, no por esta rama. Su intención (una línea agregada, ninguna borrada, las filas de antes intactas) sí se mide en el commit que la trajo: `git diff --numstat 262184b^ 262184b -- factory.config.json` → `3	0	factory.config.json` (tres agregadas, cero borradas). Ver «Tests que creo mal».
- C5 → el `node -e` de la spec → `13 [{"nivel":"medio","patron":"packages/backtest/src/velas/origen.ts","motivo":"cambia de qué fuente salen las velas del backtest","excepto_tests":true}]`. La fila es idéntica a la esperada; el total es **13** y no 11 por las dos filas de #42 del mismo PR. Ver «Tests que creo mal».
- C6 → `node scripts/fabrica/config.mjs validar` → `OK · factory.config.json válido`, salida 0 · `node --test scripts/fabrica/config.check.mjs scripts/fabrica/riesgo.check.mjs scripts/fabrica/herramientas.check.mjs` → 77 tests, 70 pass, `# fail 0`, 7 skipped. **Verde.**
- Estándar: `node scripts/fabrica/alcance.mjs verificar 41` → CE1 OK · CE2 OK · CE3 OK · «Criterios estándar: CUMPLE» (salida 0). `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/41/01-spec.md` → «SIN PLANTILLAS», salida 0.
- No corrí `vitest` ni `pnpm typecheck`: no hay código ni tests de la tarea (02-pruebas.md anota un rojo de typecheck ajeno en `apps/dashboard/instrumentation.ts`).

## Pendientes del aprobador (vuelta 2 o 3)
- Ninguno (vuelta 1).

## Desvíos
- No construí nada: el objetivo de la spec (§1) ya se cumple en `origin/dev` por el PR #173. El PR de esta tarea llevará solo la carpeta `.fabrica/tareas/41/`.
- Para el revisor de riesgo y el director: la spec §6 esperaba nivel **alto** por `factory.config.json`; como el archivo ya no está en el diff, `node scripts/fabrica/riesgo.mjs origin/dev HEAD` da hoy `"nivel": "bajo"`, `"motivos": []` (solo `lineas_fabrica`: 537). El cambio de riesgo alto ya lo revisó Sergio en el #173.
- `alcance.mjs verificar 41` dice «Carril según el diff: completo (revisores: seguridad, codigo, ux, ui)», aunque el diff no trae pantalla ni código; lo dejo anotado para el director (no es mío decidir el carril).

## Tests que creo mal (no los toqué: decide el aprobador)
- **C4** (comando de la spec §5): pide `1	0	factory.config.json` en el diff de la rama, pero la fila entró a `origin/dev` por otra vía (PR #173), así que la salida correcta ahora es vacía. Propongo darlo por cumplido con `git diff --numstat 262184b^ 262184b -- factory.config.json` → `3	0` (ninguna línea borrada) más C5, que prueba la fila literal.
- **C5** (comando de la spec §5): el total `11` supone que solo entra esta fila; con las dos de #42 el total correcto es `13`. La parte que importa (el JSON de la fila) calza exacto. Propongo aceptar `13` con esa misma fila.
