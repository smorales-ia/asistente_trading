# Spec · tarea 31 · Viernes en índices, oro y plata: la señal del viernes se coloca para el lunes (SC-15 y SC-16)

Estado: LISTA

- **Interfaz:** IF-01 · **Tipo:** fix · **Scope:** backtest · **Issue:** #31

## 1. Objetivo
El motor de `radar-core` deja de vetar la **señal** del viernes y pasa a frenar el **llenado** del viernes en índices,
oro y plata: la señal cuya vela de llenado cierra en viernes (la del jueves, en diario) no se coloca, y la del viernes
se coloca y vale hasta el cierre de la vela siguiente (el lunes). Así el backtest de la Consola (IF-01) mide la regla
que el radar va a operar (Spec §1.5 regla 2), antes de la primera corrida.

## 2. Contexto (fuentes)
- **Spec §3.3 RF-07** (requisito y «Listo cuando»: «en índices, oro y plata, ningún llenado el viernes: la señal del
  jueves no se coloca y la del viernes se coloca para el lunes»; «una del viernes se llena el lunes, nunca el viernes»).
- **Spec §5.1 RN-12** (sin llenados nuevos en índices, oro y plata el viernes; riesgo abierto en CFD cruzando el fin de
  semana ≤ 2 %) · **RN-04** (riesgo abierto con el stop actual; contexto, no cambia) · **RN-06** (orden stop «válida
  hasta el próximo cierre») · **RN-19** (la vela diaria cierra al cierre de sesión, 17:00 NY).
- **Spec §5.7 RN-37** (la del viernes se coloca el domingo 20:00–21:00 y vale hasta el cierre del lunes; fuente
  «calendario») · **§13** filas de RN-12 y RN-37 · **§5.8** «Mirar el futuro» (señal con la vela cerrada; entrada en la
  vela siguiente) · **§1.5 regla 2**.
- **Spec §10 RNF-02** y **§11 RT-01** (radar-core puro y determinista) · **ADR-002** (una sola implementación).
- Mapa: RF-07, RN-12, RN-37 y RN-04 sin ⚠. La Spec ya trae la regla (recepción: no hay decisión de producto abierta).
- Spec de origen del código: `.fabrica/tareas/7/01-spec-RF-07.md` (S1 «viernes» = fecha UTC del cierre de la vela;
  S4 vetaba señal y llenado; S8 orden de motivos `viernes` primero; P1 y P4 eran justo estas dos preguntas).
- Respuestas del panel que el issue cita: `docs/_planes/RESPUESTAS_TANDA1-20261128.md` fila «RF-07 · P1» (l. 107), fila
  «RF-07 · P4» (l. 110), SC-15 y SC-16 (l. 226–228) y pregunta 1 opción A (l. 278–282). Son historia del porqué; la
  norma es la Spec.
- Código actual (FA-48, medido): `vetos.ts:23-24` `bloqueaViernes` solo `indice` y `oro`; `simular.ts:284` (en `decidir`)
  veta la señal cuyo cierre es viernes; `simular.ts:242` (en `llenar`) deja vencer la orden cuya vela de llenado es
  viernes. La clase `plata` ya existe en `tipos.ts:9`. Nada de SC-15 ni SC-16 está hecho.

## 3. Alcance
**SÍ**
- `bloqueaViernes(clase, tiempoCierreVelaUtc)` devuelve `true` también para `plata` (misma firma y misma lectura de
  «viernes» = día UTC del cierre de la vela, S1 de RF-07).
- En `decidir` (`simular.ts`), el freno del viernes se aplica a la **vela de llenado**: si la clase es `indice`, `oro`
  o `plata` y la vela siguiente del activo (la `i + 1`, donde la orden se llenaría) cierra en viernes, la señal se
  rechaza con motivo `viernes` y `tiempoCierreUtc` = cierre de la vela de señal, **sin colocar la orden** (no ocupa
  riesgo, posiciones ni el 2 % de nadie). Si no hay vela siguiente, no aplica.
