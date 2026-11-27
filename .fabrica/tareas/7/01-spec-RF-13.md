# Spec · tarea 7 · RF-13 · Informe por estrategia (`pnpm backtest informe`)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 6 «Supabase», junto con RF-12 y RF-14)

## 1. Objetivo
La CLI del backtest gana la orden `pnpm backtest informe`, que lee las corridas de `packages/backtest/results/` y escribe
un informe Markdown por estrategia (`results/informe-e1.md`, `-e2`, `-e3`) con las métricas agrupadas del diseño, el PF
por combinación, la robustez, los no vistos, el portafolio, el Monte Carlo, el fuera de muestra, la tabla de criterios
(cada uno con su valor y su umbral) y la decisión; y lo sube a Storage. Es para Sergio (lo lee en la Puerta 1, por el
issue que abre RF-18) y para el workflow de la corrida. Solo cifras y la decisión: ninguna recomendación.

## 2. Contexto (fuentes)
- **Spec §3.3 RF-13** (orden, archivo `results/informe-<estrategia>.md`, «subido a Storage», contenido; «Listo cuando»:
  cita cada criterio con valor y umbral; sin recomendaciones de operar, solo cifras y la decisión) · **§3.1 (d)** y
  **§3.5** · **§3.4** (bloque 6) · **§16.4** (tanda).
- **Spec §5.4 RN-26** (bloques `veto`, `robustez`, `no_vistos`, `portafolio`, `prueba`) · **RN-27** (métricas por corrida)
  · **§5.5 RN-28** (criterios in-sample, agrupando los 5 activos: tabla de 11 criterios) · **RN-29** (fuera de muestra
  agrupado por estrategia) · **RN-30** (decisión por estrategia: `activa` si aprobó diseño, robustez, no vistos y fuera de
  muestra, o `descartada`; no existe «observación») · **RN-31** (desplome PF < 1,0 en robustez).
- **Spec §3.3 RF-18** (orden de la corrida automática: subida → informe → decisión; el issue «Puerta 1» lleva «el enlace al
  informe») · **§2.5** (`results/` fuera de git) · **§10 RNF-02** (determinismo) · **§11 RT-08** y **RT-12** (sin red ni
  base remota en tests).
- Issue #7 §Respuestas, última línea: «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que
  no cambia ninguna regla de trading) y déjalo en los pendientes del PR» (base de S1–S9 y P1–P4). ADR-002 (backtest en
  TypeScript) · ADR-001 (Storage de `iapro-dev` solo lo escribe Actions).
- **Tanda con llave** (`referencia.md` §Tanda «Con llave»): el issue nombra como requisitos los RF de la Spec; el plan
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` solo asigna RF-13 al bloque 6 (fila «RF-13 · Informe por estrategia ·
  6 · Supabase») sin criterios propios, así que la fuente del requisito sigue siendo la Spec §3.3 RF-13.
- **Specs hermanas leídas** (todas de esta tarea #7):
  - RF-10: `results/<run_id>/metrics.json` con las claves de su C15 (`codigo`, `estrategia_id`, `activo_id`,
    `timeframe`, `periodo`, `variante`, `variante_gestion`, `veto_macro`, `params_hash`, `fecha_inicio`, `fecha_fin` y las
    16 métricas de §6.2); `periodo` ∈ `diseno, gestion, veto, sesgo, robustez, no_visto, prueba, portafolio`; corridas
    agrupadas con `activo_id` = `agrupado`; `run_id` `veto-<e>-agrupado-agrupado-con|sin`, `robustez-<e>-<activo>-<tf>-rK`,
    `no_vistos-<e>-<activo>-1d-<variante>`, `portafolio-<e>-agrupado-agrupado-<variante>`, `prueba-<e>-<activo>-<tf>-<variante>`
    (sus C3, C9, C10); regla del veto elegido (su C5: se quita solo si el PF sin veto es mayor); PF por combinación de la
    corrida elegida (su C7) y métricas de operaciones juntas (su C10) en `src/matriz/elecciones.ts`. Su §3 NO deja aquí
    «el informe (→ RF-13 · §3.3)».
  - RF-11: `clasificarBacktest(fila, criterios, contexto)` en `radar-core` y el formato del motivo
    `<ruta>: valor <v>, umbral <op> <u>` (números con `String(n)`, `null` literal; sus C2–C8); no lee
    `diseno.activos_pf_1_min` (su S1).
  - RF-12: bucket privado `backtests` de Storage (lo crea su migración) y el patrón de escritura por `fetch` con
    `x-upsert: true`, sin `@supabase/supabase-js` (su C8); su §3 NO deja aquí «el informe por estrategia y su subida a
    Storage».
  - RF-16: `pnpm backtest decidir` escribe `results/decision.json` (su §3 SÍ y C11) y su §3 NO deja aquí «el informe por
    estrategia con la decisión (→ RF-13)». Su P4 propone que RF-13 cite `decision.json`; no se toma: en RF-18 C10 el
    orden es `["informe"]` y después `["decidir"]`, así que al correr `informe` ese archivo aún no existe (S10).
  - RF-18: invoca `["informe"]` sin argumentos tras los `subir` (su C10) y su §3 NO deja aquí «escribir el informe y
    subirlo a Storage»; su resumen «Puerta 1» nombra `informe-e1.md` del disco (su C18).
  - INT-1: su C11 exige que el despachador de la CLI conozca la orden `informe`; une la prueba de punta a punta (C19 de
    esta spec).
  - RF-02: claves de `criteria.yaml` (su C7) y `src/config.ts` (lector de yaml) y `src/cli.ts`.
  - RF-08: su §3 NO deja aquí «el informe (→ #7 RF-13)».
  - Grep `→ #7` en las specs de la tanda: solo RF-08 y RF-18 nombran RF-13, y lo que dejan está en §3 SÍ.
