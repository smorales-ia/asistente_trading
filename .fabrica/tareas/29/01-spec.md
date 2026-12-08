# Spec · tarea 29 · Backtest: S&P y Nasdaq solo en diario, sin hacer caer el bloque base (SC-04)

Estado: LISTA

- **Interfaz:** IF-01 (Consola de Backtest) · **Tipo:** fix · **Scope:** backtest · **Issue:** #29

## 1. Objetivo
Hoy `pnpm backtest correr --bloque base` (y también `gestion` y `veto`) pide velas 4h de `spx` y `ndx`, que ninguna
fuente de la Spec entrega, y la validación previa frena el bloque completo. Con la decisión de Sergio (índices solo en
diario), el plan de la matriz deja de pedir el 4h de los dos índices, así la corrida automática de la Tanda 1 sigue con
las demás combinaciones y llega a la Puerta 1.

## 2. Contexto (fuentes)
- **RF-10** (Spec §3.3): matriz de corridas `pnpm backtest correr --bloque <…>` según RN-26.
- **RN-26** (Spec §5.4): «todo corre con un comando; cada corrida queda en `backtests`». La tabla del bloque `base` dice
  «3 estrategias × 5 activos × 2 timeframes = 30»: **choca** con la decisión del issue (ver §6 · S1 y §7 · P1).
- **RN-05** (Spec §5.1): el diario es el principal; el 4h solo gana con sus cuatro condiciones.
- **Spec §7.1** y **D-11** (Spec §15, cerrada): `^GSPC` y `^NDX` salen de Yahoo **solo en diario**. Ninguna fila de
  §7.1 ni RF-03 da una fuente 4h para los índices.
- **RN-25** (Spec §5.3): el bloque `prueba` corre una sola vez: lo que el plan arme es lo que esa corrida cubre.
- **RF-18** (Spec §3.3): su «Listo cuando» dice «deja 30 filas nuevas en `backtests`»: se ve afectado (§8).
- **Decisión del responsable:** `issue.md` líneas 16–18: «S&P y Nasdaq **solo en diario** […] índices solo `1d`
  […] el 4h de índices queda «sin datos» y no hace caer el bloque» (pregunta 2 = A, 5-dic-2026).
- `docs/_planes/RESPUESTAS_TANDA1-20261128.md` filas «RF-04 · P3» (l. 77), «RF-10 · P5» (l. 139), SC-04 (l. 209) y
  SE-06 (l. 260): el cambio de texto de la Spec que acompaña a la opción A.
- Código medido (FA-48): `packages/backtest/src/matriz/plan.ts` l. 20–122 (`TIMEFRAMES = ['1d','4h']` y
  `todasDiseno` cruzan los 5 activos con los 2 timeframes; lo usan `base`, `gestion` y `veto`);
  `correr.ts` l. 78–113 (`validar` exige el CSV de cada combinación del plan y frena todo el bloque si falta uno);
  `packages/backtest/src/velas/origen.ts` l. 22–24 (ya declara `spx` y `ndx` solo con `'1d'`).
- ADR-002 (backtest en TypeScript) como marco. Sin RO vigentes (`docs/brain/reglas/README.md`). Mapa sin ⚠ en
  RF-10, RN-05, RN-26, §7.1 ni D-11.

## 3. Alcance
**SÍ**
- El plan del bloque `base` arma 24 corridas: las 3 estrategias × las 8 combinaciones con datos (`spx-1d`, `ndx-1d`,
  `xauusd-1d`, `xauusd-4h`, `eurusd-1d`, `eurusd-4h`, `btcusdt-1d`, `btcusdt-4h`); ninguna `spx-4h` ni `ndx-4h`.
- Los planes agrupados de `gestion` (12) y `veto` (6) juntan esas mismas 8 combinaciones, sin `spx-4h` ni `ndx-4h`.
- `correr --bloque base` y `correr --bloque gestion` terminan en código 0 aunque no existan `data/velas/spx_4h.csv`
  ni `data/velas/ndx_4h.csv`, también con el motor real y en menos de 120 s.
