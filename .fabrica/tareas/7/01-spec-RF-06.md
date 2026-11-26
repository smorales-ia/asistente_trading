# Spec · tarea 7 · RF-06 · Gestión de posición como variante declarada

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave, bloque 3 · motor)

## 1. Objetivo
El motor del backtest (y después el radar, que importa el mismo `radar-core`) gana el módulo que maneja una
posición ya abierta: mueve el stop según la variante de gestión declarada (`sin_be`, `be_1r`, `be_1_5r`, trailing de
2 ATR tras 1R) y la cierra por tiempo (día 15 y día 25) o contra la EMA50 (E1 y E2). Sin esto, el bloque `gestion` de
la matriz (RN-26) no puede comparar variantes y el guardián v1 (RN-32) no tendría una sola implementación.

## 2. Contexto (fuentes)
- **Spec §3.3 RF-06**: variantes `{sin_be, be_1r, be_1_5r, trailing_2atr}`; BE = entrada + costos ida y vuelta + swap
  acumulado (RN-09); salidas por tiempo día 15 y 25 (RN-10); salida contra EMA50 en E1 y E2 (RN-11). Listo cuando: un
  test por variante con una operación cuyo resultado difiere entre variantes; el día 15 cuenta días calendario desde
  el llenado.
- **Spec §5.1 RN-09** (variante declarada `{sin_be, be_1r, be_1_5r, trailing_2atr_tras_1r}`; BE nunca el precio
  exacto) · **RN-10** (día 15 calendario sin tocar +1R → cerrar al cierre; día 25 → cerrar siempre) · **RN-11**
  (cierre diario contra la EMA50 → cerrar; E1 y E2, no E3) · **RN-08** (objetivo 2R; E3 media de Bollinger).
- **Spec §5.6 RN-32**: las reglas duras se ejecutan al cierre diario; BE solo según la variante aprobada.
- **Spec §5.2 RN-23** y **§1.5 regla 8**: el stop solo se mueve a favor, nunca en contra.
- **Spec §5.8** fila «Mirar el futuro» y fila «Gestión sin probar» (RN-09 como variante elegida y fijada).
- **Spec §3.3 RF-05**: `fills.ts` resuelve el llenado y el toque de stop y objetivo dentro de una vela (orden
  O→H→L→C declarado, gap al open); RF-06 lo reutiliza, no lo redefine.
- **Spec §2.5** y **RT-01** (skill `stack-app` §Paquetes): `radar-core` TS puro, cero dependencias, imports relativos
  con `.ts`, sin `node:*`, sin `Date.now()` ni azar (RNF-02). **ADR-002** (backtest en TypeScript).
- Issue #7 §Respuestas, último punto: si la Spec no alcanza, el supuesto más conservador que no cambie ninguna regla
  de trading, y queda en los pendientes del PR (base de S1–S7 y de P1–P5).
- Mapa: RF-06 sin ⚠. Choque de nombre que el mapa no marca: RF-06 dice `trailing_2atr` y RN-09
  `trailing_2atr_tras_1r` (ver P1).
