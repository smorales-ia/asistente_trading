# Spec · tarea 7 · RF-16 · IF-01 Estrategias y combinaciones (solo lectura) y la RPC `decidir_combinacion`

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 7 «IF-01», junto con RF-15 y RF-17)

## 1. Objetivo
Deja escrita, por código y sin que nadie la elija a mano, la decisión `activa` / `descartada` de cada combinación
estrategia + activo + timeframe que llegó al fuera de muestra: una función pura aplica RN-28 a RN-30 sobre las corridas
de `backtests`, la orden `pnpm backtest decidir` la guarda con la RPC `decidir_combinacion()` (la llama el workflow de la
corrida, RF-18) y la tabla `combinaciones` guarda el resultado con su historial. Sergio la lee en la pantalla
`/backtest/combinaciones`, que es de solo lectura y no tiene botones de decisión. Él solo confirma la Puerta 1.

## 2. Contexto (fuentes)
- Spec §3.3 RF-16: requisito y «Listo cuando». La RPC rechaza con `P0001` y el mensaje «La combinación no tiene fuera de muestra registrado» si falta la corrida `prueba`. Con las 30 filas de prueba de RF-11, la decisión automática coincide con la de RN-30 calculada a mano. La pantalla no tiene botones de decisión. También fija que `decidido_por` = «criterios pre-registrados» y que la RPC se llama tras el bloque `prueba`.
- Spec §3.2: ruta base `/backtest`, «Solo lectura (v1.1.0)». Fila «Estrategias y combinaciones»: ruta `/backtest/combinaciones`; por estrategia 5 activos × 2 timeframes con estado, PF neto, t-stat, DD P95 y enlaces a sus corridas; agregado por estrategia; no vistos; fuera de muestra. Fila «Detalle de corrida»: ruta `/backtest/corridas/[codigo]`.
- Spec §8.2, fila «Estrategias y combinaciones»: zonas (matriz, agregado, no vistos, fuera de muestra, decisión aplicada por criterios con su motivo, «sin botón, RF-16»); datos `backtests` y `combinaciones`; «— (solo lectura)». Spec §8.1: Server Components; tokens en `@theme`; shadcn sobre `@base-ui/react`, sin Radix ni `asChild`; mensaje canónico; semáforo con texto; español con tildes.
- Spec §5.5: RN-28 (in-sample agrupado, «activos con PF ≥ 1,0: ≥ 3 de 5», robustez en las 6 variantes, no vistos), RN-29 (fuera de muestra), RN-30 (decisión por estrategia y por activo, «PF ≥ 1,0 y el tamaño es ejecutable», Puerta 1 = una estrategia `activa` en ≥ 3 de 5 activos, «No existe observación») y RN-31 (desplome de una variante). Spec §5.8: no elegir el mejor de muchos.
- Spec §6: convenciones. §6.1: `es_lector()`; escribe solo el service role o una RPC. §6.2, fila `combinaciones`: columnas; «Solo por RPC `decidir_combinacion()`; historial en `combinaciones_historial` por trigger»; «Es la única tabla que el radar consulta». §6.2, filas `backtests`, `estrategias` y `preregistros`. §6.4, fila `decidir_combinacion(estrategia, activo, timeframe, decision, motivo)`: «Exige corrida `prueba` registrada; nunca observación».
- Spec §10 RNF-03 (idempotencia), RNF-04 (RLS) y RNF-07 (UTC en la base; la UI muestra la hora de Chile). §11 RT-08 (tests sin base remota ni red).
- Issue #7 §Respuestas: «Decisión por combinación (RF-16): la aplica backtest-corrida.yml con RN-28 a RN-30; la pantalla es de solo lectura». También: «Interfaz (RF-15 a RF-17): … con §8.1 y §8.2; sin v0». Y la última línea: «Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador … y déjalo en los pendientes del PR». Por eso los huecos de §7 no bloquean y llevan su supuesto en §6.
- Plan de la llave `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`, fila RF-16: es solo índice («si algo choca, manda la Spec»).
- Specs hermanas leídas, que dejan esto a RF-16:
  - `01-spec-RF-11.md` §3 NO: «la decisión por combinación y por estrategia (agrupar los 5 activos, “activos con PF ≥ 1,0: ≥ 3 de 5”, desplome de una variante de robustez RN-31, Puerta 1), la tabla `combinaciones` y `decidir_combinacion()`». Su §3 SÍ crea el fixture de 30 filas `packages/radar-core/fixtures/clasificacion/filas.json`, que usa «(más adelante) RF-16».
  - `01-spec-RF-12.md` §3 NO: «la tabla `combinaciones`, `combinaciones_historial` y `decidir_combinacion()`».
  - `01-spec-RF-02.md` §3 NO: «`combinaciones` y `decidir_combinacion()`». Su C7 fija en `criteria.yaml` las claves `decision.activo_pf_min` 1.0, `decision.puerta1_activos_min` 3, `decision.estados`, `diseno.activos_pf_1_min` 3 y `robustez.variantes` 6.
  - `01-spec-RF-10.md` §3 NO: «`decidir_combinacion()` (→ RF-16)» y «la decisión final por combinación (RN-30, RF-16)». Sus S4, S8 y S10 dicen qué corridas existen: `prueba` corre solo para las combinaciones vivas tras diseño, robustez y no vistos, y `metrics.json` trae `variante_gestion` y `veto_macro`.
  - Las specs de RF-13, RF-14, RF-15, RF-17 y RF-18 aún no existen (Glob en la carpeta de la tarea).
  - Grep `→ RF-16` y `RF-16` en las specs escritas: solo lo de arriba.
- ADR-001 (las migraciones llegan a `iapro-dev` solo por GitHub Actions) · ADR-002 (backtest en TypeScript).
- Skills: `plataforma-datos` (RLS en toda tabla; RPC `security definer` con `search_path = ''`; nunca `UPDATE` directo a `combinaciones`; pgTAP por tabla y por RPC; mocks), `stack-app` (§Innegociables; Server Component por defecto; Vitest co-ubicado sin dependencias de testing nuevas; versiones exactas), `reglas-proyecto` (cero lógica de negocio en la UI; mensaje canónico; semáforo con texto; §1.5 reglas 3, 4 y 10).
- Mapa: RF-16, RN-28, RN-29 y RN-30 sin ⚠.
- Premisa medida (FA-48):
  - `apps/` y `packages/` no existen en la rama (Glob vacío).
  - `supabase/migrations/` trae solo `0001_base.sql` y `0002_backtest.sql`. Ninguna migración nombra `combinaciones`.
  - `pnpm-workspace.yaml` ya incluye `apps/*`.
  - `scripts/producto/gate-paso.mjs:47-49` corre `pnpm -r --if-present run <paso>` en cuanto existe un `package.json` en `apps/*`.
  - `scripts/producto/supabase-validar.mjs:34-37` exige `enable row level security` en la misma migración para cada `create table`, también para `combinaciones_historial`.
  - Nada de RF-16 está hecho.