- La validación previa sigue frenando el bloque entero si falta el CSV de una combinación que sí tiene datos
  (p. ej. `xauusd_4h.csv` o `spx_1d.csv`).
- Las combinaciones del plan de diseño son exactamente las que `velas` sabe construir (`ORIGEN` de
  `packages/backtest/src/velas/origen.ts`) para los 5 activos del diseño.
- Los tests existentes que fijan 30 corridas o 10 combinaciones por corrida agrupada se ajustan a 24 y 8.

**NO**
- `packages/backtest/config/**` no se toca (hash del pre-registro `b38febbd…ca20`, `issue.md` l. 30; riesgo alto).
- Agregar velas 4h de índices (Dukascopy `USA500IDXUSD`/`USATECHIDXUSD` 1h, `fuentes.ts`, `origen.ts`,
  `fuente_datos`): es la opción B, descartada por la decisión pregunta 2 = A (`issue.md` l. 18 · RESPUESTAS l. 210).
- Registrar una fila «sin datos» en `backtests`, en `results/` o en el informe por cada combinación omitida: la Spec no
  lo define (§7 · P2); la combinación omitida simplemente no es una corrida.
- Cambiar `correr.ts`, `elecciones.ts`, `subir.ts`, `velas/**`, `corrida/**` ni los bloques `robustez`, `no_vistos`,
  `portafolio` y `prueba` (dependen de las vivas, que ya no pueden traer `spx-4h` ni `ndx-4h`). El DAX no es índice
  del diseño: su 4h (Dukascopy) sigue igual.
- Editar la Spec (RN-26, RF-18; SE-06) ni `.github/workflows/**`: no los puede tocar esta tarea (§8).
- Una regla de «combinaciones con datos» que lea `data/velas/` al vuelo y omita lo que falte: escondería datos que
  faltan de verdad (lo prohíbe C5).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/matriz/plan.ts` | modificar | las combinaciones de diseño (`base`, `gestion`, `veto`) omiten `spx-4h` y `ndx-4h` |
| `packages/backtest/src/matriz/plan.test.ts` | modificar | C1, C2 y C6; reemplaza «C2 · plan base de 30 corridas» y ajusta «C3 · planes gestion y veto agrupados» (10 → 8 combinaciones) |
| `packages/backtest/src/matriz/correr.test.ts` | modificar | C3, C4 y C5; `crearRaiz` sin `spx_4h.csv` ni `ndx_4h.csv`; el caso `ndx_4h.csv` de «C13 · validación previa de velas e instrumentos» pasa a `xauusd_4h.csv`; «C17 · misma entrada, mismos bytes» de 30 a 24 |
| `packages/backtest/src/matriz/rendimiento.test.ts` | modificar | C7 (reemplaza «C23 · bloque base del tamaño real en < 120 s»): sin series 4h de `spx` y `ndx`; espera 24 carpetas `base-` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 29`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta tarea):
- **C1** · Dado `params.yaml` real de `packages/backtest/config/` · Cuando se llama `planDeBloque('base', params)` ·
  Entonces devuelve 24 corridas con códigos únicos, iguales (ordenados) a `base-<e>-<par>-base` para `<e>` ∈ {e1, e2, e3}
  y `<par>` ∈ {spx-1d, ndx-1d, xauusd-1d, xauusd-4h, eurusd-1d, eurusd-4h, btcusdt-1d, btcusdt-4h}; ningún código
  contiene `-spx-4h-` ni `-ndx-4h-`; cada corrida mantiene `periodo` `diseno`, `variante` `base`, `variante_gestion`
  `sin_be`, `veto_macro` `true`, 1 combinación y las fechas de hoy (2005-01-01 a 2018-12-31; BTC 2017-01-01 a 2021-12-31)
  · **Respuesta:** `issue.md` l. 18 (índices solo `1d`)
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C1 · plan base sin 4h de índices: 24 corridas»
- **C2** · Dado el mismo `params.yaml` y `ctx = { variantesGestion: { E1: 'be_1r', E2: 'sin_be', E3: 'sin_be' } }` ·
  Cuando se llaman `planDeBloque('gestion', params)` y `planDeBloque('veto', params, ctx)` · Entonces `gestion` trae 12
  corridas y `veto` 6 (mismos códigos que hoy), y cada una tiene exactamente 8 combinaciones, cuyos pares
  `<activo>-<timeframe>` ordenados son los 8 de C1, sin `spx-4h` ni `ndx-4h`
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C2 · gestion y veto agrupan solo las 8 combinaciones con datos»
- **C3** · Dada una raíz temporal con `config/` real (instrumentos completados como en `crearRaiz`), eventos, velas
  `*_1d.csv` de los 5 activos y `*_4h.csv` solo de `xauusd`, `eurusd` y `btcusdt` (sin `spx_4h.csv` ni `ndx_4h.csv`) ·
  Cuando se ejecuta `ejecutarCorrer({ argv: ['--bloque', 'base'], … })` con `simular` simulado · Entonces `codigo` es 0,
  `stdout` contiene «bloque base: 24 corridas», `simular` se llamó 24 veces, `results/` tiene 24 carpetas `base-` y
  ninguna contiene `-spx-4h-` ni `-ndx-4h-`, y la salida no menciona `spx_4h.csv` ni `ndx_4h.csv`
  · **Respuesta:** `issue.md` l. 18 y l. 31 («sin velas 4h de índices, el plan no las incluye y `base` corre con el resto»)
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C3 · base corre sin velas 4h de índices»
- **C4** · Dada la misma raíz de C3 · Cuando se ejecuta `ejecutarCorrer({ argv: ['--bloque', 'gestion'], … })` con
  `simular` simulado · Entonces `codigo` es 0, `stdout` contiene «bloque gestion: 12 corridas» y `results/` tiene 12
  carpetas `gestion-`
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C4 · gestion corre sin velas 4h de índices»
- **C5** · Dada la raíz de C3 a la que además se le borra **uno** de estos archivos: `data/velas/xauusd_4h.csv`, o
  `data/velas/spx_1d.csv` · Cuando se ejecuta `ejecutarCorrer({ argv: ['--bloque', 'base'], … })` · Entonces, en cada
  caso, `codigo` ≠ 0, la salida contiene el nombre del archivo borrado (`xauusd_4h.csv` o `spx_1d.csv`), `simular` no se
  llamó y `results/` queda vacío (la validación previa sigue frenando el bloque por una combinación con datos)
  · **Verifica:** `packages/backtest/src/matriz/correr.test.ts` › «C5 · falta una vela con datos: el bloque no corre»