- Mapa: RF-13 y RN-26…RN-31 sin ⚠. Skills `stack-app` (CLI Node en `packages/backtest`, Vitest co-ubicado, sin
  dependencias nuevas), `plataforma-datos` (escritura solo con la clave de servicio en Actions; mocks; nunca qa ni prd),
  `reglas-proyecto` (§1.5 regla 3: la decisión la da código determinista).
- Premisa medida (FA-48, 27-nov-2026): `packages/` no existe en la rama (Glob `packages/**/*.ts` sin resultados). Nada de
  RF-13 está hecho.

## 3. Alcance
**SÍ**
- Orden `informe` en la CLI de `packages/backtest`: sin argumentos escribe y sube los tres informes (E1, E2, E3); con
  `--solo-archivo` solo los escribe. Sin `--solo-archivo` exige `SUPABASE_URL` y `SUPABASE_SECRET_KEY` antes de leer nada.
- Reunir los datos de cada estrategia desde los `metrics.json` de `results/*/` (por `estrategia_id` y `periodo`):
  - diseño agrupado = la corrida `periodo: "veto"` con el veto elegido por la regla de RF-10 C5;
  - PF por combinación (activo × timeframe) de esa corrida, con la función de RF-10 (inyectable);
  - robustez = las corridas `periodo: "robustez"`, agrupadas por `activo_id` + `timeframe`;
  - no vistos = las corridas `periodo: "no_visto"` y sus métricas agrupadas (función de agrupación de RF-10, inyectable);
  - portafolio = la corrida `periodo: "portafolio"`;
  - fuera de muestra = las corridas `periodo: "prueba"` y sus métricas agrupadas (misma función).
- Evaluar los criterios de `criteria.yaml` por estrategia y la decisión de RN-30 (función pura `evaluarEstrategia`,
  exportada para que RF-16 la pueda reutilizar), con el formato de valor y umbral de RF-11 y lo que falta como `null`, que
  no cumple.
- Escribir el Markdown con las secciones de C11 y C12, determinista (sin fecha ni hora del sistema) y sin recomendaciones.
- Subir cada informe al bucket `backtests` en `informes/informe-<e>.md` por `fetch` con upsert e imprimir su enlace.
- Errores sin secretos ni cuerpo del servicio; un paso que falla corta los siguientes.

