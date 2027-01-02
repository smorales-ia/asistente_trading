# Spec · tarea 42 · Sube a riesgo medio la fuente del workflow de la corrida y el plan de la matriz del backtest

Estado: LISTA

- **Interfaz:** transversal (factory, brain, CI) · **Tipo:** chore · **Scope:** radar · **Issue:** #42

## 1. Objetivo
Que `scripts/fabrica/riesgo.mjs` marque **medio** (y no «bajo») todo cambio a la fuente de los workflows de la corrida
(`packages/backtest/ci/**`) y al código de la matriz de corridas (`packages/backtest/src/matriz/**`, sin sus tests), y
que el brain lo diga. Las dos reglas ya entraron a `dev` con el PR #173 (con el OK de Sergio para abrir el candado);
a esta tarea le queda dejar constancia verificable de ese nivel y corregir el INDICE del brain, que aún dice lo contrario.

## 2. Contexto (fuentes)
- Pedido: `issue.md:18-20` (qué pasó en #7, #29 y #30; dos reglas «medio» en `riesgo.reglas_proyecto`, «excepto_tests
  como corresponda», comprobadas con `riesgo.mjs` y `config.mjs validar`).
- Desbloqueo de la tarea (historial del estado, 2-ene-2027 18:12 UTC): «el PR #173 sumó `packages/backtest/src/matriz/**`
  y `packages/backtest/ci/**` a `riesgo.reglas_proyecto` de `factory.config.json`, con el OK escrito de Sergio … (ADR-028).
  Mezclado origin/dev en la rama».
- Premisa medida (FA-48) en la rama, tras la mezcla: `factory.config.json:86` trae
  `{ "nivel": "medio", "patron": "packages/backtest/src/matriz/**", …, "excepto_tests": true }` y `:87`
  `{ "nivel": "medio", "patron": "packages/backtest/ci/**", …, "excepto_tests": false }`. **El cambio de config ya
  está hecho**; esta tarea no lo repite.
- `scripts/fabrica/riesgo.mjs:20-22` y `:84-86` (las reglas de la config se suman al final de la tabla; `excepto_tests`
  usa `ES_TEST`, `:45`) · `:230` (el campo `regla` de la salida es `<motivo> (<patrón>)`) · `:535` (salida JSON con
  sangría de 2).
- `scripts/fabrica/config.check.mjs:92-102` y `scripts/fabrica/riesgo.check.mjs:41` recorren cada regla de la config con
  una ruta de ejemplo: ya cubren las dos reglas nuevas.
- `docs/brain/INDICE.md:32` (fila «Un workflow del producto que aún vive fuera de `.github/`»): dice «`riesgo.mjs`
  todavía no lo nombra: el revisor de riesgo lo sube a medio por juicio (issue pedido
  `factory/riesgo-workflow-fuera-de-github`)» → hoy es falso · `:23` (fila del backtest: nombra `packages/backtest/config/**`
  como riesgo alto y no dice nada de la matriz).
- Spec §16.1 (`riesgo.reglas_proyecto`: reglas del proyecto de nivel alto o medio, con `excepto_tests`) · RF-18 (Spec §3.3:
  la corrida en Actions firma el pre-registro) · RN-25 (Spec §5.3: el bloque «prueba» corre una sola vez).
- Referencia de la fábrica §Contrato de riesgo (`docs/brain/INDICE.md` y `factory.config.json` son alto; medio permite
  auto-merge a `dev`, DF-057) · `docs/CLAUDE.md` (`brain/` apunta a la Spec, no la reemplaza).

## 3. Alcance
**SÍ**
- Constancia de que `packages/backtest/ci/**` (toda la carpeta, con `excepto_tests` false) da riesgo medio (C1, C2).
- Constancia de que `packages/backtest/src/matriz/**` da riesgo medio y sus `*.test.ts` siguen bajo (C3, C4).
- La config sigue válida y las pruebas de la fábrica que recorren sus reglas siguen en verde (C5, C6).
- Fila 32 del INDICE: quitar la frase falsa y decir que `packages/backtest/ci/**` es riesgo medio por la config (C7).
- Fila 23 del INDICE: sumar que `packages/backtest/src/matriz/**` es riesgo medio, sin sus tests (C7).