- **C6** · Dado `params.yaml` real y `ORIGEN` de `packages/backtest/src/velas/origen.ts` · Cuando se arma
  `planDeBloque('base', params)` · Entonces el conjunto de pares `<activo>-<timeframe>` del plan es igual al conjunto de
  pares `<activo>-<tf>` con `ORIGEN[activo][tf]` definido, para `activo` ∈ {spx, ndx, xauusd, eurusd, btcusdt}
  · **Verifica:** `packages/backtest/src/matriz/plan.test.ts` › «C6 · el plan de diseño pide solo velas que se construyen»
- **C7** · Dada una raíz como la del test de rendimiento actual, con series 1d de los 5 activos y 4h solo de `xauusd`,
  `eurusd` y `btcusdt` · Cuando se ejecuta `ejecutarCorrer({ argv: ['--bloque', 'base'], … })` sin `simular` (motor
  real de `radar-core`) · Entonces `codigo` es 0, tarda menos de 120 000 ms, `results/` tiene 24 carpetas `base-` y
  `fetch` no se llamó
  · **Verifica:** `packages/backtest/src/matriz/rendimiento.test.ts` › «C7 · bloque base del tamaño real sin 4h de índices en < 120 s»

Comando de cierre (lo corre el auditor; antes `test -d node_modules || pnpm install --frozen-lockfile`, FA-138):
`pnpm --filter backtest exec vitest run src/matriz` en verde y `pnpm typecheck` sin errores.

