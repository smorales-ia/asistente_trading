# Spec · tarea 7 · RF-06 · Gestión de posición como variante declarada

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave, bloque 3 · motor, con RF-05 y RF-07)

## 1. Objetivo
El motor del backtest (y después el radar, que importa el mismo `radar-core`) gana el módulo que maneja una posición
ya abierta: mueve el stop según la variante de gestión declarada (`sin_be`, `be_1r`, `be_1_5r`, trailing de 2 ATR tras
1R), la cierra por tiempo (día 15 y día 25) o contra la EMA50 (E1 y E2), y la simulación de RF-05 lo usa. Sin esto el
bloque `gestion` de la matriz (RN-26, RF-10) no puede comparar variantes y el guardián v1 (RN-32) no tendría una sola
implementación (Spec §1.5 regla 2).

## 2. Contexto (fuentes)
- **Spec §3.3 RF-06**: variantes `{sin_be, be_1r, be_1_5r, trailing_2atr}`; BE = entrada + costos ida y vuelta + swap
  acumulado (RN-09); salidas por tiempo día 15 y 25 (RN-10); salida contra EMA50 en E1 y E2 (RN-11). Listo cuando: un
  test por variante con una operación cuyo resultado difiere entre variantes; el día 15 cuenta días calendario desde
  el llenado.
- **Spec §5.1 RN-09** (variante declarada `{sin_be, be_1r, be_1_5r, trailing_2atr_tras_1r}`; BE nunca el precio
  exacto) · **RN-10** (día 15 calendario sin tocar +1R → cerrar al cierre; día 25 → cerrar siempre) · **RN-11**
  (cierre diario contra la EMA50 → cerrar; E1 y E2, no E3) · **RN-08** (objetivo).
- **Spec §5.6 RN-32**: reglas duras al cierre diario; BE solo según la variante aprobada; stop con gap → R real.
- **Spec §5.2 RN-23** y **§1.5 regla 8**: el stop solo se mueve a favor.
- **Spec §5.8** filas «Mirar el futuro» y «Gestión sin probar».
- **Spec §7.5**: `exit_reason` ∈ `{stop,tp,be,trail,t15,t25,ema50,veto}` (de ahí `be` y `trail`; ver P6).
- **Spec §2.5** y **RT-01** (skill `stack-app` §Paquetes): `radar-core` TS puro, cero dependencias, imports relativos
  con `.ts`, sin `node:*`, sin `Date.now()` ni azar (RNF-02); `deno check` sobre `src/mod.ts`. **ADR-002**.
- Specs hermanas del bloque 3 (leídas en esta rama): `01-spec-RF-05.md` (§3 NO deja a RF-06 las variantes, la salida
  EMA50 y el test «el día 15 cuenta días calendario»; S5 y S12 fijan la distancia de 1R; S16: RN-10 se implementa una
  sola vez en el bloque; C24 fija los motivos `tiempo_dia_15` y `tiempo_dia_25`) y `01-spec-RF-07.md` (patrón de
  enganche en `simular.ts`, `tipos.ts` y `mod.ts`). `01-spec-RF-09.md` §3 NO deja a RF-06 la salida EMA50, el BE y el
  trailing, y su C14 llama `gestionarPosicion` sin `distanciaR` ni `cierreDiario`. `01-spec-RF-10.md` corre la matriz
  «con el motor (RF-05, RF-06, RF-07)» y elige la variante por `variante_gestion`.
- Issue #7 §Respuestas, último punto: si la Spec no alcanza, el supuesto más conservador que no cambie ninguna regla
  de trading, y queda en los pendientes del PR (base de S1–S10 y P1–P7). Plan de la llave
  (`docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` línea 12): «si algo choca, manda la Spec».
- Mapa: RF-06 sin ⚠. Choque de nombre que el mapa no marca: RF-06 dice `trailing_2atr` y RN-09
  `trailing_2atr_tras_1r` (P1).