- Código actual (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `radar-core` lo crea RF-01 y
  `motor/` lo abre RF-05, ambos en esta tanda. Nada de RF-06 está hecho.

## 3. Alcance
**SÍ**
- `packages/radar-core/src/motor/gestion.ts` exporta `VARIANTES_GESTION` con los cuatro identificadores de RN-09, en
  este orden: `sin_be`, `be_1r`, `be_1_5r`, `trailing_2atr_tras_1r` (S1).
- Exporta `precioBreakEven(direccion, entrada, costoIdaVueltaPrecio, swapAcumuladoPrecio)`: largo
  `entrada + costoIdaVueltaPrecio + swapAcumuladoPrecio`; corto `entrada − costoIdaVueltaPrecio − swapAcumuladoPrecio`
  (RN-09). El swap va como costo en unidades de precio (positivo = se paga).
- Exporta `gestionarPosicion(e)`, función pura, con esta entrada: `variante`, `estrategia` (`E1` | `E2` | `E3`),
  `direccion` (`largo` | `corto`), `entrada`, `stopInicial`, `objetivo`, `velas` (`{ tiempoCierreUtc, open, high, low,
  close, cierreDiario }[]`, `velas[0]` = vela del llenado), `ema50` (`(number | null)[]`), `atr14` (`number[]`),
  `swapAcumuladoPrecio` (`number[]`, acumulado al cierre de cada vela) y `costoIdaVueltaPrecio`; arreglos alineados
  con `velas`.
- Su salida: `{ indiceSalida, tiempoSalidaUtc, precioSalida, motivo, rBruto, stops }`, con `motivo` ∈ `stop`,
  `objetivo`, `tiempo_15`, `tiempo_25`, `ema50`, `abierta` (sin salida dentro de `velas`: `indiceSalida`,
  `tiempoSalidaUtc`, `precioSalida` y `rBruto` en `null`). `R = |entrada − stopInicial|`;
  `rBruto = s × (precioSalida − entrada) / R`, con s = +1 en largo y −1 en corto. `stops[i]` = stop vigente tras el
  cierre de `velas[i]`, el que rige en `velas[i+1]`; `tiempoSalidaUtc` = el `tiempoCierreUtc` de la vela de salida.
- Toque de stop u objetivo dentro de una vela: desde `velas[1]`, con la resolución de `fills.ts` (RF-05); el
  precio de salida es el nivel tocado (o el open si hay gap, regla de RF-05).
- «Tocar +kR»: largo `high ≥ entrada + k·R`; corto `low ≤ entrada − k·R`, contando desde `velas[0]` (S2).
- Al cierre de cada vela con `cierreDiario = true` (RN-32; S3), en este orden:
  1. salida por tiempo: días calendario = diferencia entre la fecha UTC (AAAA-MM-DD) de `tiempoCierreUtc` de la vela
     y la de `velas[0]`; ≥ 25 → `tiempo_25`; ≥ 15 y nunca tocó +1R → `tiempo_15` (RN-10; S4);
  2. salida de tendencia en E1 y E2: largo `close < ema50[i]`, corto `close > ema50[i]` → `ema50` (RN-11; S5);
     nunca en E3;
  3. si no salió: `be_1r` (al tocar +1R) y `be_1_5r` (al tocar +1,5R) llevan el stop a `precioBreakEven` con el
     `swapAcumuladoPrecio[i]` de esa vela, una sola vez (S6); `trailing_2atr_tras_1r`, desde que tocó +1R, propone
     `close − 2·atr14[i]` (largo) o `close + 2·atr14[i]` (corto) (P2); `sin_be` no mueve nada.
  Las salidas al cierre salen al `close` de esa vela.
- El stop nunca se mueve en contra: en largo `stops[i] ≥ stops[i−1]`, en corto `stops[i] ≤ stops[i−1]` (RN-23).
- Sin mirar el futuro: la salida y `stops[0..k]` dependen solo de `velas[0..k]` (§5.8).
- `gestion.ts` sin imports `node:*`, `npm:*`, `jsr:*`, sin `Date.now()`, `Math.random()` ni `process.env` (RT-01, RNF-02).

**NO**
- Resolver dentro de la vela el llenado, el gap o el stop y objetivo en la misma vela: lo hace `fills.ts`
  (→ #7 RF-05 · Spec §3.3; el issue #7 lo pide en «Requisitos»). Si `fills.ts` aún no existe al construir este
  bloque, se construye primero RF-05: RF-06 no escribe su propia copia.
- Costos, financiación y R neto de la operación (`costos.ts`, `financiacion.ts`, el lazo de simulación y
  `portafolio.ts`): RF-06 recibe `costoIdaVueltaPrecio` y `swapAcumuladoPrecio` ya calculados (→ #7 RF-05 · Spec §3.3).
- Riesgo abierto con BE = 0 y límite de 3 posiciones (RN-04) (→ #7 RF-05 · Spec §3.3, `portafolio.ts`).
- La salida de E3 por 15 velas sin objetivo y el objetivo en la media de Bollinger: son reglas de la estrategia
  (→ #7 RF-09 · Spec §5.2 RN-22). RF-06 recibe `objetivo` como número fijo.
- Elegir la mejor variante en el agregado in-sample y fijarla (bloque `gestion` de la matriz) (→ #7 RF-10 · Spec §5.4 RN-26).
- Declarar la variante en `packages/backtest/config/params.yaml` (pre-registro, riesgo alto) (→ #7 RF-02 · Spec §3.3).
- Veto macro y fin de semana, incluida la reducción de 50 % del viernes (→ #7 RF-07 · Spec §3.3, RN-12, RN-13).
- Reglas G2–G7 del guardián Fase 3 (RN-33) y el guardián en vivo (Tanda 2): fuera de la Tanda 1 (Spec §3.1).
- Exportar desde un índice del paquete, refactorizar otros módulos de `motor/` o agregar dependencias.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/gestion.ts` | crear | `VARIANTES_GESTION`, `precioBreakEven`, `gestionarPosicion` (§3 SÍ) |
| `packages/radar-core/src/motor/gestion.test.ts` | crear | tests de C1..C14, con velas sintéticas escritas en el test |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Escenario base **A** (C2–C6, C14): largo, E1, `entrada` 100, `stopInicial` 95 (R = 5), `objetivo`
110, `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` [0; 0,05; 0,10; 0,15; 0,20; 0,25], `atr14` 1 y `ema50` 90 en
todas las velas, todas con `cierreDiario = true`, `tiempoCierreUtc` a las 21:00Z de cada fecha. Velas (O/H/L/C):
0 · 2024-03-04 · 99/100,5/98,5/100 · 1 · 2024-03-05 · 100/106/100,5/105,5 · 2 · 2024-03-06 · 105/105,5/100/101 ·
3 · 2024-03-07 · 101/108/100,5/107 · 4 · 2024-03-08 · 107/107,5/99/99,5 · 5 · 2024-03-11 · 99,5/100/94/94,5.
En C9–C13, salvo que el criterio diga otro valor: `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` 0 y `atr14` 1 en
todas las velas, `tiempoCierreUtc` a las 21:00Z. Tolerancia numérica 1e-6 en precios y R.

- **C1** · Dado el módulo `gestion.ts` · Cuando se lee `VARIANTES_GESTION` · Entonces es exactamente
  `['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r']`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C1 · las cuatro variantes de RN-09»
- **C2** · Dado el escenario A con `variante = 'sin_be'` · Cuando se llama `gestionarPosicion` · Entonces devuelve
  `indiceSalida` 5, `tiempoSalidaUtc` `2024-03-11T21:00:00Z`, `precioSalida` 95, `motivo` `stop`, `rBruto` −1, y ese
  `rBruto` es distinto del de C3, C4 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C2 · sin_be deja correr hasta el stop inicial»
- **C3** · Dado el escenario A con `variante = 'be_1r'` · Cuando se llama `gestionarPosicion` · Entonces `stops[1]`
  es 100,25 (100 + 0,2 + 0,05) y devuelve `indiceSalida` 2, `precioSalida` 100,25, `motivo` `stop`, `rBruto` 0,05,
  distinto del de C2, C4 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C3 · be_1r mueve a BE al tocar 1R»
- **C4** · Dado el escenario A con `variante = 'be_1_5r'` · Cuando se llama `gestionarPosicion` · Entonces `stops[1]`
  y `stops[2]` son 95, `stops[3]` es 100,35 (100 + 0,2 + 0,15) y devuelve `indiceSalida` 4, `precioSalida` 100,35,
  `motivo` `stop`, `rBruto` 0,07, distinto del de C2, C3 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C4 · be_1_5r mueve a BE al tocar 1,5R»
- **C5** · Dado el escenario A con `variante = 'trailing_2atr_tras_1r'` · Cuando se llama `gestionarPosicion` ·
  Entonces `stops[0]` es 95, `stops[1]` es 103,5 (105,5 − 2 × 1) y devuelve `indiceSalida` 2, `precioSalida` 103,5,
  `motivo` `stop`, `rBruto` 0,7, distinto del de C2, C3 y C4
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C5 · trailing de 2 ATR tras 1R»
- **C6** · Dado el escenario A recortado a las velas 0 a 3 (y los arreglos a sus 4 primeros valores), con
  `variante = 'trailing_2atr_tras_1r'` y las velas 2 y 3 cambiadas a 105,5/106/104/104,5 y 104,5/107/104/106,8 ·
  Cuando se llama `gestionarPosicion` · Entonces `stops` es [95; 103,5; 103,5; 104,8] (en la vela 2 la propuesta
  102,5 no baja el stop; en la vela 3 sube a 104,8) y `motivo` es `abierta`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C6 · el trailing nunca baja el stop»
- **C7** · Dado ningún estado previo · Cuando se llama `precioBreakEven('corto', 100, 0.2, 0.15)` y
  `precioBreakEven('largo', 100, 0.2, 0.15)` · Entonces devuelven 99,65 y 100,35, y ninguno es igual a 100
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C7 · BE incluye costos y swap, nunca el precio exacto»
- **C8** · Dado un corto E1 con `variante = 'be_1r'`, `entrada` 100, `stopInicial` 105, `objetivo` 90,
  `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` [0; 0,05; 0,10], `ema50` 110, `atr14` 1, y las velas
  2024-03-04 101/101,5/99,5/100 · 2024-03-05 100/100,5/94,5/95,5 · 2024-03-06 95,5/100/95/99,8 (todas
  `cierreDiario`) · Cuando se llama `gestionarPosicion` · Entonces `stops[1]` es 99,75 y devuelve `indiceSalida` 2,
  `precioSalida` 99,75, `motivo` `stop`, `rBruto` 0,05
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C8 · be_1r en corto»
- **C9** · Dado un largo E1 `sin_be` con `entrada` 100, `stopInicial` 95, `objetivo` 110, `ema50` 90 y una vela por
  día hábil (lunes a viernes) del 2024-04-01 al 2024-04-30, todas 100/102/98/100,5 y `cierreDiario` · Cuando se llama
  `gestionarPosicion` · Entonces devuelve `indiceSalida` 11, `tiempoSalidaUtc` `2024-04-16T21:00:00Z` (15 días
  calendario, 11 velas), `precioSalida` 100,5 y `motivo` `tiempo_15`; la vela del 2024-04-15 (14 días) no cierra
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C9 · día 15 cuenta días calendario desde el llenado»
- **C10** · Dado el caso de C9 con la vela del 2024-04-03 cambiada a 100/105,5/98/101 (toca +1R) · Cuando se llama
  `gestionarPosicion` · Entonces no cierra el 2024-04-16 y devuelve `tiempoSalidaUtc` `2024-04-26T21:00:00Z`
  (25 días), `precioSalida` 100,5 y `motivo` `tiempo_25`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C10 · tocar 1R evita el día 15; el día 25 cierra siempre»
- **C11** · Dado el caso de C9 con el llenado el viernes 2024-04-05 (velas desde esa fecha al 2024-04-30) · Cuando se
  llama `gestionarPosicion` · Entonces la vela del viernes 2024-04-19 (14 días) no cierra y devuelve `tiempoSalidaUtc`
  `2024-04-22T21:00:00Z` (17 días, primera vela con ≥ 15) y `motivo` `tiempo_15`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C11 · día 15 en fin de semana cierra la vela siguiente»
- **C12** · Dado un largo `sin_be` con `entrada` 100, `stopInicial` 95, `objetivo` 110 y las velas 2024-03-04
  99/100,5/98,5/100 (`ema50` 90) · 2024-03-05 100/101/99/99,4 (`ema50` 99,5) · 2024-03-06 99,4/100/99/99,8
  (`ema50` 99,5), todas `cierreDiario` · Cuando se llama `gestionarPosicion` con `estrategia` `E1`, luego `E2` y luego
  `E3` · Entonces E1 y E2 devuelven `indiceSalida` 1, `precioSalida` 99,4, `motivo` `ema50`, y E3 devuelve `motivo`
  `abierta`; y con el espejo en corto E2 (`entrada` 100, `stopInicial` 105, `objetivo` 90, velas 2024-03-04
  101/101,5/99,5/100 con `ema50` 110 y 2024-03-05 100/101/99/100,6 con `ema50` 100,5) devuelve `indiceSalida` 1,
  `precioSalida` 100,6 y `motivo` `ema50`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C12 · salida contra EMA50 en E1 y E2, no en E3»
- **C13** · Dado un largo E1 `be_1r` con `entrada` 100, `stopInicial` 95, `objetivo` 110 y velas de 4 h del
  2024-03-04: 13:00Z (`cierreDiario` false, `ema50` null) 99/100,5/98,5/100 · 17:00Z (false, `ema50` 105,6)
  100/106/100/105,5 · 21:00Z (true, `ema50` 90) 105,5/105,8/104/105 · Cuando se llama `gestionarPosicion` · Entonces
  la vela de las 17:00Z no cierra por EMA50 aunque su `close` quede bajo `ema50`, `stops` es [95; 95; 100,2] (el BE
  se aplica recién en el cierre diario) y `motivo` es `abierta`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C13 · en 4 h las reglas corren solo al cierre diario»
- **C14** · Dado el escenario A con `variante = 'be_1r'` (sale en el índice 2) · Cuando las velas 3, 4 y 5 se
  reemplazan por 50/50/50/50 y se vuelve a llamar `gestionarPosicion` · Entonces `indiceSalida`, `precioSalida`,
  `motivo`, `rBruto` y `stops[0..2]` son idénticos a los de C3
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C14 · sin mirar el futuro»
- **C15** · Dado `gestion.ts` construido · Cuando se corre
  `grep -nE "from ['\"](node|npm|jsr):|Date\.now|Math\.random|process\.env" packages/radar-core/src/motor/gestion.ts`
  · Entonces no imprime nada (código de salida 1), y `pnpm deno:check` termina con código 0
  · **Verifica:** el grep y el comando citados (RT-01 no se prueba con vitest; no se pudieron correr al redactar porque
  el archivo aún no existe)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. Función pura sin escrituras a la base (Supabase) ni al orquestador (n8n); no usa red.
- **Riesgo de producto:** lo que se programe aquí es lo que el radar operará (RNF-01, §1.5 regla 2): un supuesto mal
  tomado en S1–S7 cambia el resultado del bloque `gestion` y la variante que quede fija. Por eso cada uno va a los
  pendientes del PR para que Sergio lo confirme antes de la corrida.
- **Nivel esperado:** **medio** para esta RF: `packages/radar-core/src/motor/**` está en `riesgo.reglas_proyecto`
  (medio, excepto tests). La tanda completa sale **alta** por otros archivos (`packages/backtest/config/**`,
  `supabase/migrations/**`, `.github/**`, `package.json`). Subiría a alto si esta RF tocara `params.yaml` o
  `packages/backtest/config/**` (lo excluye §3 NO).
- **S1** · El identificador de la variante de trailing es `trailing_2atr_tras_1r` (RN-09 es la regla de trading y es
  la única que dice «tras 1R»; RF-06 lo abrevia). Fuente: Spec §5.1 RN-09; ver P1.
- **S2** · El máximo (mínimo) de la vela del llenado cuenta para «tocar +1R»: con el orden O→H→L→C de RF-05, el
  extremo a favor ocurre después del llenado. Fuente: Spec §3.3 RF-05; issue #7 §Respuestas (supuesto conservador).
- **S3** · BE, trailing, salidas por tiempo y EMA50 se evalúan solo en velas con cierre diario; en diario son todas.
  Fuente: RN-11 («cierre diario») y RN-32 («se ejecutan al cierre diario»); ver P3.
- **S4** · Si el día 15 o 25 cae sin vela, cierra la primera vela diaria con ≥ 15 (≥ 25) días calendario. Fuente: RN-10;
  ver P5.
- **S5** · Un `close` igual a la EMA50 no cierra («contra» = estrictamente del otro lado). Fuente: RN-11.
- **S6** · El BE se calcula una vez, con el swap acumulado al cierre de la vela que lo activa, y no se recalcula
  después. Fuente: RN-09; ver P4.
- **S7** · Si en el mismo cierre aplica más de una salida, el `motivo` sigue el orden `tiempo_25`, `tiempo_15`,
  `ema50` (el precio es el mismo `close`); un toque de stop u objetivo dentro de la vela ocurre antes del cierre y
  manda. Solo fija la etiqueta para que el test sea determinista; no cambia ningún precio.

## 7. Preguntas abiertas
- P1 · ¿El nombre de la variante es `trailing_2atr` (RF-06) o `trailing_2atr_tras_1r` (RN-09)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.1 RN-09 (regla de trading) frente a §3.3 RF-06; se usa el de RN-09 (S1) y se avisa en el PR.
- P2 · ¿El trailing de 2 ATR se mide desde el cierre de cada día (`close − 2·ATR14`) o desde el máximo desde el
  llenado? · **Bloquea:** no · **Se resuelve con:** la Spec no lo dice (RN-09); se toma el cierre diario, coherente con
  RN-32 (las reglas corren al cierre), y queda en los pendientes del PR (issue #7 §Respuestas, último punto).
- P3 · En 4 h, ¿las reglas de gestión y salida corren en cada vela de 4 h o solo al cierre diario, y con qué EMA50 y
  ATR? · **Bloquea:** no · **Se resuelve con:** RN-11 y RN-32 dicen «cierre diario»; se toma eso (S3) y el motor
  (RF-05) pasa `ema50` y `atr14` de la serie que corresponda.
- P4 · ¿El BE se actualiza con el swap que se sigue acumulando después de activarse? · **Bloquea:** no · **Se
  resuelve con:** RN-09 no lo dice; se fija al activarse (S6).
- P5 · ¿Qué pasa si el día 15 o 25 cae en fin de semana o feriado? · **Bloquea:** no · **Se resuelve con:** RN-10
  «cerrar al cierre»; se cierra en la primera vela diaria con ≥ 15 (≥ 25) días (S4).

## 8. Fuera de la Spec
- Nada: el issue #7 pide RF-06 tal como está en la Spec §3.3; los huecos de detalle quedan como S1–S7 y P1–P5.