## 6. Riesgos y supuestos
- **Riesgo de datos:** la tarea no escribe en ninguna base ni orquestador (tests en carpetas temporales, `fetch`
  simulado). Pero el plan decide qué cubre la **primera corrida automática** (RF-18), que sube filas a `backtests` en
  `iapro-dev` y corre `prueba` **una sola vez** (RN-25, irreversible): con este cambio esa corrida deja 24 filas `base`
  y no 30, y nunca evalúa el 4h de los índices. Eso es lo que Sergio eligió (opción A); queda dicho para el PR.
- **Seguridad:** sin secretos ni red; los tests usan `https://ejemplo.invalid` y claves de prueba ya existentes.
- **Nivel esperado: bajo.** `packages/backtest/src/matriz/**` no está en la lista alta ni media del contrato ni en
  `riesgo.reglas_proyecto`; se esperan < 100 líneas de código (límite 400). Lo subiría a **alto** tocar
  `packages/backtest/config/**` o un workflow de `.github/`; a **medio**, borrar un archivo o pasar 400 líneas.
- **S1 · choque con la Spec, resuelto por el responsable:** RN-26 cuenta `base` = 30 y RF-18 «30 filas», pero §7.1,
  RF-03 y D-11 no dan ninguna fuente 4h para `^GSPC` ni `^NDX`: la Spec pide un dato que ella misma no provee. Sergio
  resolvió en el issue (pregunta 2 = A, `issue.md` l. 18). La spec sigue esa decisión; el texto de RN-26/RF-18 queda
  para SE-06 (§8). Si el auditor exige el «30» literal de RN-26, la causa es esta.
- **S2 · el «26» del issue es un error de cuenta:** con 3 estrategias, quitar `spx-4h` y `ndx-4h` deja 3 × 8 = **24**
  (26 no es múltiplo de 3). La spec usa 24, que sale de la regla «índices solo `1d`» sin cambiar ningún número
  pre-registrado. Fuente: `plan.ts` l. 224–226 y RN-26 (3 estrategias). Ver P1.
- **S3 · reutilizar lo que existe (FA-125):** `velas/origen.ts` ya declara qué timeframes tiene cada activo; el
  constructor puede importarlo desde `plan.ts` o fijar la regla en `plan.ts`, siempre que C6 pase. `origen.ts` no se
  modifica.
- **S4 · los bloques que dependen de las vivas no cambian:** `vivasTrasDiseno` (`elecciones.ts` l. 165–184) solo junta
  pares con operaciones en las corridas `veto`; sin `spx-4h` ni `ndx-4h` en el plan, nunca serán vivas. El orden fijo
  de `ordenar` (l. 152–156) tolera pares ausentes.

## 7. Preguntas abiertas
- P1 · El issue dice «base = 26 corridas»; la regla que el mismo issue fija da 24 (3 × 8). ¿Confirmas 24? ·
  **Bloquea:** no · **Se resuelve con:** `issue.md` l. 18 (la regla «índices solo `1d`» manda sobre la cifra) y
  RN-26 (3 estrategias); a corregir también en SE-06 (`RESPUESTAS_TANDA1-20261128.md` l. 260, dice «(26)»).
- P2 · ¿Las combinaciones «sin datos» (`spx-4h`, `ndx-4h`) deben aparecer en algún registro (una línea en la salida
  de `correr`, en el informe RF-13 o en `puerta1.md`)? La recepción lo preguntó (duda 1). · **Bloquea:** no ·
  **Se resuelve con:** RN-26 registra corridas, y una combinación omitida no es corrida; si Sergio quiere el aviso,
  es otra tarea con su texto en la Spec (SE-06).

## 8. Fuera de la Spec
- Actualizar el texto de la Spec: RN-26 (tabla `base` = 30 → «combinaciones con datos: índices solo en diario») y
  el «Listo cuando» de RF-18 («30 filas nuevas»). Es SE-06 de `RESPUESTAS_TANDA1-20261128.md` l. 260: lo integra
  Sergio o una tarea de Spec con bump de versión y `pnpm spec:mapa`; esta tarea no toca `docs/_md/`.
- Ningún paso fuera de `packages/backtest/src/matriz/` fija hoy el número 30 de `base`: Grep sin resultados en
  `.github/workflows/backtest*` ni en `packages/backtest/src/corrida/` (salvo tests con ids simulados). Si apareciera,
  no se cambia aquí.
