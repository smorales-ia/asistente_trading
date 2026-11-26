# Spec · tarea 7 · RF-07 · Veto macro y fin de semana (bloque 3 de la tanda)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** feat · **Scope:** backtest · **Issue:** #7 (tanda con llave `radar-tanda1-20261125`, bloque 3 · motor, con RF-05 y RF-06)

## 1. Objetivo
El motor de `radar-core` gana tres frenos de entrada: no entra en las 24 h previas a FOMC, CPI o NFP cuando la
variante «con veto» está activa (RN-13), no entra el viernes en índices y oro, y no deja que el riesgo abierto en CFD
supere el 2 % (el que cruza el fin de semana, RN-12). Así el bloque `veto` de la matriz (RN-26) puede comparar con y
sin veto, y el radar, que importa el mismo motor, frena lo mismo que se probó (Spec §1.5 reglas 2 y 5).

## 2. Contexto (fuentes)
- **Spec §3.3 RF-07** (requisito y «Listo cuando»: la señal del día previo a FOMC no entra; la señal de un viernes en
  ^SPX no entra; el riesgo abierto el viernes al cierre nunca supera 2 %) · **§3.4** bloque 3 (motor, vetos).
- **Spec §5.1 RN-12** (fin de semana: sin entradas nuevas en índices y oro el viernes; riesgo abierto en CFD cruzando
  fin de semana ≤ 2 %; la reducción del 50 % es Fase 3) · **RN-13** (veto macro 24 h; con y sin; `veto_macro:
  true/false` tras el bloque «veto») · **RN-04** (riesgo abierto con el stop actual, BE aporta 0) · **RN-14** (BTC solo
  spot) · **§5.4 RN-26** (bloque `veto`: con / sin × 3) · **§1.5 regla 5** (≤ 2 % cruzando fin de semana).
- **Spec §5.7 RN-34 y RN-37** (las mismas validaciones en el radar, antes de emitir): leídas para que el backtest y el
  radar frenen igual; RN-37 choca en un detalle con RF-07 (ver P1).
- **Spec §3.3 RF-04** y la spec hermana `01-spec-RF-04.md` (§3 SÍ y S5): `events/{fomc,cpi,nfp}.csv` con
  `date_utc,event,source_url` y `date_utc` = `AAAA-MM-DD`, sin hora.
- **Spec §3.3 RF-05** y la spec hermana `01-spec-RF-05.md`: `simular.ts`, `portafolio.ts` y `tipos.ts` (bloque 3) colocan
  la orden, la llenan con `fills.ts` y rechazan con motivo; RF-05 deja expresamente a RF-07 el veto macro, el viernes y el
  2 % (su §3 NO). RF-07 se engancha ahí, no rehace el lazo.
- **Spec §3.3 RF-02** y la spec hermana `01-spec-RF-02.md` C5: `params.yaml` trae `fin_de_semana.riesgo_max_pct` 2,
  `veto_macro.horas_previas` 24, `veto_macro.eventos` [fomc, cpi, nfp] y `veto_macro.variantes` [true, false].
- **Spec §7.3** (OANDA: instrumentos CFD) · **§11 RT-11** (BTC nunca en CFD) · **§7.5** (`exit_reason` trae `veto`; ver P6).
- **Spec §10 RNF-02** y **§11 RT-01** (radar-core puro, sin `node:*`/`npm:*`/`jsr:*`, sin `Date.now()`) · **ADR-002**.
- Issue #7 §Respuestas, último punto: si la Spec no alcanza, el supuesto más conservador (el que no cambia ninguna
  regla de trading) y va a los pendientes del PR. Base de S1–S8 y P1–P7.
- Mapa: RF-07, RN-12 y RN-13 sin ⚠. Fuente del requisito en esta tanda con llave: la Spec (el plan
  `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` solo asigna RF-07 al bloque 3).
- Código actual (FA-48): `packages/` no existe en la rama (Glob `packages/**` vacío); `radar-core` lo crea RF-01 y
  `motor/` lo abre RF-05, en esta misma tanda. Nada de RF-07 está hecho.