**NO**
- Correr la matriz, escribir `results/<run_id>/`, elegir la variante de gestión o calcular métricas de una corrida (→ RF-10
  y RF-08 de esta tanda #7 · Spec §3.3 RF-10, RF-08): el informe lee y reutiliza, no recalcula una corrida.
- Clasificar una fila de `backtests` o cambiar el formato del motivo (→ RF-11 de esta tanda #7 · Spec §3.3 RF-11).
- Crear el bucket `backtests`, escribir filas en `backtests`, `activos` o `estrategias` (→ RF-12 de esta tanda #7 · Spec
  §3.3 RF-12); llamar `decidir_combinacion()`, escribir `combinaciones` o `results/decision.json`, y la decisión por
  combinación y por activo (RN-30 «se opera donde PF ≥ 1,0 y el tamaño es ejecutable») (→ RF-16 de esta tanda #7 · Spec
  §3.3 RF-16). El informe tampoco lee `results/decision.json` (S10).
- Llamar `informe` desde `backtest-corrida.yml`, abrir el issue «Puerta 1» y la Puerta 1 entre estrategias
  (`decision.puerta1_activos_min`) (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18, §5.5 RN-30).
- Mostrar el informe en IF-01 (→ RF-15 a RF-17 de esta tanda #7 · Spec §3.2: ninguna pantalla lo nombra).
- Secciones de los bloques `base`, `gestion` y `sesgo` (RF-13 no las nombra); el bloque `guardian` (Fase 3, RN-33).
- Métricas que `metrics.json` no trae (el «retorno por año» de RN-27 no está en RF-10 C15): el informe no las calcula.
- Textos de opinión, consejos o pronósticos; traducir los nombres de las métricas (las filas llevan la clave de §6.2).
- Tocar `packages/backtest/config/**`, `supabase/**`, `package.json`, `pnpm-lock.yaml` o `.github/**`; dependencias
  nuevas (`fetch`, `node:fs` y `node:path` de Node 22 alcanzan).
- Correr `informe` sin `--solo-archivo` desde la nube de la fábrica o desde un test (RT-08).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/backtest/src/informe/datos.ts` | crear | `reunirDatos`: lee `results/*/metrics.json`, elige el diseño agrupado, arma las secciones; `agrupar` y `pfPorCombinacion` inyectables |
| `packages/backtest/src/informe/datos.test.ts` | crear | C3, C4 |
| `packages/backtest/src/informe/criterios.ts` | crear | `evaluarEstrategia`: filas de criterios y decisión (RN-28 a RN-31) |
| `packages/backtest/src/informe/criterios.test.ts` | crear | C5–C10 |
| `packages/backtest/src/informe/markdown.ts` | crear | `escribirInforme`: texto Markdown del informe |
| `packages/backtest/src/informe/markdown.test.ts` | crear | C11–C13 |
| `packages/backtest/src/informe/informe.ts` | crear | orden `informe`: argumentos, variables, escritura de los tres archivos, subida a Storage por `fetch` inyectable |
| `packages/backtest/src/informe/informe.test.ts` | crear | C1, C2, C14–C18 |
| `packages/backtest/src/cli.ts` | modificar | registrar la orden `informe` (C19; el archivo lo crea RF-02) |
| `packages/backtest/src/matriz/elecciones.ts` | modificar | solo si hace falta: exportar la regla del veto elegido, el PF por combinación y la agrupación de operaciones, sin cambiar su comportamiento (S2) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Convenciones de todos los criterios: la raíz del paquete es una carpeta temporal del test con `config/`
(copia de `packages/backtest/config/`) y `results/` con carpetas de corridas inventadas, cada una con su `metrics.json`
(claves de RF-10 C15; valores inventados que fija el probador salvo los que dice el criterio); `agrupar` y
`pfPorCombinacion` son dobles del test salvo en C19; `globalThis.fetch` está reemplazado (`vi.stubGlobal`) por una función
que lanza «red prohibida en tests» y nunca se llama, y `fetch` es un doble inyectado; `SUPABASE_URL =
"https://ejemplo.invalid"` y `SUPABASE_SECRET_KEY = "clave-de-prueba-123"` salvo que el criterio diga otra cosa. Criterios
= `criteria.yaml` (RF-02 C7). «Fila diseño base» = la de RF-11: `operaciones` 400, `profit_factor` 1.5, `t_stat` 2.5,
`expectativa_r` 0.3, `dias_promedio` 6, `mc_dd_p95` 20, `mc_pf_p5` 1.2, `peor_anio_pct` -5, `mayor_ganadora_pct` 10,
`drawdown_max_pct` 12, `retorno_neto_pct` 40. «Estrategia que aprueba» = E1 con: diseño agrupado = fila diseño base;
`pfPorCombinacion` → `spx-1d` 1.2, `ndx-1d` 1.1, `xauusd-1d` 1.3 y 0.8 en las otras 7; 6 corridas `robustez` de `spx-1d`
con `profit_factor` 1.3 y `drawdown_max_pct` 15; `agrupar` de no vistos → `profit_factor` 1.2; `agrupar` de prueba →
`operaciones` 60, `profit_factor` 1.3, `drawdown_max_pct` 15, `expectativa_r` 0.2, `retorno_neto_pct` 8.

*Orden y datos*
- **C1** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` y `results/` con corridas · Cuando se ejecuta la
  orden `informe` sin `--solo-archivo` · Entonces sale con código 1, el error nombra las dos variables por su nombre,
  `fetch` no se llama y no se crea ningún `results/informe-*.md`
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C1 · sin variables de la base no escribe nada»
- **C2** · Dado `results/` vacía (y, en otro caso, sin la carpeta `results/`) · Cuando se ejecuta `informe --solo-archivo`
  · Entonces sale con código 1, el error contiene «no hay corridas en results/», no se crea ningún archivo y `fetch` no se
  llama
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C2 · sin corridas no hay informe»
- **C3** · Dado `results/` con, para E1, `veto-e1-agrupado-agrupado-con` (`veto_macro: true`, `profit_factor` 1.30) y
  `veto-e1-agrupado-agrupado-sin` (`veto_macro: false`, `profit_factor` 1.35); para E2, `veto-e2-agrupado-agrupado-con` y
  `veto-e2-agrupado-agrupado-sin` ambas con `profit_factor` 1.30; para E1 además una corrida de cada `periodo` `diseno`
  (bloque `base`), `gestion`, `robustez` (2), `no_visto` (2), `portafolio` y `prueba` (2); y corridas de E3 de los mismos
  periodos · Cuando se llama `reunirDatos` para E1 y para E2 · Entonces el diseño agrupado de E1 es
  `veto-e1-agrupado-agrupado-sin` y el de E2 es `veto-e2-agrupado-agrupado-con` (RF-10 C5: el veto se quita solo si el PF
  sin veto es mayor); las secciones de E1 traen exactamente sus 2 corridas `robustez`, sus 2 `no_visto`, su `portafolio` y
  sus 2 `prueba`, ordenadas por `codigo`; y ninguna sección trae corridas `diseno`, `gestion`, `sesgo` ni de E3
  · **Verifica:** `packages/backtest/src/informe/datos.test.ts` › «C3 · elige el diseño agrupado y separa las secciones»
- **C4** · Dado los `results/` de C3 · Cuando se llama `reunirDatos` para E1 · Entonces `pfPorCombinacion` se llamó una vez
  con la carpeta de `veto-e1-agrupado-agrupado-sin`; `agrupar` se llamó dos veces, con los `codigo` de las 2 corridas
  `no_visto` de E1 y con los de sus 2 corridas `prueba` (cada lista ordenada); y las métricas agrupadas de no vistos y de
  fuera de muestra son lo que devolvió `agrupar`. Y Dado E2 sin corridas `no_visto` ni `prueba` y E3 sin corridas `veto`,
  Cuando se llama `reunirDatos` para cada una, Entonces `agrupar` no se llama para esas secciones y quedan en `null`, y para
  E3 el diseño agrupado es `null` y `pfPorCombinacion` no se llama
  · **Verifica:** `packages/backtest/src/informe/datos.test.ts` › «C4 · agrupa no vistos y fuera de muestra»

*Criterios y decisión (`evaluarEstrategia`)*
- **C5** · Dado la estrategia que aprueba · Cuando se llama `evaluarEstrategia` · Entonces las 9 primeras filas son, en este
  orden, `{ ruta, corrida, valor, umbral, cumple }` con `corrida` = `veto-e1-agrupado-agrupado-sin`:
  `diseno.operaciones_min` 400 `>= 300` sí · `diseno.activos_pf_1_min` 3 `>= 3` sí · `diseno.profit_factor_min` 1.5
  `>= 1.3` sí · `diseno.t_stat_min` 2.5 `>= 2` sí · `diseno.expectativa_r_min` 0.3 `>= 0.2` sí ·
  `diseno.mc_dd_p95_max_pct` 20 `<= 25` sí · `diseno.mc_pf_p5_min` 1.2 `>= 1.1` sí · `diseno.peor_anio_min_pct` -5
  `>= -8` sí · `diseno.mayor_ganadora_max_pct` 10 `<= 25` sí (RN-28, en el orden de su tabla, sin «Robustez» ni «No
  vistos»); y con la fila diseño base cambiada a `profit_factor` 1.1, `t_stat` 1.5 y `mayor_ganadora_pct` 30, esas tres
  filas dan `cumple: false` y el texto `<ruta>: valor <valor>, umbral <umbral>` de cada fila con `cumple: false` es igual a
  un elemento del `motivo` que devuelve `clasificarBacktest` (RF-11) con la misma fila y `periodo: "diseno"`, y viceversa
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C5 · criterios del diseño con valor y umbral»
- **C6** · Dado la estrategia que aprueba con el diseño agrupado cambiado a `dias_promedio` 11 (y, en otro caso, `null`) ·
  Cuando se llama `evaluarEstrategia` · Entonces la quinta fila es `diseno.expectativa_r_min_larga`, valor 0.3, umbral
  `>= 0.35`, `cumple: false`; y con `dias_promedio` 10 es `diseno.expectativa_r_min`, umbral `>= 0.2` (misma regla que
  RF-11 C4)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C6 · duración media > 10 días exige 0,35R»
- **C7** · Dado `pfPorCombinacion` → `spx-1d` 1.2, `spx-4h` 0.9, `ndx-1d` 0.99, `ndx-4h` 0.98, `xauusd-1d` 0.7,
  `xauusd-4h` 1.0, `eurusd-1d` 0.5, `eurusd-4h` 0.5, `btcusdt-1d` 1.01, `btcusdt-4h` `null` · Cuando se llama
  `evaluarEstrategia` · Entonces la fila `diseno.activos_pf_1_min` tiene valor 3 (`spx`, `xauusd`, `btcusdt`: un activo
  cuenta si al menos una de sus combinaciones tiene PF ≥ `decision.activo_pf_min` = 1.0; `null` no cuenta) y umbral
  `>= 3`, `cumple: true`; y con `spx-1d` en 0.99 el valor es 2 y `cumple: false` (S4)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C7 · activos con PF ≥ 1,0»
- **C8** · Dado 6 corridas `robustez` de `spx-1d` (`robustez-e1-spx-1d-r1` … `-r6`) con `profit_factor` 1.3 y
  `drawdown_max_pct` 15, salvo `-r2` con `profit_factor` 1.15 y `-r5` con `profit_factor` 0.95 · Cuando se llama
  `evaluarEstrategia` · Entonces, tras las 9 de diseño, hay 18 filas: por cada corrida en orden de `codigo`,
  `robustez.pf_mayor_que` (umbral `> 1.15`), `robustez.dd_menor_que_pct` (umbral `< 20`) y `robustez.pf_desplome` (umbral
  `>= 1`), con `corrida` = su `codigo`; `-r2` da `robustez.pf_mayor_que` valor 1.15 `cumple: false` y
  `robustez.pf_desplome` `cumple: true`; `-r5` da `false` en `robustez.pf_mayor_que` y en `robustez.pf_desplome`; las demás
  dan `true` en las tres (RN-28 robustez, RN-31)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C8 · robustez por variante con su desplome»
- **C9** · Dado la estrategia que aprueba · Cuando se llama `evaluarEstrategia` · Entonces, tras las de robustez, siguen en
  este orden: `no_vistos.pf_min` (corrida `no_vistos agrupado`) valor 1.2 umbral `>= 1.1` sí; y con corrida `prueba
  agrupado`: `prueba.operaciones_min` 60 `>= 50` sí · `prueba.profit_factor_min` 1.3 `>= 1.2` sí · `prueba.dd_max_pct` 15
  `<= 18` sí · `prueba.expectativa_r_min` 0.2 `>= 0.15` sí · `prueba.expectativa_fraccion_diseno_min` 0.2 `>= 0.15` sí
  (umbral = 0.5 × `expectativa_r` del diseño agrupado, 0.3) · `prueba.neto_positivo` 8 `> 0` sí (RN-28 no vistos, RN-29
  agrupado por estrategia; formato de RF-11 C7)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C9 · no vistos y fuera de muestra agrupados»
- **C10** · Dado la estrategia que aprueba más 6 corridas `robustez` de `ndx-1d` con `profit_factor` 1.0 · Cuando se llama
  `evaluarEstrategia` · Entonces la decisión es `activa` (basta una combinación con sus 6 variantes cumpliendo: RF-10 S10).
  Y Dado la estrategia que aprueba con un solo cambio en cada caso: (a) `t_stat` del diseño 1.9; (b) las 6 de `spx-1d` con
  una en `profit_factor` 1.1; (c) solo 5 corridas `robustez` de `spx-1d` (`robustez.variantes` = 6); (d) `agrupar` de no
  vistos con `profit_factor` 1.0; (e) `agrupar` de prueba con `retorno_neto_pct` 0; (f) diseño agrupado `null`; (g) sin
  corridas `robustez`; (h) `agrupar` de prueba `null` · Cuando se llama `evaluarEstrategia` · Entonces la decisión es
  `descartada` en los 8 casos; en (f) las 9 filas de diseño traen valor `null` y `cumple: false`; en (g) hay 3 filas de
  robustez con `corrida` `—`, valor `null` y `cumple: false`; en (h) las 6 filas de prueba traen valor `null` (RN-30: no
  existe «observación»; lo que falta no aprueba, S3)
  · **Verifica:** `packages/backtest/src/informe/criterios.test.ts` › «C10 · decisión activa o descartada»

*Markdown (`escribirInforme`)*
- **C11** · Dado los datos y la evaluación de la estrategia que aprueba · Cuando se llama `escribirInforme` · Entonces el
  texto empieza con `# Informe E1`, luego una línea `params_hash: <valores>` con los `params_hash` distintos de sus corridas
  ordenados y separados por `, `, y trae estos encabezados `##` exactamente en este orden: `Diseño agrupado (5 activos)`,
  `Por combinación (diseño)`, `Robustez`, `No vistos`, `Portafolio`, `Monte Carlo`, `Fuera de muestra`, `Criterios`,
  `Decisión`
  · **Verifica:** `packages/backtest/src/informe/markdown.test.ts` › «C11 · secciones en orden»
- **C12** · Dado los datos de C11 · Cuando se llama `escribirInforme` · Entonces: (a) `Diseño agrupado`, `Portafolio` y la
  fila agrupada de `No vistos` y de `Fuera de muestra` son tablas `| Métrica | Valor |` con las 16 claves de métricas de
  RF-10 C15 en ese orden (`operaciones` … `mc_pf_p5`); (b) `Por combinación` es `| Activo | Timeframe | PF |` con una fila
  por combinación ordenada por activo y timeframe; (c) `Robustez` es `| Corrida | PF | DD % |` y `No vistos` y `Fuera de
  muestra` abren con `| Corrida | Operaciones | PF |` con una fila por corrida; (d) `Monte Carlo` es `| Corrida | DD P95 % |
  PF P5 |` con el diseño agrupado y el portafolio; (e) `Criterios` es `| Criterio | Corrida | Valor | Umbral | Cumple |`
  con una fila por cada fila de `evaluarEstrategia`, en su orden, `Cumple` = `sí` o `no` (p. ej. `| diseno.operaciones_min
  | veto-e1-agrupado-agrupado-sin | 400 | >= 300 | sí |`); (f) bajo `Decisión` hay exactamente una línea no vacía,
  `Decisión: activa` (o `Decisión: descartada`); (g) un valor que falta se escribe `null`; los números con `String(n)`
  (RF-11 S7)
  · **Verifica:** `packages/backtest/src/informe/markdown.test.ts` › «C12 · tablas, criterios con valor y umbral, y decisión»
- **C13** · Dado el informe de la estrategia que aprueba y el del caso (a) de C10 (descartada) · Cuando se buscan en el
  texto, sin distinguir mayúsculas, las expresiones `recomend`, `suger`, `aconsej`, `conviene`, `deber[ií]a`, `compr[ae]`,
  `vend[ae]`, `oportunidad`, `pronóstico` y `!` · Entonces ninguna aparece en ninguno de los dos (RF-13 «no contiene
  recomendaciones de operar: solo cifras y la decisión»)
  · **Verifica:** `packages/backtest/src/informe/markdown.test.ts` › «C13 · sin recomendaciones»

*Archivos y Storage (orden `informe`)*
- **C14** · Dado `results/` con corridas de E1, E2 y E3 · Cuando se ejecuta `informe --solo-archivo` dos veces, borrando los
  informes entre una y otra · Entonces sale con código 0 las dos veces, deja exactamente `results/informe-e1.md`,
  `results/informe-e2.md` y `results/informe-e3.md`, el sha256 de cada uno es igual en las dos ejecuciones (RNF-02),
  `fetch` no se llama y no se crea ni cambia ningún otro archivo de `results/`
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C14 · tres informes, mismos bytes, sin subir» · y
  `grep -nE "Date\.now|new Date\(" packages/backtest/src/informe/datos.ts packages/backtest/src/informe/criterios.ts packages/backtest/src/informe/markdown.ts packages/backtest/src/informe/informe.ts`
  sin salida (código 1)
- **C15** · Dado `results/` de C14 y el doble de `fetch` que responde 200 · Cuando se ejecuta `informe` · Entonces hay
  exactamente 3 llamadas, en orden e1, e2, e3, todas POST a
  `https://ejemplo.invalid/storage/v1/object/backtests/informes/informe-<e>.md` con `Content-Type: text/markdown;
  charset=utf-8`, `x-upsert: true`, `apikey` y `Authorization: Bearer` con la clave, y como cuerpo el contenido exacto del
  archivo escrito; la salida estándar trae, por cada una, la línea `informe E<n>:
  https://ejemplo.invalid/storage/v1/object/authenticated/backtests/informes/informe-e<n>.md`; sale con código 0
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C15 · sube los tres informes a Storage»
- **C16** · Dado el mismo caso de C15 · Cuando se ejecuta `informe` dos veces seguidas · Entonces las dos salen con código 0
  y hacen la misma secuencia de llamadas, con las mismas URL, cabeceras y cuerpos (re-subir reemplaza, no duplica)
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C16 · re-subir repite el mismo upsert»
- **C17** · Dado el doble de `fetch` que responde a la subida de `informe-e1.md` con estado 500 y cuerpo
  `{"message":"detalle interno"}` · Cuando se ejecuta `informe` · Entonces sale con código 1, el error contiene «500» e
  «informe-e1.md», ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`, y no hay llamadas para
  `informe-e2.md` ni `informe-e3.md`
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C17 · error de Storage sin secretos ni cuerpo»
- **C18** · Dado la ejecución de C15 · Cuando se revisan todas las URL que recibió `fetch` y el código de la orden ·
  Entonces todas empiezan con `https://ejemplo.invalid/storage/v1/object/backtests/informes/`; y
  `grep -nE "rest/v1|/rpc/|combinaciones|decision\.json" packages/backtest/src/informe/informe.ts packages/backtest/src/informe/datos.ts packages/backtest/src/informe/criterios.ts packages/backtest/src/informe/markdown.ts`
  no devuelve nada (código 1) (el informe no escribe en la base ni lee la decisión de RF-16: RF-12 y RF-16 son dueños de
  esas escrituras)
  · **Verifica:** `packages/backtest/src/informe/informe.test.ts` › «C18 · solo Storage, nunca la base» · y el grep citado

*CLI y cableado*
- **C19** · Dada la CLI de `packages/backtest` · Cuando se busca la orden y su cableado · Entonces `informe` está
  registrada en `src/cli.ts` y llama la función de `src/informe/informe.ts`; y `informe.ts`, cuando no recibe dobles, pasa
  a `reunirDatos` como `agrupar` y `pfPorCombinacion` funciones importadas desde `../matriz/` (las de RF-10, S2)
  · **Verifica:** `grep -n "informe" packages/backtest/src/cli.ts` devuelve una línea que registra la orden y otra que
  importa desde `./informe/informe` · `grep -n "../matriz/" packages/backtest/src/informe/informe.ts` devuelve al menos una
  línea de import (registrar y cablear no tienen comportamiento propio aparte de C1–C18; la prueba de punta a punta con
  las funciones reales y el despachador es de INT-1, su C11)

## 6. Riesgos y supuestos
- **Riesgo de datos:** la orden escribe en el bucket privado `backtests` de Storage (`informes/informe-e<n>.md`, con
  upsert: reemplaza la versión anterior, sin historial) solo cuando la corre `backtest-corrida.yml` con los secretos del
  environment `dev` (RF-18); no escribe en ninguna tabla ni en n8n. Es la única escritura irreversible de esta RF (la
  versión anterior del informe se pierde; la recupera el artefacto de 14 días de RF-18). Los tests simulan `fetch` y nunca
  tocan Storage ni una base (RT-08). `results/` está fuera de git.
- **Riesgo de seguridad:** `SUPABASE_SECRET_KEY` solo se lee del entorno dentro de `informe.ts` y nunca se imprime (C17);
  ninguna URL ni ref de proyecto fijos en el código: el enlace sale de `SUPABASE_URL` (skill `plataforma-datos`).
- **Riesgo de coherencia:** la decisión del informe (por estrategia) y la que RF-16 escribe con `decidir_combinacion()`
  (por combinación) salen de dos piezas; si RF-16 no reutiliza `evaluarEstrategia`, pueden contradecirse (P1; INT-1 P2).
- **Nivel esperado:** **bajo** por el script (`packages/backtest/src/**` no está en la tabla de alto ni en
  `riesgo.reglas_proyecto`); el revisor-riesgo puede subirlo a **medio** por la escritura en Storage de `iapro-dev`. La
  tanda completa queda **alta** por otros bloques (`packages/backtest/config/**`, `supabase/migrations/**`,
  `pnpm-lock.yaml`, `.github/**`) y por ser tanda con llave (no se baja). Lo subiría en esta RF tocar
  `packages/backtest/config/**`, `supabase/**` o `package.json` (los excluye §3 NO).
- **S1** · Nombre del archivo y de su objeto en Storage: `informe-e1.md` (id de la estrategia en minúsculas, como los
  `run_id` de RF-10 C2), en el bucket `backtests` de RF-12 bajo `informes/` (ningún `run_id` empieza con `informes`). La
  Spec dice «subido a Storage» sin bucket; `backtests` es el bucket privado de los resultados del backtest y su política de
  lectura de RF-12 cubre el objeto · Fuente: Spec §3.3 RF-13, RF-12; spec de RF-12 §3 SÍ; spec de RF-10 C2.
- **S2** · El informe no recalcula métricas de corridas: el veto elegido, el PF por combinación y las métricas de
  operaciones juntas salen de las funciones de RF-10 (`src/matriz/elecciones.ts`), para que el informe diga lo mismo que la
  matriz usó. Si alguna no está exportada, el constructor solo la exporta, sin cambiar su comportamiento; si vive en otro
  archivo de `src/matriz/`, la exporta allí y lo anota en su informe de construcción y en los pendientes del PR (CE1 marcará
  la ruta: lo decide el aprobador) · Fuente: FA-125; spec de RF-10 C5, C7, C10.
- **S3** · Un valor o un grupo que falta (`null`, sin corridas) no cumple, y la estrategia queda `descartada` · Fuente:
  issue §Respuestas («el supuesto más conservador»); RN-28 «Todos deben cumplirse»; spec de RF-11 S2.
- **S4** · «Activos con PF ≥ 1,0» (RN-28) = activos del diseño con al menos una combinación (activo × timeframe) con
  PF ≥ `decision.activo_pf_min` (1.0, el mismo umbral que RF-10 C7 usa para las combinaciones vivas); un PF `null` no
  cuenta · Fuente: RN-28, RN-30; spec de RF-10 C7. Ver P2.
- **S5** · Decisión por estrategia (RN-30) = `activa` si cumplen las 9 filas de diseño, al menos una combinación tiene sus
  `robustez.variantes` (6) corridas cumpliendo las 3 filas de robustez, cumple `no_vistos.pf_min` y cumplen las 6 filas de
  fuera de muestra; si no, `descartada`. Que una combinación caiga en robustez no descarta la estrategia (RF-10 S10 y C8:
  sigue con las demás) · Fuente: RN-30, RN-31; spec de RF-10 C8 y S10. Ver P1.
- **S6** · Fuera de muestra y no vistos se juzgan agrupados por estrategia (RN-29 «≥ 50 operaciones agrupadas por
  estrategia»; RN-28 «PF agrupado»), y la expectativa de diseño para la fracción de RN-29 es la del diseño agrupado de la
  misma estrategia · Fuente: RN-28, RN-29. Ver P3.
- **S7** · `robustez.pf_desplome` (RN-31) va como fila propia con umbral `>= 1` aunque `robustez.pf_mayor_que` (> 1,15) ya
  lo cubra: RF-13 pide citar cada criterio de `criteria.yaml`. No van como filas los parámetros que no son un umbral
  sobre una cifra (`diseno.duracion_larga_dias`, que elige la fila de expectativa; `robustez.variantes`, que cuenta en
  S5; `decision.*`) · Fuente: spec de RF-02 C7; Spec §3.3 RF-13.
- **S8** · Las filas de las tablas usan las claves de §6.2 (`profit_factor`, `mc_dd_p95`…) y no una traducción: así no se
  inventan rótulos y el informe calza con `backtests` y con IF-01 · Fuente: Spec §6.2, RN-27.
- **S9** · El informe no lleva fecha de generación (RNF-02: misma entrada, mismos bytes); la fecha la da el commit y el
  artefacto de la corrida (RF-18) · Fuente: Spec §10 RNF-02, §3.3 RF-18.
- **S10** · La decisión del informe la calcula `evaluarEstrategia` y no se lee de `results/decision.json` de RF-16: en la
  corrida automática `informe` va antes que `decidir` (Spec §3.3 RF-18 «informe (RF-13); decisión por combinación
  (RF-16)»; spec de RF-18 C10), así que ese archivo aún no existe · Fuente: Spec §3.3 RF-18; spec de RF-16 P4.
- Sin interfaz ni mutación desde una pantalla: no aplican la Regla D ni el mensaje canónico al usuario (los errores son de
  una CLI que se lee en el log de Actions).
- Ningún criterio se corrió antes de escribirlo: esta sesión no tiene terminal; los greps de C14, C18 y C19 son literales
  simples sobre archivos de §4 (no recursivos) y los mide el probador o el auditor.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (issue #7 §Respuestas: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Son para Sergio en la lista de pendientes del PR.
- P1 (para RF-16 e INT-1) · ¿La decisión por combinación de RF-16 debe salir de la misma evaluación que el informe
  (`evaluarEstrategia`), para que el informe y `combinaciones` nunca digan cosas distintas? Esta spec la exporta (S5) ·
  **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-13 y RF-16, §5.5 RN-30
- P2 · «Activos con PF ≥ 1,0: ≥ 3 de 5» (RN-28): ¿el PF de un activo es el de cada combinación (activo × timeframe, basta
  una) o el de sus dos timeframes juntos? Esta spec cuenta el activo si una combinación llega a 1,0 (S4) · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.5 RN-28 y RN-30
- P3 · RN-29 «no menor a la mitad de la del diseño»: ¿la del diseño agrupado de la estrategia (esta spec, S6) o la de cada
  combinación (RF-11 S6, por fila)? · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-29
- P4 · ¿En qué bucket y ruta de Storage vive el informe? Esta spec usa `backtests/informes/` (S1) · **Bloquea:** no ·
  **Se resuelve con:** Spec §3.3 RF-13, §6 (Storage)

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-13 tal como está en la Spec §3.3. El nombre del objeto en Storage (S1), el
  orden de las secciones y de las filas (C11, C12) y la línea `informe E<n>: <enlace>` (para el issue de RF-18) se fijan
  para que la salida sea determinista y verificable; no son reglas de trading nuevas.
- El «retorno por año» de RN-27 no está en `metrics.json` (RF-10 C15) y el informe no lo muestra; si Sergio lo quiere en
  el informe, primero tiene que escribirlo la matriz.