- Código actual (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `radar-core`, `mod.ts`,
  `tipos.ts` y `simular.ts` los crean RF-01 y RF-05 en esta tanda. Nada de RF-06 está hecho.

## 3. Alcance
**SÍ**
- `packages/radar-core/src/motor/gestion.ts` exporta `VARIANTES_GESTION` con los cuatro identificadores de RN-09, en
  este orden: `sin_be`, `be_1r`, `be_1_5r`, `trailing_2atr_tras_1r` (S1), y `src/mod.ts` reexporta
  `VARIANTES_GESTION`, `precioBreakEven` y `gestionarPosicion`.
- `precioBreakEven(direccion, entrada, costoIdaVueltaPrecio, swapAcumuladoPrecio)`: largo
  `entrada + costoIdaVueltaPrecio + swapAcumuladoPrecio`; corto `entrada − costoIdaVueltaPrecio − swapAcumuladoPrecio`
  (RN-09). El swap va como costo en unidades de precio (positivo = se paga).
- `gestionarPosicion(e)`, función pura. Entrada: `variante`, `estrategia` (`E1` | `E2` | `E3`), `direccion`
  (`largo` | `corto`), `entrada` (precio de llenado), `stopInicial`, `objetivo`, `distanciaR` (opcional; si falta,
  `|entrada − stopInicial|`), `velas` (`{ ts, open, high, low, close, cierreDiario? }[]`, `ts` = cierre de la vela en
  UTC como en `tipos.ts` de RF-05, `cierreDiario` por defecto `true`, `velas[0]` = vela del llenado), `ema50`
  (`(number | null)[]`), `atr14` (`number[]`), `swapAcumuladoPrecio` (`number[]`) y `costoIdaVueltaPrecio`; arreglos
  alineados con `velas`.
- Salida: `{ indiceSalida, tsSalida, precioSalida, motivo, rBruto, stops }`, con `motivo` ∈ `stop`, `objetivo`, `be`,
  `trail`, `tiempo_dia_15`, `tiempo_dia_25`, `ema50`, `abierta`. `be` = tocó el stop ya llevado a BE; `trail` = tocó el
  stop ya movido por el trailing; `stop` = tocó el stop inicial (§7.5; S7). Sin salida dentro de `velas`: `abierta` e
  `indiceSalida`, `tsSalida`, `precioSalida` y `rBruto` en `null`. `rBruto = s × (precioSalida − entrada) / distanciaR`,
  con s = +1 en largo y −1 en corto. `stops[i]` = stop vigente tras el cierre de `velas[i]` (el que rige en `velas[i+1]`).
- Toque de stop u objetivo dentro de una vela: desde `velas[1]`, con la resolución de `fills.ts` (RF-05: O→H→L→C, gap
  al open); el precio de salida es el nivel tocado o el open si hay gap.
- «Tocar +kR»: largo `high ≥ entrada + k·distanciaR`; corto `low ≤ entrada − k·distanciaR`, desde `velas[0]` (S2;
  igual que RF-05 S12).
- Al cierre de cada vela con `cierreDiario = true` (RN-32; S3), en este orden:
  1. salida por tiempo: días calendario = diferencia entre la fecha UTC (AAAA-MM-DD) del `ts` de la vela y la de
     `velas[0]`; ≥ 25 → `tiempo_dia_25`; ≥ 15 y nunca tocó +1R → `tiempo_dia_15` (RN-10; S4);
  2. salida de tendencia en E1 y E2, si `ema50[i]` no es `null`: largo `close < ema50[i]`, corto `close > ema50[i]` →
     `ema50` (RN-11; S5); nunca en E3;
  3. si no salió: `be_1r` (al tocar +1R) y `be_1_5r` (al tocar +1,5R) llevan el stop a `precioBreakEven` con el
     `swapAcumuladoPrecio[i]` de esa vela, una sola vez (S6); `trailing_2atr_tras_1r`, desde que tocó +1R, propone
     `close − 2·atr14[i]` (largo) o `close + 2·atr14[i]` (corto) (P2); `sin_be` no mueve nada.
  Las salidas al cierre salen al `close` de esa vela.
- El stop nunca se mueve en contra: en largo `stops[i] ≥ stops[i−1]`, en corto `stops[i] ≤ stops[i−1]` (RN-23).
- Sin mirar el futuro: la salida y `stops[0..k]` dependen solo de `velas[0..k]` (§5.8).
- Enganche en `simular.ts` (RF-05): la configuración de la simulación trae `varianteGestion` (por defecto `sin_be`) y,
  por instrumento, las series opcionales `ema50` y `atr14` alineadas con sus velas; cada posición abierta se gestiona
  con las reglas de `gestion.ts` y su operación lleva el `motivo` de arriba. `simular.ts` le pasa: `entrada` = precio de
  llenado, `distanciaR` = |nivel − stop| (RF-05 S5), `costoIdaVueltaPrecio` = 2 × costo por lado en unidades de precio
  (puntos: el valor; %: % × precio de llenado) (S8) y `swapAcumuladoPrecio[i]` = financiación de RF-05 que pagaría la
  posición si saliera en la vela i, en USD, ÷ (pasos × valor_por_paso) (S9). Sin serie `ema50` no hay salida EMA50 y
  los casos de RF-05 (gestión `sin_be`, sin EMA50) no cambian (S10). `trailing_2atr_tras_1r` sin serie `atr14` lanza un
  `Error` cuyo mensaje contiene `atr14`.
- La salida por tiempo de RN-10 tiene una sola implementación en el bloque 3 (RF-05 S16): `simular.ts` y
  `gestionarPosicion` dan la misma salida para las mismas velas.
- `tipos.ts` (RF-05) suma los motivos de salida `be`, `trail` y `ema50` y la opción `varianteGestion`.
- `gestion.ts` sin imports `node:*`, `npm:*`, `jsr:*`, sin `Date.now()`, `Math.random()` ni `process.env` (RT-01, RNF-02).

**NO**
- Resolver dentro de la vela el llenado, el gap o el stop y objetivo en la misma vela: lo hace `fills.ts`
  (→ #7 RF-05 · Spec §3.3, su §3 SÍ). Si `fills.ts` aún no existe al construir, se construye primero RF-05: RF-06 no
  escribe su propia copia.
- Costos, financiación, tamaño, escalera, R neto y límites de portafolio (incluido «BE aporta 0» al riesgo abierto, RN-04)
  (→ #7 RF-05 · Spec §3.3, su §3 SÍ y C18). RF-06 solo convierte costos y financiación a precio para el BE.
- La salida de E3 por 15 velas sin objetivo (→ #7 RF-05 · Spec §5.2 RN-22, su §3 SÍ) y el objetivo de E3 en la media de
  Bollinger (→ #7 RF-09 · Spec §5.1 RN-08, su C12). RF-06 recibe `objetivo` como número fijo.
- Calcular las series `ema50` y `atr14` (indicadores → #7 RF-01; alineación diaria en 4h → #7 RF-09 `alinearDiario`) y
  pasarlas a la simulación por corrida (ver P7).
- Elegir la mejor variante en el agregado in-sample y fijarla (→ #7 RF-10 · Spec §5.4 RN-26, su C4).
- Declarar las variantes en `packages/backtest/config/params.yaml` (pre-registro, riesgo alto) (→ #7 RF-02 · Spec §3.3,
  su S2 `gestion.variantes`).
- Veto macro y viernes sin entradas (→ #7 RF-07 · Spec §3.3, RN-12, RN-13, su §3 SÍ).
- Reducir 50 % el viernes una posición no en BE (RN-12): Fase 3 en backtest (bloque `guardian`, Spec §5.4 RN-26); RF-07
  también la excluye. Reglas G2–G7 (RN-33) y el guardián en vivo (Tanda 2, Spec §3.1).
- Traducir los motivos a los valores de §7.5 (`tp`, `t15`, `t25`) o cambiar los de RF-05 (P6).
- Refactorizar otros módulos de `motor/` más allá del enganche de `simular.ts` y `tipos.ts`, o agregar dependencias.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/gestion.ts` | crear | `VARIANTES_GESTION`, `precioBreakEven`, `gestionarPosicion` |
| `packages/radar-core/src/motor/gestion.test.ts` | crear | C1–C15 |
| `packages/radar-core/src/motor/gestion-simular.test.ts` | crear | C16–C19 (simulación con la gestión) |
| `packages/radar-core/src/motor/simular.ts` | modificar (lo crea RF-05) | opción `varianteGestion`, series `ema50` y `atr14`, gestión de cada posición abierta |
| `packages/radar-core/src/motor/tipos.ts` | modificar (lo crea RF-05) | motivos `be`, `trail`, `ema50`; opción `varianteGestion`; series por instrumento |
| `packages/radar-core/src/mod.ts` | modificar (lo crea RF-01) | reexportar `VARIANTES_GESTION`, `precioBreakEven`, `gestionarPosicion` |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Escenario base **A** (C2–C6, C14): largo, E1, `entrada` 100, `stopInicial` 95 (sin `distanciaR`:
R = 5), `objetivo` 110, `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` [0; 0,05; 0,10; 0,15; 0,20; 0,25], `atr14` 1
y `ema50` 90 en todas las velas, sin `cierreDiario` (vale `true`), `ts` a las 21:00Z de cada fecha. Velas (O/H/L/C):
0 · 2024-03-04 · 99/100,5/98,5/100 · 1 · 2024-03-05 · 100/106/100,5/105,5 · 2 · 2024-03-06 · 105/105,5/100/101 ·
3 · 2024-03-07 · 101/108/100,5/107 · 4 · 2024-03-08 · 107/107,5/99/99,5 · 5 · 2024-03-11 · 99,5/100/94/94,5.
En C9–C13 y C15, salvo que el criterio diga otro valor: `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` 0, `atr14` 1
y `ema50` 90 en todas las velas, `ts` a las 21:00Z. Instrumento **P** (C16–C19): de prueba, sin clúster ni dirección
USD, `permite_corto` true, clase `forex`, `valor_por_paso` 1, `margen_pct` 5 %, costo por lado 0,1 en puntos de precio,
tasas 0; capital 5.000 USD, escalón 1 %. Tolerancia numérica 1e-6 en precios y R.

*Variantes y BE (`gestion.test.ts`)*
- **C1** · Dado `packages/radar-core/src/mod.ts` · Cuando el test importa de él `VARIANTES_GESTION`, `precioBreakEven` y
  `gestionarPosicion` · Entonces las dos funciones existen y `VARIANTES_GESTION` es exactamente
  `['sin_be', 'be_1r', 'be_1_5r', 'trailing_2atr_tras_1r']`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C1 · las cuatro variantes de RN-09 desde mod.ts»
- **C2** · Dado el escenario A con `variante = 'sin_be'` · Cuando se llama `gestionarPosicion` · Entonces devuelve
  `indiceSalida` 5, `tsSalida` `2024-03-11T21:00:00Z`, `precioSalida` 95, `motivo` `stop`, `rBruto` −1, y ese `rBruto`
  es distinto del de C3, C4 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C2 · sin_be deja correr hasta el stop inicial»
- **C3** · Dado el escenario A con `variante = 'be_1r'` · Cuando se llama `gestionarPosicion` · Entonces `stops[1]` es
  100,25 (100 + 0,2 + 0,05) y devuelve `indiceSalida` 2, `precioSalida` 100,25, `motivo` `be`, `rBruto` 0,05, distinto
  del de C2, C4 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C3 · be_1r mueve a BE al tocar 1R»
- **C4** · Dado el escenario A con `variante = 'be_1_5r'` · Cuando se llama `gestionarPosicion` · Entonces `stops[1]` y
  `stops[2]` son 95, `stops[3]` es 100,35 (100 + 0,2 + 0,15) y devuelve `indiceSalida` 4, `precioSalida` 100,35,
  `motivo` `be`, `rBruto` 0,07, distinto del de C2, C3 y C5
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C4 · be_1_5r mueve a BE al tocar 1,5R»
- **C5** · Dado el escenario A con `variante = 'trailing_2atr_tras_1r'` · Cuando se llama `gestionarPosicion` · Entonces
  `stops[0]` es 95, `stops[1]` es 103,5 (105,5 − 2 × 1) y devuelve `indiceSalida` 2, `precioSalida` 103,5, `motivo`
  `trail`, `rBruto` 0,7, distinto del de C2, C3 y C4
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C5 · trailing de 2 ATR tras 1R»
- **C6** · Dado el escenario A recortado a las velas 0 a 3 (y los arreglos a sus 4 primeros valores), con
  `variante = 'trailing_2atr_tras_1r'` y las velas 2 y 3 cambiadas a 105,5/106/104/104,5 y 104,5/107/104/106,8 · Cuando
  se llama `gestionarPosicion` · Entonces `stops` es [95; 103,5; 103,5; 104,8] (en la vela 2 la propuesta 102,5 no baja
  el stop; en la vela 3 sube a 104,8) y `motivo` es `abierta`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C6 · el trailing nunca baja el stop»
- **C7** · Dado ningún estado previo · Cuando se llama `precioBreakEven('corto', 100, 0.2, 0.15)` y
  `precioBreakEven('largo', 100, 0.2, 0.15)` · Entonces devuelven 99,65 y 100,35, y ninguno es igual a 100
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C7 · BE incluye costos y swap, nunca el precio exacto»
- **C8** · Dado un corto E1 con `variante = 'be_1r'`, `entrada` 100, `stopInicial` 105, `objetivo` 90,
  `costoIdaVueltaPrecio` 0,2, `swapAcumuladoPrecio` [0; 0,05; 0,10], `ema50` 110, `atr14` 1, y las velas 2024-03-04
  101/101,5/99,5/100 · 2024-03-05 100/100,5/94,5/95,5 · 2024-03-06 95,5/100/95/99,8 · Cuando se llama
  `gestionarPosicion` · Entonces `stops[1]` es 99,75 y devuelve `indiceSalida` 2, `precioSalida` 99,75, `motivo` `be`,
  `rBruto` 0,05
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C8 · be_1r en corto»

*Salidas por tiempo y por EMA50 (`gestion.test.ts`)*
- **C9** · Dado un largo E1 `sin_be` con `entrada` 100, `stopInicial` 95, `objetivo` 110 y una vela por día hábil
  (lunes a viernes) del 2024-04-01 al 2024-04-30, todas 100/102/98/100,5 · Cuando se llama `gestionarPosicion` ·
  Entonces devuelve `indiceSalida` 11, `tsSalida` `2024-04-16T21:00:00Z` (15 días calendario, 11 velas), `precioSalida`
  100,5 y `motivo` `tiempo_dia_15`; la vela del 2024-04-15 (14 días) no cierra
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C9 · día 15 cuenta días calendario desde el llenado»
- **C10** · Dado el caso de C9 con la vela del 2024-04-03 cambiada a 100/105,5/98/101 (toca +1R) · Cuando se llama
  `gestionarPosicion` · Entonces no cierra el 2024-04-16 y devuelve `tsSalida` `2024-04-26T21:00:00Z` (25 días),
  `precioSalida` 100,5 y `motivo` `tiempo_dia_25`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C10 · tocar 1R evita el día 15; el día 25 cierra siempre»
- **C11** · Dado el caso de C9 con el llenado el viernes 2024-04-05 (velas desde esa fecha al 2024-04-30) · Cuando se
  llama `gestionarPosicion` · Entonces la vela del viernes 2024-04-19 (14 días) no cierra y devuelve `tsSalida`
  `2024-04-22T21:00:00Z` (17 días, primera vela con ≥ 15) y `motivo` `tiempo_dia_15`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C11 · día 15 en fin de semana cierra la vela siguiente»
- **C12** · Dado un largo `sin_be` con `entrada` 100, `stopInicial` 95, `objetivo` 110 y las velas 2024-03-04
  99/100,5/98,5/100 (`ema50` 90) · 2024-03-05 100/101/99/99,4 (`ema50` 99,5) · 2024-03-06 99,4/100/99/99,8 (`ema50`
  99,5) · Cuando se llama `gestionarPosicion` con `estrategia` `E1`, luego `E2` y luego `E3` · Entonces E1 y E2 devuelven
  `indiceSalida` 1, `precioSalida` 99,4, `motivo` `ema50`, y E3 devuelve `motivo` `abierta`; y con el espejo en corto E2
  (`entrada` 100, `stopInicial` 105, `objetivo` 90, velas 2024-03-04 101/101,5/99,5/100 con `ema50` 110 y 2024-03-05
  100/101/99/100,6 con `ema50` 100,5) devuelve `indiceSalida` 1, `precioSalida` 100,6 y `motivo` `ema50`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C12 · salida contra EMA50 en E1 y E2, no en E3»
- **C13** · Dado un largo E1 `be_1r` con `entrada` 100, `stopInicial` 95, `objetivo` 110 y velas de 4 h del 2024-03-04:
  13:00Z (`cierreDiario` false, `ema50` null) 99/100,5/98,5/100 · 17:00Z (false, `ema50` 105,6) 100/106/100/105,5 ·
  21:00Z (true, `ema50` 90) 105,5/105,8/104/105 · Cuando se llama `gestionarPosicion` · Entonces la vela de las 17:00Z
  no cierra por EMA50 aunque su `close` quede bajo `ema50`, `stops` es [95; 95; 100,2] (el BE se aplica recién en el
  cierre diario) y `motivo` es `abierta`
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C13 · en 4 h las reglas corren solo al cierre diario»
- **C14** · Dado el escenario A con `variante = 'be_1r'` (sale en el índice 2) · Cuando las velas 3, 4 y 5 se reemplazan
  por 50/50/50/50 y se vuelve a llamar `gestionarPosicion` · Entonces `indiceSalida`, `precioSalida`, `motivo`, `rBruto`
  y `stops[0..2]` son idénticos a los de C3
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C14 · sin mirar el futuro»
- **C15** · Dado un largo E1 `be_1r` llenado con gap: `entrada` 101, `stopInicial` 95, `distanciaR` 5 (nivel 100),
  `objetivo` 110 y las velas 2024-03-04 101/101,5/100,5/101 · 2024-03-05 101/106,2/101/106 · 2024-03-06 106/106/101/101,5
  · Cuando se llama `gestionarPosicion` · Entonces `stops[1]` es 101,2 (tocó 106 = 101 + 5; con R = 6 no habría tocado
  107) y devuelve `indiceSalida` 2, `precioSalida` 101,2, `motivo` `be` y `rBruto` 0,04 (0,2 ÷ 5)
  · **Verifica:** `packages/radar-core/src/motor/gestion.test.ts` › «C15 · 1R se mide con distanciaR desde el llenado»

*Enganche en la simulación (`gestion-simular.test.ts`)*
- **C16** · Dado el instrumento P, una señal larga E1 con vela de señal 2024-03-01 99/99,6/98,6/99, nivel 100, stop 95 y
  objetivo 110, las seis velas del escenario A después de ella y las series `ema50` 90 y `atr14` 1 en todas las velas ·
  Cuando se simula con `varianteGestion` `sin_be`, `be_1r`, `be_1_5r` y `trailing_2atr_tras_1r` · Entonces las cuatro
  se llenan el 2024-03-04 a 100 con 10 pasos y salen, en ese orden, el 2024-03-11 a 95 (`stop`, R neto −1,04), el
  2024-03-06 a 100,2 (`be`, R neto 0), el 2024-03-08 a 100,2 (`be`, R neto 0) y el 2024-03-06 a 103,5 (`trail`, R neto
  0,66); sin `varianteGestion` el resultado es el de `sin_be`; y con `trailing_2atr_tras_1r` sin serie `atr14` la
  simulación lanza un `Error` cuyo mensaje contiene `atr14`
  · **Verifica:** `packages/radar-core/src/motor/gestion-simular.test.ts` › «C16 · la simulación aplica la variante declarada»
- **C17** · Dado el caso de C16 con `be_1r` y el instrumento P cambiado a clase `cripto` y tasa larga 36,5 % (nocional
  1.000 USD → 1 USD por día = 0,1 de precio por día con 10 pasos) · Cuando se simula · Entonces el stop pasa a 100,3 al
  cierre del 2024-03-05 (100 + 0,2 de costos + 0,1 de un día de financiación) y la operación sale el 2024-03-06 a 100,3
  con `motivo` `be` y R neto −0,02 ((3 − 2 − 2) ÷ 50)
  · **Verifica:** `packages/radar-core/src/motor/gestion-simular.test.ts` › «C17 · el BE de la simulación incluye la financiación»
- **C18** · Dado el caso de C16 con `sin_be` y la serie `ema50` en 102 para la vela 2024-03-06 · Cuando se simula con la
  señal de estrategia `E1`, luego con `E3` y luego con `E1` sin serie `ema50` · Entonces E1 sale el 2024-03-06 a 101 con
  `motivo` `ema50` y R neto 0,16; E3 y E1 sin serie salen el 2024-03-11 a 95 con `motivo` `stop`
  · **Verifica:** `packages/radar-core/src/motor/gestion-simular.test.ts` › «C18 · la simulación sale contra la EMA50 en E1»
- **C19** · Dado el instrumento P, una señal larga E1 `sin_be` con vela de señal 2024-03-29 99/99,6/98,6/99, nivel 100,
  stop 95, objetivo 110 y después las velas de C9 · Cuando se simula y, aparte, se llama `gestionarPosicion` con esas
  velas desde el llenado · Entonces las dos salen el 2024-04-16 a 100,5 con `motivo` `tiempo_dia_15`
  · **Verifica:** `packages/radar-core/src/motor/gestion-simular.test.ts` › «C19 · una sola regla del día 15 en el bloque»

*Pureza (RT-01)*
- **C20** · Dado `gestion.ts` construido · Cuando, desde la raíz del repo, se corre
  `grep -nE "from ['\"](node|npm|jsr):|Date\.now|Math\.random|process\.env" packages/radar-core/src/motor/gestion.ts`
  y luego `pnpm deno:check` · Entonces el grep no imprime nada (código de salida 1) y `pnpm deno:check` termina con
  código 0
  · **Verifica:** los dos comandos (RT-01 no se prueba con vitest; no se pudieron correr al redactar porque el archivo
  aún no existe: los corre el auditor sobre la rama)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. Código puro sin escrituras a la base (Supabase) ni al orquestador (n8n); sin red. No hay
  camino de error de red ni mutación de UI: el mensaje canónico y la Regla D no aplican.
- **Riesgo de producto:** lo que se programe aquí es lo que el radar operará (RNF-01, §1.5 regla 2): un supuesto mal
  tomado en S1–S10 cambia el resultado del bloque `gestion` y la variante que quede fija. Cada uno va a los pendientes
  del PR para que Sergio lo confirme antes de la corrida.
- **Riesgo de coordinación:** `simular.ts` y `tipos.ts` los crea RF-05 y los modifica también RF-07 en el mismo bloque;
  los casos de RF-05 (su C26) y de RF-07 deben seguir verdes con la gestión enganchada (por eso `sin_be` por defecto y
  EMA50 solo con serie, S10).
- **Nivel esperado:** **medio** para esta RF: `packages/radar-core/src/motor/**` está en `riesgo.reglas_proyecto`
  (medio, excepto tests); `src/mod.ts` es bajo. La tanda completa sale **alta** por otros archivos
  (`packages/backtest/config/**`, `supabase/migrations/**`, `.github/**`, `package.json`). Subiría a alto si esta RF
  tocara `packages/backtest/config/**` (lo excluye §3 NO).
- **S1** · El identificador de la variante de trailing es `trailing_2atr_tras_1r` (RN-09 es la regla de trading y la
  única que dice «tras 1R»; RF-06 lo abrevia; RF-02 S5 y RF-10 C3 usan el mismo). Fuente: Spec §5.1 RN-09; ver P1.
- **S2** · El máximo (mínimo) de la vela del llenado cuenta para «tocar +1R» y la distancia de 1R es |nivel − stop|
  medida desde el llenado. Fuente: RF-05 S5 y S12; issue #7 §Respuestas (supuesto conservador).
- **S3** · BE, trailing, salidas por tiempo y EMA50 se evalúan solo en velas con cierre diario; en diario son todas.
  Fuente: RN-11 («cierre diario») y RN-32 («se ejecutan al cierre diario»); ver P3.
- **S4** · Si el día 15 o 25 cae sin vela, cierra la primera vela diaria con ≥ 15 (≥ 25) días calendario. Rige en E1,
  E2 y E3. Fuente: RN-10 (regla común); RF-05 S12 y S13; ver P5.
- **S5** · Un `close` igual a la EMA50 no cierra («contra» = estrictamente del otro lado). Fuente: RN-11.
- **S6** · El BE se calcula una vez, con el swap acumulado al cierre de la vela que lo activa, y no se recalcula después
  (C17 muestra el efecto: R neto −0,02). Fuente: RN-09; ver P4.
- **S7** · Si en el mismo cierre aplica más de una salida, el `motivo` sigue el orden `tiempo_dia_25`, `tiempo_dia_15`,
  `ema50` (el precio es el mismo `close`); un toque de stop u objetivo dentro de la vela ocurre antes del cierre y manda.
  `be` y `trail` separan el stop movido del inicial como `exit_reason` de §7.5. Solo fija etiquetas; no cambia precios.
- **S8** · Costo ida y vuelta en precio = 2 × costo por lado de RF-05 (S4 de RF-05: por lado, en la entrada y en la
  salida); para costos en %, sobre el precio de llenado. Fuente: RN-09 «costos ida y vuelta», RN-15.
- **S9** · Swap acumulado en precio en la vela i = la financiación que RF-05 cobraría si la posición saliera en esa vela
  (sus días, RF-05 S5), ÷ (pasos × valor_por_paso). Una tasa negativa (abono) baja el BE. Fuente: RN-09, RN-16.
- **S10** · La salida EMA50 corre solo si la simulación recibe la serie `ema50` (y la vela tiene valor); `sin_be` es la
  variante por defecto. Así los casos de RF-05, que corren «con gestión `sin_be` y sin salida EMA50», no cambian.
  Fuente: `01-spec-RF-05.md` §3 NO.

## 7. Preguntas abiertas
- P1 · ¿El nombre de la variante es `trailing_2atr` (RF-06) o `trailing_2atr_tras_1r` (RN-09)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.1 RN-09 (regla de trading) frente a §3.3 RF-06; se usa el de RN-09 (S1) y se avisa en el PR.
- P2 · ¿El trailing de 2 ATR se mide desde el cierre de cada día (`close − 2·ATR14`) o desde el máximo desde el
  llenado? · **Bloquea:** no · **Se resuelve con:** la Spec no lo dice (RN-09); se toma el cierre diario, coherente con
  RN-32 (las reglas corren al cierre), y queda en los pendientes del PR (issue #7 §Respuestas, último punto).
- P3 · En 4 h, ¿las reglas de gestión y salida corren en cada vela de 4 h o solo al cierre diario, y con qué EMA50 y
  ATR? · **Bloquea:** no · **Se resuelve con:** RN-11 y RN-32 dicen «cierre diario»; se toma eso (S3) y la serie la
  pasa quien arma la corrida (P7).
- P4 · ¿El BE se actualiza con el swap que se sigue acumulando después de activarse? · **Bloquea:** no · **Se resuelve
  con:** RN-09 no lo dice; se fija al activarse (S6); C17 deja a la vista que entonces un BE tocado al día siguiente
  pierde un poco.
- P5 · ¿Qué pasa si el día 15 o 25 cae en fin de semana o feriado? · **Bloquea:** no · **Se resuelve con:** RN-10
  «cerrar al cierre»; se cierra en la primera vela diaria con ≥ 15 (≥ 25) días (S4), igual que RF-05 S12.
- P6 (para RF-05, RF-14 e INT-1) · Spec §7.5 fija `exit_reason` ∈ `{stop,tp,be,trail,t15,t25,ema50,veto}`, pero RF-05
  usa `objetivo`, `tiempo_dia_15` y `tiempo_dia_25` (su C24) y RF-14 copia el motivo tal cual al CSV: ¿se traducen al
  escribir `trades.csv` o se renombran en el motor? RF-06 sigue los nombres de RF-05 para no chocar en el bloque y usa
  `be`, `trail` y `ema50` de §7.5 · **Bloquea:** no · **Se resuelve con:** Spec §7.5; `01-spec-RF-05.md` C24;
  `01-spec-RF-14.md` §3 NO.
- P7 (para RF-10 e INT-1) · ¿Quién calcula y pasa a la simulación las series `ema50` y `atr14` por activo (en 4h, la
  EMA50 diaria alineada con `alinearDiario` de RF-09)? RF-10 dice que corre «con el motor (RF-05, RF-06, RF-07)» pero no
  nombra esas series; sin ellas la corrida no sale por EMA50 y el trailing falla con el error de C16 · **Bloquea:** no
  · **Se resuelve con:** `01-spec-RF-10.md` §3 SÍ; Spec §5.1 RN-11; spec INT-1.

## 8. Fuera de la Spec
- Nada: el issue #7 pide RF-06 tal como está en la Spec §3.3; los huecos de detalle quedan como S1–S10 y P1–P7.