**NO**
- Tocar `factory.config.json`: las dos reglas ya están en `dev` (PR #173) y el archivo sigue bajo candado (FIJAS,
  `.claude/hooks/candado.mjs:114`). Lo cubre CE1 (no está en §4).
- Editar `scripts/fabrica/riesgo.mjs`, `scripts/fabrica/config.mjs` ni sus `*.check.mjs` (bajo candado; no hace falta).
- Reglas o texto del INDICE para `packages/backtest/src/velas/origen.ts` ni `packages/backtest/src/corrida/**`: son otras
  lecciones del registro del bibliotecario (`factory/riesgo-origen-de-datos-backtest` y la de la corrida); este issue
  nombra solo `ci/**` y `matriz/**` (`issue.md:20`).
- Tocar `packages/backtest/ci/*.yml`, `packages/backtest/src/matriz/*.ts` ni `.github/workflows/`.
- Cambiar la Spec §16.1 (`docs/_md/**`), las skills de proyecto ni `docs/aprendizajes.md` (solo el bibliotecario).
- Otras filas o frases del INDICE (en la fila 32, el resto de la fila —revisión con `.github/README.md`, test de copia
  idéntica C26, #30, #134, #49— queda igual).
- Regenerar `.fabrica/manifiesto.json`: `docs/brain/INDICE.md` no está en él (Grep, 0 coincidencias); FA-150 no aplica.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `docs/brain/INDICE.md` | modificar | fila 32: reemplaza «`riesgo.mjs` todavía no lo nombra: el revisor de riesgo lo sube a medio por juicio (issue pedido `factory/riesgo-workflow-fuera-de-github`)» por «`packages/backtest/ci/**` es riesgo medio (`riesgo.reglas_proyecto` de `factory.config.json`, PR #173)»; fila 23: tras «`packages/backtest/config/**` es riesgo alto (pre-registro)» suma «· `packages/backtest/src/matriz/**` es riesgo medio, sin sus tests (`riesgo.reglas_proyecto`, PR #173)» |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 42`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea (en particular, `factory.config.json` no cambia frente a
`origin/dev`) · CE2 ninguna línea agregada con un secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca
plantillas de producción).

**Del cambio.** Carril sin código (solo `.md`): no hay test de vitest. C1–C6 ya se cumplen en la rama (las reglas vinieron
de `dev`) y se comprueban como constancia del pedido; C7 es lo que construye el constructor. `riesgo.mjs --archivos` no lee
contenidos ni usa git ni red.
- **C1** · Dado la rama de la tarea (con `origin/dev` mezclado) · Cuando se corre
  `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/ci/backtest-corrida.yml` · Entonces la salida trae
  `"nivel": "medio"` y un motivo cuyo `regla` es
  `fuente del workflow de la corrida: firma el pre-registro (irreversible) y escribe en iapro-dev al copiarse a .github/workflows/ (packages/backtest/ci/**)`
  · **Verifica:** esa orden; buscar en la salida las dos cadenas literales.
- **C2** · Dado lo mismo · Cuando se corre `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/ci/backtest-fixtures.yml`
  · Entonces la salida trae `"nivel": "medio"` (la regla cubre toda la carpeta `ci/`)
  · **Verifica:** esa orden.
- **C3** · Dado lo mismo · Cuando se corre `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/matriz/plan.ts`
  · Entonces la salida trae `"nivel": "medio"` y un motivo cuyo `regla` es
  `arma la matriz de corridas: decide qué cubre el bloque prueba, que corre una sola vez (RN-25) (packages/backtest/src/matriz/**)`
  · **Verifica:** esa orden.
- **C4** · Dado lo mismo · Cuando se corre
  `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/matriz/plan.test.ts,packages/backtest/src/velas/construir.ts`
  · Entonces la salida trae `"nivel": "bajo"` y `"motivos": []` (el test queda fuera por `excepto_tests` y la regla de la
  matriz no alcanza otras carpetas del paquete)
  · **Verifica:** esa orden.