## 3. Alcance
**SÍ**
- Migración con:
  - la tabla `public.combinaciones`, con las columnas de §6.2, una sola fila por `(estrategia_id, activo_id, timeframe)`, `decision` que solo admite `activa` o `descartada`, RLS de solo lectura (`es_lector()`) y sin escritura para `anon` ni `authenticated`;
  - la tabla `public.combinaciones_historial`, con una fila por cada insert o update de `combinaciones` (trigger) y la misma RLS de solo lectura;
  - la RPC `public.decidir_combinacion(estrategia, activo, timeframe, decision, motivo)`, `security definer` con `search_path = ''`, que solo puede ejecutar `service_role`. La RPC:
    - rechaza con `P0001` y el mensaje literal de RF-16 si no hay una corrida `prueba` de esa combinación en el pre-registro vigente;
    - rechaza `decision` fuera de `activa` / `descartada` y un `motivo` vacío;
    - hace upsert de la fila con `params_hash`, `params`, `variante_gestion`, `veto_macro`, `backtests_ids`, `decidido_en` y `decidido_por` = `criterios pre-registrados`.
- Función pura `decidirCombinaciones(filas, criterios)` en `packages/backtest`. Por cada combinación con corrida `prueba` aplica las reglas R1–R6 (S2, C1–C5; RN-28 a RN-31), arma el motivo con un formato fijo y calcula la Puerta 1 (RN-30).
- Orden `pnpm backtest decidir`. Lee el pre-registro vigente (exige `oos_corrido = true`) y sus corridas de `backtests` por la API REST, decide con la función pura, llama `decidir_combinacion` por cada combinación, escribe `packages/backtest/results/decision.json` e imprime «Puerta 1: sí» o «Puerta 1: no».
- Prueba de RF-16 «con las 30 filas de prueba de RF-11»: un archivo con la decisión esperada escrita a mano para las combinaciones de ese fixture, comparado con la salida de la función.
- Pantalla `/backtest/combinaciones` (Server Component, solo lectura). Lee `estrategias`, `activos`, `backtests` y `combinaciones` con la clave publishable bajo RLS y, por estrategia, muestra:
  - la matriz de los 5 activos vistos × `1d`/`4h`, con el estado de la decisión en texto, PF, t-stat y DD P95 de la corrida de diseño, y enlaces a las corridas de la combinación;
  - el motivo de la decisión, quién decidió y cuándo (hora de Chile);
  - las secciones «Agregado por estrategia», «No vistos» y «Fuera de muestra».
  - Sin botones, sin formularios y sin RPC. Con un error de lectura muestra el mensaje canónico.
- Lo mínimo de `apps/dashboard` para que esa pantalla compile, se pruebe y se construya: paquete, TypeScript, Tailwind v4 con los tokens de la paleta, cliente de Supabase de servidor, `cn` y los componentes `ui` que usa. Es compartido en el bloque 7 con RF-15 y RF-17 (ver S11).