## 3. Alcance
**SÍ**
- `packages/radar-core/src/motor/vetos.ts` (funciones puras):
  - `vetoMacro(tiempoSenalUtc, eventos, horasPrevias)` → `true` si algún evento de la lista cae en la ventana: un
    evento con fecha E ocupa el día UTC entero `[E 00:00Z, E+1 00:00Z)` y veta si `tiempoSenalUtc + horasPrevias ≥
    E 00:00Z` y `tiempoSenalUtc < E+1 00:00Z` (S3). `eventos` = `{ fechaUtc: 'AAAA-MM-DD', evento: string }[]`.
  - `bloqueaViernes(clase, tiempoCierreVelaUtc)` → `true` si `clase` es `indice` u `oro` y la fecha UTC de
    `tiempoCierreVelaUtc` es viernes (S1, S4).
  - `esCfd(clase)` → `true` salvo `cripto` (S5).
  - `riesgoAbiertoCfd(posiciones)` → suma de `max(0, riesgoPct)` de las posiciones y órdenes colocadas con clase CFD
    (`{ clase, riesgoPct }[]`, `riesgoPct` con el stop actual; RN-04, S6).
  - `cabeEnFinDeSemana(riesgoAbiertoCfdPct, riesgoNuevaPct, clase, riesgoMaxPct)` → `true` si la clase no es CFD o si
    `riesgoAbiertoCfdPct + riesgoNuevaPct ≤ riesgoMaxPct` (S6, S7).
- El tipo del instrumento del motor (`tipos.ts`) trae `clase` ∈ `indice`, `oro`, `plata`, `forex`, `cripto` (si RF-05 no
  la dejó ya), y la configuración de la simulación trae `vetoMacro` (boolean, la variante de RN-13) y `eventosMacro`.
- Enganche en la simulación (`simular.ts` / `portafolio.ts`), con estos motivos de rechazo:
  - al colocar la orden de una señal: `viernes` si `bloqueaViernes(clase, cierre de la vela de señal)`; `veto_macro` si
    `vetoMacro` está activo y `vetoMacro(cierre de la vela de señal, eventosMacro, horasPrevias)` da `true`;
    `fin_de_semana_riesgo` si `cabeEnFinDeSemana(...)` da `false` con el riesgo real de la nueva;
  - al procesar la vela siguiente (la del llenado): si `bloqueaViernes(clase, cierre de esa vela)`, la orden vence sin
    llenarse con motivo `viernes` (RN-12 «sin entradas nuevas el viernes»; S4).
- Las reglas del viernes y del 2 % rigen siempre; el veto macro solo con `vetoMacro = true` (RN-13 se prueba con y sin).
- Exportar las funciones desde `packages/radar-core/src/mod.ts`.
- `vetos.ts` sin imports `node:*`, `npm:*`, `jsr:*`, sin `Date.now()`, `new Date()` sin argumento, `Math.random()` ni
  `process.env` (RT-01, RNF-02).