- **C5** · Dado lo mismo · Cuando se corre
  `node --test --test-name-pattern="solo suben" scripts/fabrica/config.check.mjs scripts/fabrica/riesgo.check.mjs`
  · Entonces termina con código 0 y su resumen trae `# fail 0` (corren «riesgo: las reglas del proyecto de la config van
  al final y solo suben el riesgo» y «las reglas del proyecto de la config se suman al final y solo suben (sin
  reglasProyecto, las de la config)», que recorren también las dos reglas)
  · **Verifica:** esa orden y su resumen final.
- **C6** · Dado lo mismo · Cuando se corre `node scripts/fabrica/config.mjs validar` · Entonces imprime
  `OK · factory.config.json válido` y termina con código 0
  · **Verifica:** esa orden.
- **C7** · Dado la rama de la tarea tras la construcción · Cuando se corren
  `grep -c 'todavía no lo nombra' docs/brain/INDICE.md`,
  `grep -c 'packages/backtest/ci/\*\*. es riesgo medio' docs/brain/INDICE.md` y
  `grep -c 'packages/backtest/src/matriz/\*\*. es riesgo medio, sin sus tests' docs/brain/INDICE.md` · Entonces imprimen
  `0`, `1` y `1` (hoy `1`, `0` y `0`; el `.` del patrón es la comilla invertida que cierra la ruta) y
  `git diff --numstat origin/dev...HEAD -- docs/brain/INDICE.md ':(exclude).fabrica'` imprime una sola línea con `2`,
  tabulador, `2`, tabulador, `docs/brain/INDICE.md` (solo cambian las filas 23 y 32)
  · **Verifica:** esas cuatro órdenes.

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguna escritura a la base (`iapro-dev` ni prd) ni al orquestador: solo dos filas del brain.
  Nada irreversible.
- **Efecto sobre otros PR** (ya vigente desde #173, no lo trae esta tarea): todo PR que toque `packages/backtest/ci/**` o
  el código de `packages/backtest/src/matriz/**` sale medio; medio sigue con auto-merge a `dev` (DF-057).
- **Nivel esperado: alto** y nunca auto-merge: lo sube `docs/brain/INDICE.md` (contrato de riesgo de la referencia). Lo
  mergea Sergio. Lo subiría más cualquier archivo fuera de §4 (CE1 lo marca).
- **S1** · Las reglas de la config no se tocan en esta rama · Fuente: historial de `estado.json` (desbloqueo, PR #173) y
  `factory.config.json:86-87` medido en la rama.
- **S2** · `excepto_tests` false para `ci/` y true para `matriz/` · Fuente: `factory.config.json:86-87` tal como llegó de
  `dev`; `issue.md:20` («excepto_tests como corresponda»); `ci/` no tiene tests (Glob).
- **S3** · Corregir las filas 23 y 32 del INDICE entra aunque el issue no lo nombre · Fuente: `docs/brain/INDICE.md:32`
  apunta a esta misma lección y su frase quedó falsa con #173; `docs/CLAUDE.md` (el brain es el índice que usan los agentes).
- **S4** · Los resultados de C1–C6 salen de leer el código (`riesgo.mjs:45,84-86,230,535`, `config.mjs:513`,
  `config.check.mjs:92-102`) y la config de la rama: el redactor no tuvo consola para correr las órdenes en esta vuelta;
  el auditor las corre.

## 7. Preguntas abiertas
- P1 · ¿Se actualiza también el bloque `riesgo.reglas_proyecto` de la Spec §16.1 con las reglas nuevas? · **Bloquea:** no
  · **Se resuelve con:** Spec §16.1 se titula «`factory.config.json` propuesto» y la config real ya difiere de él; cambiar la
  Spec es de Sergio (`docs/CLAUDE.md`) y queda fuera de esta tarea.

## 8. Fuera de la Spec
- La tabla de riesgo del proyecto es configuración de la fábrica, no un requisito del producto: ninguna RF ni RN pide estas
  reglas. Entran por el issue (lección `factory/riesgo-workflow-fuera-de-github`) y Spec §16.1 admite reglas del proyecto de
  nivel alto o medio.