- Se quita el veto por el día de la **señal**: la señal que cierra en viernes sigue el camino normal (veto macro,
  RF-05, 2 %) y, si se coloca, su orden se prueba en la vela siguiente del activo (en diario, la del lunes) y vence al
  cierre de esa vela si no se llena (`orden_vencida`), como toda orden (RN-06).
- La orden colocada el viernes cuenta en la cartera (riesgo abierto y 2 % de fin de semana) para las señales que se
  deciden después, como cualquier orden colocada (RF-07 S6 · RN-12).
- El orden de los motivos de rechazo no cambia: `viernes` primero (RF-07 S8).
- Comentarios de `vetos.ts` y `simular.ts` que dicen «índices y oro» o «sin entradas el viernes» pasan a decir índices,
  oro y plata y «sin llenados el viernes».

**NO**
- La línea «Fin de semana (RN-12)» de `packages/backtest/config/prereg.md` y su `canonical_hash`, ni nada de
  `packages/backtest/config/**`: lo hace a mano el PR #38 con el OK de Sergio, porque la fábrica no escribe esa carpeta
  (issue #31, sección «Límites»; #38 no es una tarea de la fábrica y no tiene spec de tarea).
- La ventana del radar «domingo 20:00–21:00» y la colocación real de órdenes (RN-37, Tanda 2 · Spec §4 y §5.7): el
  motor trabaja con velas cerradas y no modela la hora en que se coloca la orden.
- Alargar la validez de una orden más allá de la vela siguiente (p. ej. en 4h hasta el cierre del lunes): ver P1.
- Cambiar `tipos.ts` (la clase `plata` y el motivo `viernes` ya existen), `mod.ts` (las exportaciones no cambian),
  `portafolio.ts`, `fills.ts`, `escalera.ts`, el veto macro (SC-17), el 2 % o la reducción del 50 % (Fase 3).
- Tocar `casos.test.ts` o `packages/radar-core/fixtures/casos/*.json`: sus resultados no cambian (C7).
- Tocar `packages/backtest/**` (la corrida usa el motor tal cual), dependencias nuevas o refactor de otros módulos.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `packages/radar-core/src/motor/vetos.ts` | modificar | `bloqueaViernes` incluye `plata`; comentario de cabecera y de la función |
| `packages/radar-core/src/motor/simular.ts` | modificar | en `decidir`, el freno mira la vela `i + 1` del activo y no la de señal; comentarios de l. 241 y 283 |
| `packages/radar-core/src/motor/vetos.test.ts` | modificar | C1 (reemplaza el caso «C4 · viernes solo en índices y oro» de RF-07, donde `plata` daba `false`) |
| `packages/radar-core/src/motor/vetos-simular.test.ts` | modificar | C2–C6 (C2 reemplaza el caso «C8 · la señal de un viernes en índice u oro no entra» de RF-07); C7, C9, C10 y C11 de RF-07 quedan |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 31`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

Convenciones (las de `vetos-simular.test.ts`, RF-07): horas en UTC; 2024-03-07 jueves, 2024-03-08 viernes, 2024-03-11
lunes, 2024-03-12 martes, 2024-03-28 jueves, 2024-04-01 lunes. «Instrumento de prueba» = sin clúster ni dirección USD,
`permiteCorto` true, `valorPorPaso` 1, `margenPct` 5 %, costos y tasas 0; capital 5.000 USD, gestión `sin_be`,
`vetoMacro` false, `eventosMacro` [], `horasPreviasVeto` 24 y `riesgoMaxFinDeSemanaPct` 2 salvo que el criterio diga
otro. «Señal de prueba» = larga, nivel 100, stop 85, objetivo 130 (3 pasos, riesgo 45 USD = 0,9 %). «Vela de señal» =
O 99 · H 99,6 · L 98,6 · C 99; «vela de llenado» = O 99,5 · H 101 · L 99 · C 100,5 (llena a 100 y no toca stop ni
objetivo). Los tests nuevos van en un `describe` «#31 · viernes en índices, oro y plata».

**Del cambio**
- **C1** · Dado ningún estado previo · Cuando se llama `bloqueaViernes` con (`indice`, `'2024-03-08T21:00:00Z'`),
  (`oro`, `'2024-03-08T22:00:00Z'`), (`plata`, `'2024-03-08T22:00:00Z'`), (`forex`, `'2024-03-08T22:00:00Z'`),
  (`cripto`, `'2024-03-08T21:00:00Z'`), (`plata`, `'2024-03-07T22:00:00Z'`), (`indice`, `'2024-03-07T21:00:00Z'`) e
  (`indice`, `'2024-03-11T21:00:00Z'`) · Entonces devuelve `true`, `true`, `true`, `false`, `false`, `false`, `false` y
  `false`
  · **Verifica:** `packages/radar-core/src/motor/vetos.test.ts` › «C1 · viernes en índices, oro y plata»
- **C2** · Dado un instrumento de prueba con la vela de señal el viernes 2024-03-08 (`21:00Z`), la señal de prueba en
  ella y la vela de llenado el lunes 2024-03-11 (`21:00Z`) · Cuando el motor simula con la clase `indice`, luego `oro`,
  luego `plata` y luego `forex` · Entonces en las cuatro la orden se llena con `llenado` = `'2024-03-11T21:00:00Z'` y
  precio 100, y `rechazadas` queda vacía
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C2 · la señal del viernes se llena el lunes»
- **C3** · Dado un instrumento de prueba de clase `indice` con la vela de señal el viernes 2024-03-08 (`21:00Z`) y la
  señal de prueba en ella, una vela el lunes 2024-03-11 (`21:00Z`) con O 99,2 · H 99,8 · L 99 · C 99,5 (no alcanza 100)
  y la vela de llenado el martes 2024-03-12 (`21:00Z`) · Cuando el motor simula · Entonces no hay operación ni
  abierta, y `rechazadas` es exactamente `[{ activo: <id>, tiempoCierreUtc: '2024-03-11T21:00:00Z', motivo:
  'orden_vencida' }]` (la orden vale hasta el cierre del lunes, RN-37 · RN-06)
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C3 · la orden del viernes vence al cierre del lunes»
- **C4** · Dado dos instrumentos de prueba, `A` (clase `indice`, luego `oro`, luego `plata`) y `B` (clase `forex`), cada
  uno con la vela de señal el jueves 2024-03-07 (`21:00Z`) con la señal de prueba y la vela de llenado el viernes
  2024-03-08 (`21:00Z`), y `riesgoMaxFinDeSemanaPct` = 1,5 · Cuando el motor simula · Entonces en las tres variantes
  `rechazadas` es exactamente `[{ activo: 'A', tiempoCierreUtc: '2024-03-07T21:00:00Z', motivo: 'viernes' }]`, `A` no
  tiene operación ni abierta, y `B` se llena con `llenado` = `'2024-03-08T21:00:00Z'` a 100 (si la orden de `A` se
  hubiera colocado, `B` quedaría rechazada con `fin_de_semana_riesgo`: 0,9 % + 0,9 % = 1,8 % > 1,5 %)
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C4 · la señal del jueves no se coloca»
- **C5** · Dado un instrumento de prueba de clase `indice` · Cuando el motor simula tres escenarios con la señal de
  prueba en la primera vela: (a) vela de señal el jueves 2024-03-28 (`21:00Z`) y vela de llenado el lunes 2024-04-01
  (`21:00Z`), sin vela del viernes 2024-03-29; (b) velas de 4h, la de señal `'2024-03-08T08:00:00Z'` y la de llenado
  `'2024-03-08T12:00:00Z'`; (c) velas de 4h, la de señal `'2024-03-07T12:00:00Z'` y la de llenado
  `'2024-03-07T16:00:00Z'` · Entonces (a) se llena con `llenado` = `'2024-04-01T21:00:00Z'` a 100 y `rechazadas` vacía;
  (b) no hay operación ni abierta y `rechazadas` es exactamente `[{ activo: <id>, tiempoCierreUtc:
  '2024-03-08T08:00:00Z', motivo: 'viernes' }]`; (c) se llena con `llenado` = `'2024-03-07T16:00:00Z'` a 100 y
  `rechazadas` vacía (el freno mira la vela de llenado, no el día de la señal)
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C5 · el freno mira la vela de llenado»
- **C6** · Dado dos instrumentos de prueba, `A` (clase `indice`) y `B` (clase `oro`), cada uno con la vela de señal el
  viernes 2024-03-08 (`21:00Z`) con la señal de prueba y la vela de llenado el lunes 2024-03-11 (`21:00Z`) · Cuando el
  motor simula con `riesgoMaxFinDeSemanaPct` = 1,5 y luego con 2 · Entonces con 1,5 `A` se llena el
  `'2024-03-11T21:00:00Z'` a 100 y `rechazadas` es exactamente `[{ activo: 'B', tiempoCierreUtc:
  '2024-03-08T21:00:00Z', motivo: 'fin_de_semana_riesgo' }]` (la orden de `A` cruza el fin de semana con 0,9 %);
  con 2, `A` y `B` se llenan el `'2024-03-11T21:00:00Z'` y `rechazadas` queda vacía
  · **Verifica:** `packages/radar-core/src/motor/vetos-simular.test.ts` › «C6 · la orden del viernes cuenta en el 2 % del fin de semana»
- **C7** · Dado el cambio construido · Cuando se corre `pnpm --filter radar-core test` · Entonces termina con código 0:
  pasan sin cambios `casos.test.ts` (RF-05 C29 y C30, con sus fixtures intactos), `simular.test.ts`,
  `gestion-simular.test.ts`, `portafolio.test.ts` y, de `vetos-simular.test.ts`, los casos «C7 · la señal del día previo
  a FOMC no entra», «C9 · sin llenados el viernes en índices y oro», «C10 · riesgo abierto en CFD hasta 2 %» y «C11 · el
  viernes al cierre nunca supera 2 %» de RF-07; y `git diff origin/dev...HEAD --stat -- packages/radar-core/src/motor/casos.test.ts packages/radar-core/fixtures ':(exclude).fabrica'`
  no imprime nada
  · **Verifica:** los dos comandos (regresión del motor; no hay test nuevo)
- **C8** · Dado el cambio construido · Cuando se corre
  `grep -nE "from ['\"](node|npm|jsr):|Date\.now|new Date\(\)|Math\.random|process\.env" packages/radar-core/src/motor/vetos.ts packages/radar-core/src/motor/simular.ts`
  y luego `pnpm deno:check` · Entonces el grep no imprime nada (código 1) y `pnpm deno:check` termina con código 0
  · **Verifica:** los dos comandos (RT-01 y RNF-02 no se prueban con Vitest; el grep hoy no imprime nada, medido al
    redactar con la misma expresión)

## 6. Riesgos y supuestos
- **Riesgo de datos:** ninguno. Funciones puras y tests con datos inventados; sin escrituras a la base (Supabase) ni al
  orquestador (n8n), sin red.
- **Riesgo de producto:** cambia los resultados del backtest (más señales del viernes en índices, oro y plata llegan a
  operación; la plata pierde los llenados del viernes). Tiene que entrar antes de la primera corrida, que firma el
  pre-registro (issue «Para qué»). **Hasta que entre el PR #38**, la línea «Fin de semana (RN-12)» de
  `packages/backtest/config/prereg.md` (l. 30: «sin entradas nuevas en índices y oro el viernes») dirá una cosa y el
  código otra: va a «Pendientes» del PR para que Sergio lo tenga presente antes de la corrida.
- **Nivel esperado:** **medio**, por `packages/radar-core/src/motor/vetos.ts` y `simular.ts`
  (`riesgo.reglas_proyecto` de `factory.config.json`: `packages/radar-core/src/motor/**`, excepto tests). El juicio
  puede dejarlo en medio por cambiar resultados del motor que comparte el radar. Subiría a **alto** si el diff tocara
  `packages/backtest/config/**` (pre-registro; lo excluye §3 NO) o `package.json`.
- **S1** · «Viernes» sigue siendo el día de la fecha UTC del cierre de la vela (RF-07 S1): las velas diarias cierran a
  20:00–22:00 UTC (17:00 NY, RN-19), así que coincide con el viernes de Nueva York. Fuente: RN-12, RN-19.
- **S2** · «La vela de llenado» es la vela siguiente del activo en sus propias velas (`i + 1`): RN-06 dice que la orden
  vale «hasta el próximo cierre» y §5.8 que la entrada es «en la vela siguiente». Leer solo la **fecha** de esa vela
  (nunca sus precios) es el calendario de sesiones que el radar conoce de antemano (RN-37, fuente «calendario»); no es
  mirar el futuro: RF-05 C30 cambia los precios de las velas posteriores y la señal y el llenado no cambian. Fuente:
  RN-06, RN-37, §5.8; issue «El freno mira la vela de llenado, no la de la señal».
- **S3** · «Hasta el cierre del lunes» (RN-37) = el cierre de la vela diaria del lunes, que es el cierre de la sesión de
  NY (17:00 NY, RN-19). En diario la vela siguiente a la del viernes es la del lunes (las velas no traen sábado ni
  domingo, RF-04), así que la validez de una vela de RN-06 ya lo cumple. Fuente: RN-06, RN-19, RN-37.
- **S4** · «La señal del jueves no se coloca» = se rechaza al decidir, sin orden (no cuenta en la cartera); no «se
  coloca y vence el viernes». Fuente: RF-07 y RN-37 «no se coloca».
- **S5** · El freno al llenar (`simular.ts:242`) puede quedarse como resguardo; con el freno en `decidir` ninguna orden
  de índice, oro o plata llega a una vela de viernes, así que ningún criterio lo ejercita. Fuente: recepción, archivo
  probable `simular.ts`.

## 7. Preguntas abiertas
- P1 · En 4h, una orden de la última vela del viernes vale una vela (RN-06) y vence antes del cierre del lunes; RN-37
  dice «vale hasta el cierre del lunes» pensando en el diario y la ventana única del radar (RN-41). Esta spec no alarga
  la validez (§3 NO). ¿Basta así, o en 4h la orden del viernes debe vivir hasta el cierre diario del lunes? ·
  **Bloquea:** no · **Se resuelve con:** Spec §5.1 RN-05 y RN-06, §5.7 RN-37 y RN-41
- P2 · Feriados: con S2, la señal del jueves antes de un viernes sin sesión (p. ej. Viernes Santo) se coloca y se llena
  el lunes (C5 a), y la del viernes antes de un lunes sin sesión vale hasta el cierre de la sesión siguiente (martes).
  Es la lectura «el freno mira la vela de llenado» del issue; ¿la confirmas? · **Bloquea:** no · **Se resuelve con:**
  Spec §3.3 RF-07, §5.1 RN-12, §5.7 RN-37

## 8. Fuera de la Spec
- «SC-15» y «SC-16» son IDs del plan de respuestas (`docs/_planes/RESPUESTAS_TANDA1-20261128.md`), no de la Spec: aquí
  se construyen como RF-07, RN-12 y RN-37, que ya los traen. Nada del issue queda fuera.