**NO**
- Llenado, gap, costos, financiación, tamaño, escalera, topes y los límites de RN-04 y RN-14 (`fills.ts`, `costos.ts`,
  `financiacion.ts`, `tamano.ts`, `escalera.ts`, el resto de `portafolio.ts`) (→ #7 RF-05 · Spec §3.3): RF-07 solo agrega
  sus tres frenos y no cambia ningún resultado de esos módulos.
- Reducir 50 % el viernes una posición no en BE ante un evento del lunes o martes: es Fase 3 en backtest y solo aviso en
  v1 (Spec §5.1 RN-12; bloque `guardian` «Fase 3, después del mes 4», Spec §5.4 RN-26). La spec hermana
  `01-spec-RF-06.md` §3 NO la manda a RF-07; la Spec la deja fuera de la Tanda 1 (ver §6, riesgo de coordinación).
- Cerrar o achicar posiciones el viernes para bajar el riesgo a 2 %: la Spec no define esa salida (P2); tampoco una
  salida con motivo `veto` (P6).
- Leer `packages/backtest/events/*.csv` y pasarlos al motor, y correr el bloque `veto` con y sin (→ #7 RF-10 · Spec §3.3
  RF-10, RN-26): `radar-core` no lee archivos (RT-01); recibe `eventosMacro` ya cargados.
- Escribir o cambiar `packages/backtest/config/**` (`params.yaml`, `instruments.yaml`: pre-registro, riesgo alto) (→ #7
  RF-02 · Spec §3.3), incluida una columna `clase` por activo (P5).
- Bajar o validar las fechas de eventos (→ #7 RF-04 · Spec §3.3).
- Las validaciones del radar en vivo RN-34 y RN-37, incluida «la señal del viernes se coloca el domingo» (Tanda 2, Spec
  §3.1 y §5.7).
- Dependencias nuevas, refactor de otros módulos de `motor/` o tocar `supabase/**`, `apps/**` o `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/vetos.ts` | crear | `vetoMacro`, `bloqueaViernes`, `esCfd`, `riesgoAbiertoCfd`, `cabeEnFinDeSemana` |
| `packages/radar-core/src/motor/vetos.test.ts` | crear | C1–C6 |
| `packages/radar-core/src/motor/vetos-simular.test.ts` | crear | C7–C11 (simulación con los frenos) |
| `packages/radar-core/src/motor/tipos.ts` | modificar (lo crea RF-05 en el bloque 3) | `clase` del instrumento, motivos `veto_macro`, `viernes`, `fin_de_semana_riesgo`, opciones `vetoMacro` y `eventosMacro` |
| `packages/radar-core/src/motor/simular.ts` | modificar (lo crea RF-05) | llamar a `vetoMacro` y `bloqueaViernes` al colocar y al llenar |
| `packages/radar-core/src/motor/portafolio.ts` | modificar (lo crea RF-05) | llamar a `riesgoAbiertoCfd` y `cabeEnFinDeSemana` junto a los límites de RN-04 |
| `packages/radar-core/src/mod.ts` | modificar (lo crea RF-01) | exportar las funciones de `vetos.ts` |
| `packages/radar-core/fixtures/casos/e1.json` | modificar solo si C12 lo exige | cambiar la fecha de un caso de RF-05 que cae en viernes en índice u oro (nunca su resultado esperado sin recalcularlo a mano) |
| `packages/radar-core/fixtures/casos/e2.json` | modificar solo si C12 lo exige | ídem |
| `packages/radar-core/fixtures/casos/e3.json` | modificar solo si C12 lo exige | ídem |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 7`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

Convenciones: horas en UTC; 2024-03-04 es lunes, 2024-03-07 jueves, 2024-03-08 viernes, 2024-03-11 lunes, 2024-03-19
martes y 2024-03-20 miércoles. En C7–C11, «instrumento de prueba» = sin clúster ni dirección USD, con
`valor_por_paso` 0,01, `margen_pct` 5 %, costos y tasas 0, para que solo actúen los frenos de RF-07; capital 5.000 USD
y escalón 1 %. Los porcentajes de riesgo son del capital (1 = 1 %); tolerancia 1e-9.

**Del cambio**

*Veto macro (RN-13)*
- **C1** · Dado `eventos = [{ fechaUtc: '2024-03-20', evento: 'fomc' }]` y `horasPrevias = 24` · Cuando se llama
  `vetoMacro` con `'2024-03-19T20:00:00Z'` (cierre diario del día previo), `'2024-03-19T00:00:00Z'` (borde),
  `'2024-03-19T01:00:00Z'` (vela 4h del día previo) y `'2024-03-20T16:00:00Z'` (el mismo día) · Entonces las cuatro
  devuelven `true`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C1 · veta el día previo y el día del evento»
- **C2** · Dado el mismo `eventos` y `horasPrevias = 24` · Cuando se llama `vetoMacro` con `'2024-03-18T20:00:00Z'`,
  `'2024-03-18T23:59:59Z'` y `'2024-03-21T00:00:00Z'`, y con `'2024-03-19T20:00:00Z'` pero `eventos = []` · Entonces las
  cuatro devuelven `false`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C2 · fuera de la ventana no veta»
- **C3** · Dado `eventos = [{ fechaUtc: '2024-04-05', evento: 'nfp' }, { fechaUtc: '2024-04-10', evento: 'cpi' }]` y
  `horasPrevias = 24` · Cuando se llama `vetoMacro` con `'2024-04-04T20:00:00Z'`, `'2024-04-09T20:00:00Z'` y
  `'2024-04-07T20:00:00Z'` · Entonces devuelve `true`, `true` y `false`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C3 · NFP y CPI vetan igual que FOMC»

*Viernes y 2 % (RN-12)*
- **C4** · Dado ningún estado previo · Cuando se llama `bloqueaViernes` con (`indice`, `'2024-03-08T21:00:00Z'`),
  (`oro`, `'2024-03-08T22:00:00Z'`), (`forex`, `'2024-03-08T22:00:00Z'`), (`cripto`, `'2024-03-08T21:00:00Z'`),
  (`plata`, `'2024-03-08T22:00:00Z'`), (`indice`, `'2024-03-07T21:00:00Z'`) e (`indice`, `'2024-03-11T20:00:00Z'`) ·
  Entonces devuelve `true`, `true`, `false`, `false`, `false`, `false` y `false`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C4 · viernes solo en índices y oro»
- **C5** · Dado `[{ clase: 'indice', riesgoPct: 1 }, { clase: 'oro', riesgoPct: 0 }, { clase: 'cripto', riesgoPct: 1 },
  { clase: 'forex', riesgoPct: -0.3 }, { clase: 'plata', riesgoPct: 0.4 }]` · Cuando se llama `riesgoAbiertoCfd` ·
  Entonces devuelve 1,4 (la cripto no suma; BE aporta 0; el stop a favor no resta); y `esCfd` da `false` solo para
  `cripto`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C5 · riesgo abierto en CFD»
- **C6** · Dado `riesgoMaxPct = 2` · Cuando se llama `cabeEnFinDeSemana` con (1; 0,9; `forex`), (1; 1; `indice`),
  (1,1; 0,95; `oro`) y (1,9; 1; `cripto`) · Entonces devuelve `true` (1,9), `true` (2,0), `false` (2,05) y `true`
  (cripto no es CFD)
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C6 · el 2 % al colocar la orden»

*En la simulación (RF-07 «Listo cuando»)*
- **C7** · Dado un instrumento de prueba de clase `indice`, `eventosMacro = [{ fechaUtc: '2024-03-20', evento: 'fomc' }]`,
  una señal larga al cierre de la vela del 2024-03-19 (`20:00Z`) con nivel 5.000, stop 4.980 y objetivo 5.040, y la vela
  del 2024-03-20 con O 4.995 · H 5.010 · L 4.990 · C 5.005 · Cuando el motor simula con `vetoMacro = true` · Entonces no
  se coloca orden y la señal queda rechazada con motivo `veto_macro`; con `vetoMacro = false` (o con `eventosMacro = []`),
  la orden se llena el 2024-03-20 a 5.000
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C7 · la señal del día previo a FOMC no entra»
- **C8** · Dado una señal larga al cierre del viernes 2024-03-08 (`21:00Z`) con nivel 5.000, stop 4.980 y objetivo
  5.040, y la vela del lunes 2024-03-11 con O 4.995 · H 5.010 · L 4.990 · C 5.005 · Cuando el motor simula con el
  instrumento de prueba de clase `indice` (el caso ^SPX del «Listo cuando»), luego `oro` y luego `forex` · Entonces con
  `indice` y con `oro` no se coloca orden y queda rechazada con motivo `viernes`; con `forex` se llena el 2024-03-11 a 5.000
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C8 · la señal de un viernes en índice u oro no entra»
- **C9** · Dado una señal larga al cierre del jueves 2024-03-07 con nivel 5.000, stop 4.980 y objetivo 5.040, y la vela
  del viernes 2024-03-08 con O 4.995 · H 5.010 · L 4.990 · C 5.005 · Cuando el motor simula con clase `indice` y con
  clase `forex` · Entonces con `indice` la orden vence sin llenarse con motivo `viernes` y no hay operación; con `forex` se
  llena el 2024-03-08 a 5.000
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C9 · sin llenados el viernes en índices y oro»
- **C10** · Dado una posición abierta en el instrumento de prueba A (clase `indice`) con riesgo actual 1 % · Cuando,
  al colocar órdenes el martes 2024-03-05 y el miércoles 2024-03-06, llegan en ese orden una señal en B (clase `forex`)
  con riesgo real 0,9 %, una en C (clase `indice`) con riesgo real 0,9 % y una en D (clase `cripto`) con riesgo real
  0,9 % · Entonces B se coloca (CFD 1,9 %), C queda rechazada con motivo `fin_de_semana_riesgo` (2,8 % > 2 %; el límite
  de RN-04, 1,9 % + 1 % = 2,9 % ≤ 3 %, no la rechaza) y D se coloca; y si el stop de A está en BE (riesgo 0), la señal en C
  se coloca (0,9 % + 0,9 % = 1,8 %)
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C10 · riesgo abierto en CFD hasta 2 %»
- **C11** · Dado los instrumentos de prueba A y C (clase `indice`), B (clase `forex`) y D (clase `cripto`), velas diarias
  del lunes 2024-03-04 al viernes 2024-03-08 que llenan toda orden colocada y no tocan ningún stop ni objetivo, y una
  señal por día en cada instrumento con riesgo real 0,9 % · Cuando el motor simula la semana · Entonces tras el cierre de
  cada vela, y en particular la del viernes, `riesgoAbiertoCfd` de las posiciones y órdenes abiertas es ≤ 2 %, y la
  simulación registró al menos un rechazo `fin_de_semana_riesgo`
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C11 · el viernes al cierre nunca supera 2 %»
- **C12** · Dado los casos construidos de RF-05 (`packages/radar-core/fixtures/casos/e1.json`, `e2.json`, `e3.json`) ·
  Cuando corre `casos.test.ts` con las reglas de RF-07 activas (`vetoMacro = true`, `eventosMacro = []`) · Entonces pasa
  sin cambiar ningún resultado esperado; si un caso tenía su vela de señal o de llenado en viernes en índice u oro, se
  movió de fecha y su resultado se recalculó a mano en el mismo fixture
  · **Verifica:** `pnpm --filter radar-core exec vitest run src/motor/casos.test.ts` código 0
- **C13** · Dado `vetos.ts` construido · Cuando se corre
  `grep -nE "from ['\"](node|npm|jsr):|Date\.now|new Date\(\)|Math\.random|process\.env" packages/radar-core/src/motor/vetos.ts`
  y luego `pnpm deno:check` · Entonces el grep no imprime nada (código 1) y `pnpm deno:check` termina con código 0
  · **Verifica:** los dos comandos (RT-01 no se prueba con Vitest; no se pudieron correr al redactar porque
  `packages/radar-core/` aún no existe: lo crea RF-01 en el bloque 1)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. Funciones puras y tests con datos inventados; sin escrituras a la base (Supabase) ni
  al orquestador (n8n), sin red.
- **Riesgo de producto:** estos frenos deciden cuántas operaciones cuenta el backtest (RN-28 pide ≥ 300). Con S4, en
  diario no entran en índices y oro ni las señales del jueves (se llenarían el viernes) ni las del viernes; con S6, el
  riesgo abierto en CFD queda en ≤ 2 % toda la semana, no solo el viernes. Por eso P1 y P2 van primero en los pendientes
  del PR para que Sergio los confirme antes de la corrida (el merge firma el pre-registro).
- **Riesgo de coordinación:** la spec hermana `01-spec-RF-06.md` §3 NO dice «incluida la reducción de 50 % del viernes
  (→ #7 RF-07)», pero RN-12 la pone en Fase 3 y esta spec la deja fuera; nadie la construye en la Tanda 1, que es lo
  que pide la Spec. INT-1 lo puede dejar escrito.
- **Nivel esperado:** **medio** para esta RF por `packages/radar-core/src/motor/**` (`riesgo.reglas_proyecto`, excepto
  tests). La tanda completa sale **alta** por otros bloques (`packages/backtest/config/**`, `supabase/migrations/**`,
  `.github/**`, `package.json`). Subiría a alto si esta RF tocara `packages/backtest/config/**` (lo excluye §3 NO).
- **S1** · «El viernes» es el día de la semana de la fecha UTC del cierre de la vela (`tiempoCierreUtc`): las velas
  diarias cierran a 20:00–22:00 UTC (16:00–17:00 NY, RN-19 y RF-02 C8), así que coincide con el viernes de Nueva York.
  Fuente: RN-12, RN-19.
- **S2** · El veto macro aplica a todos los activos y a los tres eventos que reciba la lista (RN-13 no los separa por
  activo); solo con `vetoMacro = true`. El viernes y el 2 % rigen siempre (RN-12 no es una variante). Fuente: RN-12,
  RN-13, RN-26.
- **S3** · Un evento ocupa su día UTC entero porque `events/*.csv` trae solo la fecha (RF-04): así se garantiza «sin
  entradas en las 24 h previas» sea cual sea la hora del anuncio. Efecto: también se veta la señal que cierra el mismo
  día del evento. Fuente: RN-13; spec hermana RF-04 §3 SÍ. Ver P3.
- **S4** · «Sin entradas nuevas el viernes» (RN-12) se aplica al llenado (la vela del llenado no puede cerrar en
  viernes) y, por el «Listo cuando» de RF-07 («una señal viernes en ^SPX no entra»), también a la señal (la vela de
  señal no puede cerrar en viernes). Se cumplen las dos fuentes a la vez. Ver P1.
- **S5** · CFD = toda clase salvo `cripto`: los instrumentos de OANDA son CFD (Spec §7.3) y BTC y ETH son spot (RN-14,
  RT-11). Fuente: RN-12 «en CFD».
- **S6** · El 2 % se comprueba al colocar cada orden en un CFD, con el riesgo abierto en CFD (posiciones y órdenes
  colocadas sin llenar, con su riesgo planificado, como RF-05 S10) más la nueva. Como el stop solo se mueve a favor
  (RN-23), ese riesgo no sube después, y el viernes al cierre queda ≤ 2 % sin mirar el futuro. Es la misma forma que
  RN-37 en el radar («validación antes de emitir»). Fuente: RN-12, RN-37. Ver P2.
- **S7** · La nueva entra al 2 % con su riesgo real, no con `max(1 %, real)`: RN-12 no habla de «+ 1 %» como RN-04.
  Fuente: RN-04 frente a RN-12.
- **S8** · Si en una misma señal aplica más de un motivo, se registra el primero de este orden: `viernes`, `veto_macro`,
  los de RF-05 en su orden, `fin_de_semana_riesgo`. Solo fija la etiqueta para que el test sea determinista; no cambia
  qué señal entra.

## 7. Preguntas abiertas
Todas con supuesto y sin bloquear (Respuesta del issue: «toma el supuesto más conservador… y déjalo en los pendientes
del PR»). Son para Sergio en la lista de pendientes del PR.
- P1 · El viernes: RN-12 prohíbe entradas (llenados) el viernes en índices y oro; RF-07 pide que la señal del viernes no
  entre; RN-37 (radar, Tanda 2) dice que la señal del viernes «se coloca el domingo». Esta spec aplica RN-12 y RF-07 a la
  vez (S4), así que en diario no entran ni la señal del jueves ni la del viernes. ¿Es lo que quieres, y el radar de la
  Tanda 2 se ajusta a eso (Spec §1.5 regla 2)? · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-12, §3.3 RF-07,
  §5.7 RN-37
- P2 · El 2 % del fin de semana: ¿se cumple rechazando entradas que lo superen (esta spec, S6: en la práctica el riesgo
  en CFD queda ≤ 2 % toda la semana) o cerrando posiciones el viernes (la Spec no define esa salida)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.1 RN-12, §5.7 RN-37
- P3 · Los eventos traen solo la fecha (RF-04): ¿se veta también la señal que cierra el mismo día del evento, después del
  anuncio? Esta spec dice que sí (S3); con la hora del anuncio en `events/*.csv` se podría afinar · **Bloquea:** no ·
  **Se resuelve con:** Spec §5.1 RN-13, §3.3 RF-04
- P4 · ¿La plata (XAGUSD, activo no visto) cuenta como «oro» para la regla del viernes? Esta spec la deja fuera (lectura
  literal de RN-12); DAX sí cuenta como índice · **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-12, §6.2 `activos`
- P5 · Ni `instruments.yaml` (spec hermana RF-02 C8) ni `activos` (Spec §6.2) traen la clase del activo (índice, oro,
  forex, cripto), que RF-07 necesita (y RF-05 para el triple viernes o miércoles). RF-07 la recibe en el tipo del
  instrumento; falta quién la escribe por activo antes de la corrida: agregarla a `instruments.yaml` es tocar el
  pre-registro (alto) y tiene que estar antes del merge que firma · **Bloquea:** no para RF-07 (sus tests usan
  instrumentos de prueba); sí para la corrida real · **Se resuelve con:** Spec §6.2, spec hermana RF-02, INT-1
- P6 · Spec §7.5 lista `veto` como `exit_reason`, pero ninguna RN define una salida por veto en v1 (la reducción del 50 %
  de RN-12 es Fase 3). RF-07 no produce salidas `veto`; ¿se quita de §7.5 o queda reservada para la Fase 3? · **Bloquea:**
  no · **Se resuelve con:** Spec §7.5, §5.1 RN-12, RF-14
- P7 · Una orden que se llena con gap tiene un riesgo real mayor que el planificado; esta spec mide el 2 % con el riesgo
  al colocar y no anula el llenado (la orden ya está en el broker). ¿Basta? · **Bloquea:** no · **Se resuelve con:** Spec
  §5.1 RN-12, §5.6 RN-32

## 8. Fuera de la Spec
- Nada del issue queda fuera: el issue pide RF-07 tal como está en la Spec §3.3. El orden de los motivos (S8) no está en
  la Spec y se fija solo para que el motor sea determinista (RNF-02); no es una regla de trading nueva.