**NO**
- Que `backtest-corrida.yml` llame `pnpm backtest decidir` tras el bloque `prueba`, y el issue «Puerta 1» (→ RF-18 de esta tanda #7 · Spec §3.3 RF-18, que lo pide con palabras: «decisión por combinación (RF-16); y abre un issue “Puerta 1”». La spec de RF-18 aún no existe: queda para INT-1 confirmar que la toma).
- Las pantallas Corridas y Detalle de corrida, el `summary.csv` y la redirección a `/entrar` sin sesión (→ RF-15 de esta tanda #7 · Spec §3.3 RF-15 «sin sesión redirige a `/entrar`»; spec aún no escrita). Aquí, sin sesión, RLS no devuelve filas y la matriz queda «Sin decisión».
- Las pantallas Pre-registro y Datos (→ RF-17 de esta tanda #7 · Spec §3.3 RF-17).
- Clasificar una corrida o tocar `clasificar_backtest()`, `criterios`, `backtests` o su fixture de 30 filas (→ RF-11 y RF-12 de esta tanda #7 · Spec §3.3): aquí se leen tal cual.
- Calcular «vivas», correr bloques o recalcular métricas desde `trades.csv` (→ RF-10 de esta tanda #7 · Spec §3.3 RF-10).
- El informe por estrategia con la decisión (→ RF-13 · Spec §3.3 RF-13).
- Cambiar `estrategias.activa` (la Spec no dice quién la escribe; el radar consulta solo `combinaciones`, §6.2; ver P3).
- Un botón, formulario, Server Action, Route Handler o llamada a una RPC desde `apps/dashboard`. Tampoco un estado intermedio («observación», «en revisión»): RN-30.
- Editar `packages/backtest/config/**` (pre-registro, riesgo alto), las migraciones `0001`–`0005` ni `supabase/seed.sql`; tocar `package.json` raíz, `.github/` o `scripts/`.
- Dependencias de testing nuevas (sin Testing Library: se renderiza con `react-dom/server`). Fuera de `apps/dashboard/package.json`, ninguna dependencia nueva; `packages/backtest` escribe por `fetch`, como RF-02 y RF-12.
- Correr `decidir` con variables reales desde la nube de la fábrica o desde un test (RT-08).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0006_combinaciones.sql` | crear | `combinaciones`, `combinaciones_historial`, trigger de historial, RLS, permisos y `decidir_combinacion()` (número: S9) |
| `supabase/tests/0006_combinaciones.test.sql` | crear | C14–C19 |
| `packages/backtest/src/decision/decidir.ts` | crear | `decidirCombinaciones(filas, criterios)`: reglas R1–R6, motivo y Puerta 1 (pura) |
| `packages/backtest/src/decision/decidir.test.ts` | crear | C1–C8 |
| `packages/backtest/src/decision/aplicar.ts` | crear | orden `decidir`: entorno, pre-registro vigente, corridas, llamadas a la RPC por `fetch` inyectable y `results/decision.json` |
| `packages/backtest/src/decision/aplicar.test.ts` | crear | C9–C13 |
| `packages/backtest/src/__fixtures__/decision/esperado-filas-rf11.json` | crear | decisión esperada, escrita a mano, de cada combinación con `prueba` del fixture de 30 filas de RF-11 (C7) |
| `packages/backtest/src/__fixtures__/decision/caso-activa.json` | crear | corridas inventadas de E1 con una combinación que pasa R1–R6 (C1) |
| `packages/backtest/src/cli.ts` | modificar | enrutar la orden `decidir` (archivo de RF-02) |
| `apps/dashboard/app/backtest/combinaciones/page.tsx` | crear | Server Component de la pantalla |
| `apps/dashboard/app/backtest/combinaciones/page.test.tsx` | crear | C20–C24 |
| `apps/dashboard/components/backtest/vista-combinaciones.tsx` | crear | presentación de la matriz, la decisión y las tres secciones (sin estado ni eventos) |
| `apps/dashboard/lib/backtest/combinaciones.ts` | crear | `leerCombinaciones()` (lectura bajo RLS) y `armarVista()` (pura: agrupa por estrategia y celda) |
| `apps/dashboard/lib/backtest/combinaciones.test.ts` | crear | C25, C26 |
| `apps/dashboard/lib/formato.ts` | crear (o modificar si RF-15 lo crea en el bloque) | número es-CL con hasta 2 decimales, «—» para nulo, fecha y hora de Chile |
| `apps/dashboard/lib/supabase/servidor.ts` | crear (o reutilizar si RF-15 lo crea en el bloque) | cliente de servidor con `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` y las cookies de la sesión |
| `apps/dashboard/lib/utils.ts` | crear (o reutilizar) | `cn` |
| `apps/dashboard/components/ui/badge.tsx` | crear (o reutilizar) | shadcn sobre `@base-ui/react` |
| `apps/dashboard/components/ui/table.tsx` | crear (o reutilizar) | shadcn |
| `apps/dashboard/components/ui/card.tsx` | crear (o reutilizar) | shadcn |
| `apps/dashboard/components/ui/alert.tsx` | crear (o reutilizar) | shadcn, variante `destructive` |
| `apps/dashboard/app/layout.tsx` | crear (o reutilizar) | layout raíz, `lang="es"`, importa `globals.css` |
| `apps/dashboard/app/globals.css` | crear (o reutilizar) | Tailwind v4 y `@theme` con la paleta del Radar |
| `apps/dashboard/package.json` | crear (o modificar si RF-15 lo crea) | `"name": "dashboard"`; scripts `dev`, `build`, `test` (`vitest run`), `typecheck`; dependencias exactas (S12) |
| `apps/dashboard/tsconfig.json` | crear (o reutilizar) | extiende `../../tsconfig.base.json`; `jsx` para Next |
| `apps/dashboard/postcss.config.mjs` | crear (o reutilizar) | `@tailwindcss/postcss` |
| `apps/dashboard/vitest.config.ts` | crear (o reutilizar) | JSX automático y alias `@/` para los tests |
| `apps/dashboard/next-env.d.ts` | crear (o reutilizar) | tipos de Next |
| `pnpm-lock.yaml` | modificar | entradas de `apps/dashboard` (`pnpm install --lockfile-only`) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio** (solo lo propio de esta RF).

Convenciones de C1–C8:
- «Fila» = objeto con las columnas de `backtests` (§6.2) que usa la decisión: `id`, `codigo`, `estrategia_id`, `activo_id` (nulo = corrida agrupada, S10), `timeframe`, `periodo`, `variante`, `profit_factor`, `clasificacion` y `metrics`.
- `criterios` = `packages/backtest/config/criteria.yaml` parseado (RF-02 C7).
- «Caso activa» = `src/__fixtures__/decision/caso-activa.json`, con estas filas de E1:
  - `diseno`: una por cada activo de `spx`, `ndx`, `xauusd`, `eurusd` y `btcusdt`, todas en `1d`, con `profit_factor` 1.4, 1.2, 1.1, 0.8 y 0.9;
  - `veto`: dos filas agrupadas, `metrics.veto_macro` `true` con PF 1.5 `aprobada` y `false` con PF 1.3 `descartada`;
  - `robustez`: 6 filas `aprobada` en `spx`-`1d`;
  - `no_visto`: una fila `aprobada` en `dax`-`1d`;
  - `prueba`: una fila `aprobada` en `spx`-`1d`.

Motivo de una `descartada` = las partes que fallan, en el orden R1…R6, unidas con « · ». Números en su forma decimal más corta (`String(n)`).

*Decisión por código (función pura, Vitest)*
- **C1** · Dado el caso activa · Cuando se llama `decidirCombinaciones(filas, criterios)` · Entonces `decisiones` trae exactamente una entrada `{ estrategia_id: "E1", activo_id: "spx", timeframe: "1d", decision: "activa", motivo: "criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados" }`. No hay decisión para combinaciones sin fila `prueba` (S1).
  · **Verifica:** `packages/backtest/src/decision/decidir.test.ts` › «C1 · combinación que pasa R1–R6 queda activa»
- **C2** · Dado el caso activa con un solo cambio en cada caso · Cuando se decide · Entonces la decisión de `spx`-`1d` es `descartada` con este `motivo`:
  - (a) la fila `diseno` de `spx`-`1d` con `profit_factor` 0.95 → `diseño: PF 0.95, umbral >= 1` (R1, RN-30 «PF ≥ 1,0»);
  - (b) sin esa fila → `diseño: sin corrida`;
  - (c) la fila `diseno` de `xauusd` con PF 0.99 → `diseño: 2 activos con PF >= 1, umbral >= 3` (R2, RN-28 «≥ 3 de 5»).
  · **Verifica:** `decidir.test.ts` › «C2 · R1 y R2: PF por activo y 3 de 5»
- **C3** · Dado el caso activa con un solo cambio en cada caso · Cuando se decide · Entonces (R3: cuenta la fila `veto` agrupada de mayor PF, y con empate la de `veto_macro` `true`; RF-10 S4; §5.8 no elegir el mejor de muchos):
  - (a) la fila `veto` de `veto_macro` `true` pasa a `descartada` → `descartada` con `diseño agrupado: descartada`;
  - (b) la fila `veto` de `veto_macro` `true` con PF 1.5 `descartada` y la de `false` con PF 1.5 `aprobada` → `descartada` con `diseño agrupado: descartada` (el empate elige la de `true`);
  - (c) sin filas `veto` → `descartada` con `diseño agrupado: sin corrida`;
  - (d) la fila `veto` de `veto_macro` `true` con PF 1.5 `descartada` y la de `false` con PF 1.6 `aprobada` → sigue `activa` (cuenta la de mayor PF, aunque sea la sin veto).
  · **Verifica:** `decidir.test.ts` › «C3 · R3: diseño agrupado con la configuración elegida»
- **C4** · Dado el caso activa con un solo cambio en cada caso · Cuando se decide · Entonces (R4: RN-28 «en las 6 variantes», RN-31; el 6 sale de `criterios.robustez.variantes`):
  - (a) una de las 6 filas `robustez` en `descartada` → `descartada` con `robustez: 5 de 6 variantes aprobadas`;
  - (b) solo 5 filas `robustez` → `descartada` con `robustez: 5 de 6 variantes aprobadas`;
  - (c) las 6 `aprobada` y una séptima fila `robustez` de `ndx`-`1d` en `descartada` → sigue `activa` (cuentan solo las de su combinación).
  · **Verifica:** `decidir.test.ts` › «C4 · R4: robustez en las 6 variantes de la combinación»
- **C5** · Dado el caso activa con un solo cambio en cada caso · Cuando se decide · Entonces:
  - (a) sin la fila `no_visto` → `descartada` con `no vistos: sin corrida` (R5);
  - (b) la fila `prueba` en `descartada` → `descartada` con `fuera de muestra: descartada` (R6, RN-29);
  - (c) la fila `diseno` de `spx`-`1d` con PF 0.95 y la `prueba` en `descartada` → `diseño: PF 0.95, umbral >= 1 · fuera de muestra: descartada` (varias partes, en orden, unidas con « · »).
  · **Verifica:** `decidir.test.ts` › «C5 · R5, R6 y motivo con varias partes»
- **C6** · Dado filas de E1 y E2 armadas para que E1 quede `activa` en `spx`-`1d`, `ndx`-`1d` y `xauusd`-`4h`, y E2 en `spx`-`1d` y `spx`-`4h` · Cuando se decide · Entonces:
  - `puerta1` es `true`;
  - `estrategias` es `[{ estrategia_id: "E1", activos_activos: ["ndx", "spx", "xauusd"] }, { estrategia_id: "E2", activos_activos: ["spx"] }]`;
  - quitando la fila `prueba` de E1 `xauusd`-`4h`, `puerta1` es `false`;
  - `decisiones` va ordenada por `estrategia_id`, `activo_id` y `timeframe` (orden de texto).
  - Regla: RN-30, «al menos una estrategia `activa` en ≥ 3 de 5 activos» (activos distintos; el 3 sale de `criterios.decision.puerta1_activos_min`).
  · **Verifica:** `decidir.test.ts` › «C6 · Puerta 1 con activos distintos»
- **C7** · Dado `packages/radar-core/fixtures/clasificacion/filas.json` (RF-11), donde cada fila toma como `clasificacion` su `esperado.clasificacion`, y `src/__fixtures__/decision/esperado-filas-rf11.json` · Cuando se decide sobre esas 30 filas con el `criterios` del fixture · Entonces `decisiones` es igual (`toEqual`) al arreglo del archivo esperado, que el probador escribe a mano aplicando R1–R6 a cada combinación con fila `prueba` del fixture, y trae al menos una entrada (Spec §3.3 RF-16 «con las 30 filas de prueba de RF-11, la decisión automática coincide con la de RN-30 calculada a mano»).
  · **Verifica:** `decidir.test.ts` › «C7 · las 30 filas de RF-11 dan la decisión calculada a mano»
- **C8** · Dado cualquier salida de C1–C7 · Cuando se revisan todas las `decision` · Entonces cada una es `activa` o `descartada`, y `grep -niE "observaci" packages/backtest/src/decision/decidir.ts` no devuelve nada (código 1) (RN-30, «nunca observación»).
  · **Verifica:** `decidir.test.ts` › «C8 · solo activa o descartada» · y el grep citado

*Orden `pnpm backtest decidir` (Vitest).*

Convenciones de C9–C13:
- `fetch` es un doble inyectado. `globalThis.fetch` se reemplaza con `vi.stubGlobal` por una función que lanza «red prohibida en tests» y que nunca se llama.
- `SUPABASE_URL = "https://ejemplo.invalid"` y `SUPABASE_SECRET_KEY = "clave-de-prueba-123"`.
- Salvo que el criterio diga otra cosa, el doble responde:
  - al GET de `preregistros`: `[{ "id": "00000000-0000-4000-8000-000000000001", "oos_corrido": true }]`;
  - al GET de `backtests`: las filas del caso activa;
  - a cada POST de la RPC: 200.
- `results/` es una carpeta temporal.

- **C9** · Dado un entorno sin `SUPABASE_URL` ni `SUPABASE_SECRET_KEY` · Cuando se ejecuta `decidir` · Entonces sale con código 1, el error nombra las dos variables, `fetch` no se llama y no se escribe `decision.json`.
  · **Verifica:** `packages/backtest/src/decision/aplicar.test.ts` › «C9 · sin variables no decide»
- **C10** · Dado el doble con cada respuesta por separado: (a) `[]` al GET de `preregistros`; (b) `oos_corrido: false` · Cuando se ejecuta `decidir` · Entonces:
  - las dos salen con código 1;
  - la única llamada a `fetch` es un GET a `https://ejemplo.invalid/rest/v1/preregistros` con `vigente=eq.true`;
  - el error de (a) contiene «no hay pre-registro vigente» y el de (b) contiene «el fuera de muestra no se ha corrido»;
  - no hay ningún POST a `/rest/v1/rpc/` (Spec RF-16 «tras el bloque `prueba`»; RN-25).
  · **Verifica:** `aplicar.test.ts` › «C10 · sin pre-registro vigente o sin fuera de muestra no decide»
- **C11** · Dado el doble por defecto · Cuando se ejecuta `decidir` · Entonces:
  - (a) hay un GET a `https://ejemplo.invalid/rest/v1/backtests` con `preregistro_id=eq.00000000-0000-4000-8000-000000000001`;
  - (b) hay exactamente un POST a `https://ejemplo.invalid/rest/v1/rpc/decidir_combinacion` con el cuerpo JSON exacto `{ "estrategia": "E1", "activo": "spx", "timeframe": "1d", "decision": "activa", "motivo": "criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados" }`;
  - (c) todas las llamadas llevan `apikey` y `Authorization: Bearer` con la clave;
  - (d) `results/decision.json` tiene exactamente estas claves: `preregistro_id`, `puerta1` (`false`), `estrategias` y `decisiones` (las de C1);
  - (e) la salida contiene «Puerta 1: no» y sale con código 0;
  - (f) ninguna URL contiene `/rest/v1/combinaciones` (Spec §6.2: `combinaciones` solo por RPC).
  · **Verifica:** `aplicar.test.ts` › «C11 · llama la RPC por combinación y deja decision.json»
- **C12** · Dado el doble con `[]` al GET de `backtests` · Cuando se ejecuta `decidir` · Entonces:
  - sale con código 0 y no hay POST a `/rest/v1/rpc/`;
  - la salida contiene «ninguna combinación con fuera de muestra» y «Puerta 1: no»;
  - `decision.json` trae `decisiones: []` y `puerta1: false`.
  · **Verifica:** `aplicar.test.ts` › «C12 · sin corridas prueba no llama la RPC»
- **C13** · Dado el doble que responde al POST de la RPC con estado 400 y cuerpo `{"message":"detalle interno"}` · Cuando se ejecuta `decidir` · Entonces:
  - sale con código 1;
  - el error contiene «400» y «E1 spx 1d»;
  - ni el error ni la salida contienen `clave-de-prueba-123` ni `detalle interno`;
  - no se escribe `decision.json`.
  · **Verifica:** `aplicar.test.ts` › «C13 · error de la RPC sin secretos ni cuerpo»

*Esquema y RPC (pgTAP, base local: `pnpm supabase test db`).* Para insertar filas de prueba en `backtests`, el test carga una fila vigente en `criterios` y una en `preregistros`, o desactiva los triggers de usuario de `backtests` dentro de su transacción (como RF-12 C14). El `rollback` lo revierte todo.

- **C14** · Dado la base local con las migraciones · Cuando corre el pgTAP · Entonces existe `public.combinaciones` con estas columnas:
  - `id` uuid con valor por defecto;
  - `estrategia_id` text no nulo, con clave foránea a `estrategias(id)`;
  - `activo_id` text no nulo, con clave foránea a `activos(id)`;
  - `timeframe` text no nulo, con check `1d`/`4h`;
  - `decision` text no nulo, con check que admite solo `activa` y `descartada`;
  - `motivo` text no nulo;
  - `params_hash` text, `params` jsonb, `variante_gestion` text, `veto_macro` boolean y `backtests_ids` uuid[];
  - `decidido_en` timestamptz no nulo;
  - `decidido_por` text no nulo.

  Además:
  - hay un índice único sobre `(estrategia_id, activo_id, timeframe)`;
  - existe `public.combinaciones_historial` con `historial_id` uuid, `registrado_en` timestamptz con valor por defecto `now()` y las mismas columnas de `combinaciones` (con `id` como `combinacion_id`);
  - las dos tablas tienen RLS activa y sus políticas son exactamente `[combinaciones_leer]` y `[combinaciones_historial_leer]` (select para `authenticated` con `es_lector()`);
  - `anon` no tiene ningún privilegio y `authenticated` solo `select`.
  · **Verifica:** `supabase/tests/0006_combinaciones.test.sql` › «C14 · tablas, RLS y permisos» · y `node scripts/producto/supabase-validar.mjs` código 0
- **C15** · Dado la migración aplicada · Cuando el pgTAP consulta `pg_proc` y los privilegios · Entonces:
  - `public.decidir_combinacion(text, text, text, text, text)` existe, con `prosecdef = true` y `proconfig` que contiene `search_path=""`;
  - `has_function_privilege('service_role', …, 'execute')` es verdadero;
  - para `authenticated` y `anon` es falso.
  · **Verifica:** `0006_combinaciones.test.sql` › «C15 · RPC security definer solo para service_role»
- **C16** · Dado un pre-registro vigente y, para `E1`-`spx`-`1d`, solo una fila `diseno` en `backtests` · Cuando se llama `decidir_combinacion('E1', 'spx', '1d', 'activa', 'x')` · Entonces:
  - falla con SQLSTATE `P0001` y el mensaje exacto «La combinación no tiene fuera de muestra registrado»;
  - `combinaciones` y `combinaciones_historial` siguen sin filas;
  - lo mismo pasa si la fila `prueba` de esa combinación cuelga de un pre-registro que no es el vigente.
  · **Verifica:** `0006_combinaciones.test.sql` › «C16 · sin corrida prueba registrada rechaza» (`throws_ok(..., 'P0001', 'La combinación no tiene fuera de muestra registrado')`)
- **C17** · Dado un pre-registro vigente y, para `E1`-`spx`-`1d`, tres filas en `backtests` de ese pre-registro (`diseno`, `robustez` y `prueba`; la de `prueba` con `params_hash` = `'c'` × 64 y `metrics` = `{"variante_gestion": "be_1r", "veto_macro": true}`), más una fila `prueba` de `E1`-`ndx`-`1d` · Cuando se llama `decidir_combinacion('E1', 'spx', '1d', 'activa', 'motivo de prueba')` · Entonces hay exactamente una fila en `combinaciones` con:
  - `decision = 'activa'` y `motivo = 'motivo de prueba'`;
  - `params_hash` = `'c'` × 64, `variante_gestion = 'be_1r'` y `veto_macro = true`;
  - `params` = `estrategias.params_base` de `E1`;
  - `backtests_ids` con exactamente los 3 `id` de `spx`-`1d` (sin el de `ndx`);
  - `decidido_por = 'criterios pre-registrados'` y `decidido_en` no nulo.

  Además, `combinaciones_historial` tiene 1 fila con esos mismos valores.
  · **Verifica:** `0006_combinaciones.test.sql` › «C17 · registra la decisión con sus corridas»
- **C18** · Dado el estado final de C17 · Cuando se llama otra vez `decidir_combinacion('E1', 'spx', '1d', 'descartada', 'otro motivo')` · Entonces:
  - `combinaciones` sigue con 1 fila para esa combinación, ahora con `decision = 'descartada'` y `motivo = 'otro motivo'`;
  - `combinaciones_historial` tiene 2 filas: la primera `activa` y la segunda `descartada` (RNF-03; historial por trigger, §6.2).
  · **Verifica:** `0006_combinaciones.test.sql` › «C18 · decidir otra vez actualiza y deja historial»
- **C19** · Dado el estado de partida de C17 · Cuando se llama `decidir_combinacion` con `decision` = `'observación'`, luego con `'activa'` y `motivo` = `''`, y luego con `motivo` nulo · Entonces:
  - las tres fallan con SQLSTATE `22023` y no dejan filas en `combinaciones` ni en `combinaciones_historial`;
  - un `insert` directo en `combinaciones` como `authenticated` falla con `42501` (§6.2 «Solo por RPC»; RN-30 «No existe observación»).
  · **Verifica:** `0006_combinaciones.test.sql` › «C19 · nunca observación, motivo obligatorio y sin escritura directa»

*Pantalla `/backtest/combinaciones` (Vitest).* Se renderiza con `renderToStaticMarkup` de `react-dom/server` sobre el resultado de `await Page()`, con `@/lib/backtest/combinaciones` simulado con `vi.mock`.

«Datos de ejemplo» = valores inventados:
- estrategias `E1` «Estrategia Uno» y `E2` «Estrategia Dos»;
- en `E1`:
  - fila `diseno` de `spx`-`1d` con `codigo` `base-e1-spx-1d`, `profit_factor` 1.42, `t_stat` 2.5 y `mc_dd_p95` 20.5;
  - fila `diseno` de `ndx`-`1d` con `codigo` `base-e1-ndx-1d`;
  - fila `prueba` de `spx`-`1d` con `codigo` `prueba-e1-spx-1d-be_1r`, `aprobada`;
  - fila agrupada `veto` con `codigo` `veto-e1-agrupado-agrupado-con`;
  - fila `no_visto` de `dax`-`1d` con `codigo` `no_vistos-e1-dax-1d-be_1r`;
- en `combinaciones`:
  - `E1`-`spx`-`1d` `activa`, motivo «criterios pre-registrados: diseño, robustez, no vistos y fuera de muestra aprobados», `decidido_por` «criterios pre-registrados», `decidido_en` `2026-12-01T15:30:00Z`;
  - `E1`-`ndx`-`1d` `descartada`, motivo «fuera de muestra: descartada».

- **C20** · Dado los datos de ejemplo · Cuando se renderiza la página · Entonces el HTML contiene:
  - el título «Estrategias y combinaciones» y las cabeceras «E1 · Estrategia Uno» y «E2 · Estrategia Dos»;
  - por estrategia, 10 celdas de matriz, cada una con el atributo `data-celda="<activo>-<timeframe>"` (`spx`, `ndx`, `xauusd`, `eurusd`, `btcusdt` × `1d`, `4h`, en ese orden), o sea 20 `data-celda=` en total;
  - «Activa» en la celda `spx-1d` de E1, «Descartada» en la de `ndx-1d` y «Sin decisión» en las otras 8 de E1 y en las 10 de E2;
  - en la celda `spx-1d`, «1,42», «2,5» y «20,5 %», y «—» donde falta la métrica;
  - los enlaces `href="/backtest/corridas/base-e1-spx-1d"` y `href="/backtest/corridas/prueba-e1-spx-1d-be_1r"` (Spec §3.2 «enlaces a sus corridas»).
  · **Verifica:** `apps/dashboard/app/backtest/combinaciones/page.test.tsx` › «C20 · matriz 5 × 2 por estrategia con estado en texto»
- **C21** · Dado los datos de ejemplo · Cuando se renderiza · Entonces el HTML contiene:
  - los dos motivos literales;
  - «criterios pre-registrados»;
  - la fecha de la decisión de `spx-1d` en hora de Chile («01-12-2026» y «12:30») junto a «hora de Chile» (RNF-07);
  - las secciones «Agregado por estrategia», «No vistos» y «Fuera de muestra», con los enlaces a `veto-e1-agrupado-agrupado-con`, `no_vistos-e1-dax-1d-be_1r` y `prueba-e1-spx-1d-be_1r` en su sección;
  - la clasificación de cada corrida en texto («Aprobada» o «Descartada») (Spec §8.2: «decisión aplicada por criterios, con su motivo»; semáforo con texto, §8.1).
  · **Verifica:** `page.test.tsx` › «C21 · motivo, quién y cuándo, y las tres secciones»
- **C22** · Dado los datos de ejemplo · Cuando se renderiza · Entonces:
  - el HTML no contiene `<button`, `<form` ni `<input`;
  - `grep -rnE --exclude-dir=.fabrica --exclude='*.test.*' "use client|decidir_combinacion|\.rpc\(|<Button|<form|onClick" apps/dashboard/app/backtest/combinaciones apps/dashboard/components/backtest/vista-combinaciones.tsx apps/dashboard/lib/backtest` no devuelve nada (código 1) (Spec RF-16 «la pantalla no tiene botones de decisión»; §3.2 «Solo lectura»).
  · **Verifica:** `page.test.tsx` › «C22 · sin botones ni formularios» · y el grep citado
- **C23** · Dado `leerCombinaciones()` simulado para devolver `{ ok: false }` · Cuando se renderiza · Entonces:
  - el HTML contiene, literal, «No pudimos completar la acción. Intenta nuevamente en unos segundos.» dentro de un elemento con `role="alert"`;
  - no contiene ningún `data-celda=`, ni «Supabase» ni «PGRST» (skill `reglas-proyecto` §Mensajes; que el texto del error no llegue hasta aquí lo prueba C25).
  · **Verifica:** `page.test.tsx` › «C23 · error de lectura con el mensaje canónico»
- **C24** · Dado las dos estrategias de los datos de ejemplo sin ninguna fila en `combinaciones` ni en `backtests` · Cuando se renderiza · Entonces:
  - las 20 celdas dicen «Sin decisión» con «—» en PF, t-stat y DD P95;
  - el HTML no contiene «Activa» (lo que la base no trae, la pantalla no lo deduce: skill `reglas-proyecto` §Cero lógica de negocio en la UI).
  · **Verifica:** `page.test.tsx` › «C24 · sin datos no inventa estado»

*Lectura y pureza de la vista (Vitest)*
- **C25** · Dado el cliente de Supabase de `@/lib/supabase/servidor` simulado con `vi.mock` · Cuando se llama `leerCombinaciones()` · Entonces:
  - el cliente recibe `from` con exactamente `estrategias`, `activos`, `backtests` y `combinaciones`, cada una solo con `select`;
  - no se llama `rpc`, `insert`, `update`, `upsert` ni `delete`;
  - si una de las cuatro lecturas devuelve `error` con `message: "detalle interno"`, el resultado es exactamente `{ ok: false }`;
  - `grep -rnE --exclude-dir=.fabrica --exclude-dir=node_modules --exclude-dir=.next "SUPABASE_SECRET_KEY|service_role" apps/dashboard` no devuelve nada (código 1) (skill `plataforma-datos`: la UI lee con la clave publishable bajo RLS).
  · **Verifica:** `apps/dashboard/lib/backtest/combinaciones.test.ts` › «C25 · solo lee, bajo RLS, sin clave secreta» · y el grep citado
- **C26** · Dado los datos de ejemplo · Cuando se llama `armarVista(datos)` · Entonces:
  - la celda `E1`-`spx`-`1d` trae `estado: "activa"`, `profit_factor: 1.42`, el motivo y los `codigo` de sus corridas;
  - la celda `E1`-`eurusd`-`4h` trae `estado: null`;
  - el estado de cada celda sale solo de `combinaciones.decision`: cambiar la `clasificacion` de las filas de `backtests` no cambia ningún `estado`.
  · **Verifica:** `combinaciones.test.ts` › «C26 · el estado sale de combinaciones, no se calcula en la UI»

*Innegociables de interfaz y gate*
- **C27** · Dado la rama con la tarea construida · Cuando se revisa lo que agrega en `apps/dashboard` · Entonces:
  - `git diff origin/dev...HEAD -- 'apps/dashboard/**' 'pnpm-lock.yaml' ':(exclude).fabrica'` no trae ninguna línea agregada con `@radix-ui`, `asChild` ni `tailwind.config`;
  - no existe ningún `apps/dashboard/tailwind.config.*`;
  - `grep -rnE --exclude-dir=.fabrica --exclude='*.test.*' "#[0-9A-Fa-f]{6}\b" apps/dashboard/app/backtest apps/dashboard/components apps/dashboard/lib` no devuelve nada (código 1): los colores van solo como tokens de `@theme` en `globals.css`;
  - `globals.css` trae `#0F766E`, `#15803D`, `#D97706` y `#B91C1C`;
  - `apps/dashboard/package.json` no tiene ningún `^` ni `~` en sus versiones (Spec §8.1; skill `stack-app`).
  · **Verifica:** los comandos citados · `grep -c "0F766E" apps/dashboard/app/globals.css` ≥ 1 · `grep -cE '": "[\^~]' apps/dashboard/package.json` da `0`
- **C28** · Dado el repo con la tarea construida · Cuando se corren `pnpm typecheck`, `pnpm test` y `pnpm build` · Entonces los tres salen con código 0 y `pnpm build` lista la ruta `/backtest/combinaciones`.
  · **Verifica:** los tres comandos (gate del bloque 7; `build` corre en la nube o en el CI)

## 6. Riesgos y supuestos
- **Riesgo de datos (irreversible):** `0006_combinaciones.sql` se aplica en `iapro-dev` al llegar a `dev`, en `iapro-qa` al llegar a `qa` y en prd al llegar a `main`, solo por GitHub Actions. Crea dos tablas vacías, un trigger y una RPC, y no escribe filas. La RPC escribe en `combinaciones` solo cuando la llama `pnpm backtest decidir` con el service role desde el workflow (RF-18). Esa decisión es la que leerá el radar (§6.2 «Es la única tabla que el radar consulta»), y una decisión mal calculada pone o quita una combinación del camino crítico de la Tanda 2. Los tests de Vitest simulan `fetch` y el cliente; el pgTAP corre en la base local.
- **Riesgo de seguridad:**
  - la RPC solo la ejecuta `service_role` (C15); ningún usuario con sesión decide (Spec RF-16: «Sergio no decide combinación por combinación»);
  - `SUPABASE_SECRET_KEY` vive solo en `aplicar.ts` y nunca se imprime (C13); `apps/dashboard` no la nombra (C25);
  - sin políticas de escritura; una política `using (true)` para escribir sería bloqueante (skill `plataforma-datos`).
- **Nivel esperado: alto.** Lo suben `supabase/migrations/0006_combinaciones.sql` (`riesgo.reglas_proyecto`) y `pnpm-lock.yaml` (contrato de riesgo). La tanda ya sale alta por la llave, `packages/backtest/config/**` y `.github/**`. Nunca auto-merge.
- **Sin Regla D:** la pantalla no tiene mutación. El mensaje canónico sí aplica (C23).
- **S1** · Una combinación se decide solo si tiene fila `prueba`. La RPC rechaza las demás (§6.4), así que las combinaciones que no llegaron al fuera de muestra no tienen fila en `combinaciones` y la pantalla las muestra «Sin decisión». · Fuente: Spec §3.3 RF-16 y §6.4; RF-10 S8, S10 y C11.
- **S2** · Reglas de una combinación (E, A, T) con fila `prueba`, sobre las filas de `backtests` del pre-registro vigente. Faltar un dato no aprueba. Es `activa` solo si se cumplen todas:
  - R1: la fila `diseno` (E, A, T) tiene PF ≥ `decision.activo_pf_min`;
  - R2: E cumple R1 en ≥ `diseno.activos_pf_1_min` activos distintos;
  - R3: la fila agrupada `veto` elegida está `aprobada` (S3);
  - R4: hay `robustez.variantes` filas `robustez` (E, A, T) y todas están `aprobada`;
  - R5: E tiene al menos una fila `no_visto` (S4);
  - R6: la fila `prueba` (E, A, T) está `aprobada`.

  · Fuente: RN-28 a RN-31; RF-11 §3 NO; issue §Respuestas (supuesto conservador). Ver P1.
- **S3** · «Diseño agrupado» (R3) = la fila `veto` agrupada de mayor PF, y con empate la de `metrics.veto_macro = true`: es la configuración que RF-10 eligió (su S4: el veto se quita solo si sin veto es estrictamente mejor). No vale «alguna aprobada», que sería elegir el mejor de muchos. · Fuente: RF-10 S4 y S8; Spec §5.8.
- **S4** · R5 solo exige que existan corridas `no_visto`. El «PF agrupado ≥ 1,1» de los no vistos junta las operaciones de 4 corridas, no se puede calcular desde el PF de cada fila, y RF-10 ya lo evalúa antes de correr `prueba` (su S10). Exigir que cada fila `no_visto` apruebe sería una regla más dura que RN-28. · Fuente: RN-28; RF-10 S10. Ver P1.
- **S5** · «El tamaño es ejecutable» (RN-30) no tiene una columna propia en `backtests`. Una combinación cuyo tamaño nunca es ejecutable no opera, así que su `prueba` no llega a 50 operaciones y R6 la descarta (RN-29). · Fuente: RN-30, RN-29; §6.2 `saltadas_por_tamano`. Ver P2.
- **S6** · La orden lee los criterios de `packages/backtest/config/criteria.yaml` con el lector de RF-02 (el mismo commit que firmó el pre-registro) y las corridas de `backtests` en la base, donde `clasificacion` la puso el trigger de RF-11 (la base decide la clasificación; el código solo junta). · Fuente: Spec RF-02, RF-11; §1.5 regla 10.
- **S7** · La RPC copia en la fila de `combinaciones`:
  - `params_hash`, `variante_gestion` y `veto_macro` de la fila `prueba` (las dos últimas desde `metrics`, como las escribe RF-10);
  - `params` de `estrategias.params_base`;
  - en `backtests_ids`, los `id` de todas las filas (E, A, T) del pre-registro vigente.

  `decidido_por` siempre es «criterios pre-registrados». · Fuente: Spec §6.2 `combinaciones`; §3.3 RF-16; RF-10 C16 (claves de `metrics.json`); RF-12 C8 (`metrics` = `metrics.json` completo).
- **S8** · Una fila por combinación con upsert, más el historial por trigger: decidir otra vez (otra corrida manual de RF-18) actualiza la fila y deja la anterior en el historial. Los parámetros de la RPC llevan los nombres de §6.4 (`estrategia`, `activo`, `timeframe`, `decision`, `motivo`), que es como los llama PostgREST. Dentro de la función se califican las columnas para no chocar con esos nombres. · Fuente: Spec §6.2, §6.4, RNF-03.
- **S9** · Numeración: `0003` es de RF-02, `0004` de RF-11 y `0005` de RF-12. Si RF-13, RF-14 o RF-15 toman `0006` antes, el constructor usa el siguiente correlativo y lo anota en 03 y en los pendientes del PR (lo exige `supabase-validar.mjs`). · Fuente: `01-spec-RF-02.md`, `01-spec-RF-11.md` y `01-spec-RF-12.md` §4; `scripts/producto/supabase-validar.mjs:42`.
- **S10** · Corrida agrupada = `activo_id` nulo, como en RF-11 (S8) y RF-12 (S3). RF-10 (S3) escribe `agrupado` en `metrics.json`: si al construir el bloque 7 la base guarda otra cosa, `decidir.ts` trata igual nulo y `agrupado`, y lo anota en 03. · Fuente: `01-spec-RF-10.md` S3, `01-spec-RF-11.md` S8, `01-spec-RF-12.md` S3.
- **S11** · `apps/dashboard` no existe y ninguna spec de la tanda lo crea (Grep `apps/dashboard` en las specs escritas: sin resultados). La pantalla lo necesita para cumplir §8.1, así que su base entra aquí, marcada «crear (o reutilizar)». Si RF-15 o RF-17 (mismo bloque 7, un solo constructor) los definen, se construyen una sola vez y esta RF no los rehace. · Fuente: skill `spec-factory` §4 («va al SÍ si la Spec lo pide en esta pantalla»); Spec §3.2, §8.1, §2.5.
- **S12** · Dependencias de `apps/dashboard`, todas exactas, sin `^`: la versión más alta publicada de la línea que fija la skill `stack-app`, anotada en 03:
  - `next` 16.2.x, `react` y `react-dom` 19.2.x;
  - `@supabase/ssr` y `@supabase/supabase-js`;
  - `tailwindcss` y `@tailwindcss/postcss` 4.x;
  - `@base-ui/react`, `lucide-react`, `clsx` y `tailwind-merge`;
  - en `devDependencies`, `@types/react`, `@types/react-dom` y `@types/node`, junto con `vitest` 4.1.10 y `typescript` 5.7.3, ya en el repo.

  Ninguna de testing: el render es con `react-dom/server`. · Fuente: skill `stack-app` §Base; Spec §2.2.
- **S13** · Formato en pantalla:
  - número con `Intl.NumberFormat('es-CL')`, con hasta 2 decimales;
  - DD P95 con « %»; nulo = «—»;
  - fecha y hora de la decisión en `America/Santiago` con el rótulo «hora de Chile» (en diciembre, UTC−3).

  · Fuente: RNF-07; skill `stack-app` §Innegociables.
- **S14** · El pgTAP necesita la base local (Docker). Si la nube no la tiene, C14–C19 quedan «NO VERIFICABLE» en el gate, y el auditor revisa el SQL y corre `supabase-validar.mjs`. · Fuente: skill `plataforma-datos`; referencia §Dónde se compila.
- Ningún comando de los criterios se corrió antes de escribirlo: esta sesión no tiene terminal. Los greps de C8, C22, C25 y C27 son literales simples; los recursivos (C22, C25 y C27) excluyen `.fabrica` (`--exclude-dir=.fabrica`, FA-137), además de tests, `node_modules` y `.next`, y los mide el probador o el auditor.

## 7. Preguntas abiertas
Todas tienen supuesto y no bloquean (issue #7 §Respuestas: «toma el supuesto más conservador… y déjalo en los pendientes del PR»). Son para Sergio, en los pendientes del PR.
- P1 · RN-30 dice que una estrategia es `activa` si «aprobó diseño, robustez, no vistos y fuera de muestra», pero la Spec no dice con qué corridas de `backtests` se mide cada paso cuando hay filas por activo y filas agrupadas. Esta spec fija R1–R6 (S2–S4). ¿Lo confirmas? · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-28 a RN-31, §5.4 RN-26
- P2 · «El tamaño es ejecutable» (RN-30) no tiene una medida propia en `backtests`. ¿Basta con que el fuera de muestra llegue a 50 operaciones (S5)? · **Bloquea:** no · **Se resuelve con:** Spec §5.5 RN-30, §5.1 RN-03
- P3 · ¿Quién pone `estrategias.activa = true` cuando una estrategia queda `activa`? Ninguna RF lo dice; esta spec no lo toca y el radar lee solo `combinaciones` · **Bloquea:** no · **Se resuelve con:** Spec §6.2 `estrategias` y `combinaciones`; `supabase/migrations/0002_backtest.sql:17`
- P4 (para INT-1, RF-13 y RF-18) · `pnpm backtest decidir` deja `results/decision.json` con la Puerta 1 y las estrategias activas, para que RF-18 arme el issue «Puerta 1» y RF-13 cite la decisión. ¿Lo toman así? · **Bloquea:** no · **Se resuelve con:** Spec §3.3 RF-13 y RF-18
- P5 (para RF-10, RF-11 y RF-12) · Las tres specs no coinciden en cómo se marca una corrida agrupada: RF-10 escribe `activo_id`/`timeframe` = `agrupado`, RF-11 dice `timeframe` no nulo y RF-12 lo admite nulo. Esta spec trata igual nulo y `agrupado` (S10) · **Bloquea:** no · **Se resuelve con:** Spec §6.2 `backtests`; las tres specs hermanas

## 8. Fuera de la Spec
- Los textos de pantalla que la Spec no fija:
  - rótulos de la matriz y de los estados: «Activa», «Descartada», «Sin decisión», «Aprobada»;
  - el formato de números y fechas (S13);
  - el texto del motivo de la decisión (formato de C1–C5);
  - los mensajes de la CLI «Puerta 1: sí/no», «no hay pre-registro vigente», «el fuera de muestra no se ha corrido» y «ninguna combinación con fuera de muestra».

  Los fija esta spec para que haya criterios verificables. No cambian ninguna regla de trading. El título «Estrategias y combinaciones» y los nombres de las secciones salen de la Spec §3.2 y §8.2.
- El archivo `results/decision.json` no lo nombra la Spec; es la salida de la orden para RF-18 y RF-13 (P4).
