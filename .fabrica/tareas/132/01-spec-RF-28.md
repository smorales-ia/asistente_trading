BLOQUEADO: decisión de producto — ¿Con menos de 8 operaciones en el mes se puede proponer pausa por caída (DD)? RN-43 (Spec §5.7) dice que sí y RF-28 (Spec §4.3) dice que no; y ¿contra qué caída del backtest se compara el «1,5 × DD»?

# Spec · tarea 132 · RF-28 · Informe mensual, `metricas_mensuales` y regla de pausa

- **Interfaz:** IF-02 (transversal: base de datos y n8n, sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 5/10 (informe mensual y regla de pausa)

Esta spec no se puede escribir sin que Sergio decida cómo funciona la regla de pausa: es una regla de trading con un
umbral (skill `reglas-proyecto` §Producto y quién decide), y la Spec la da de dos formas que chocan. Abajo van las
cuatro preguntas juntas (FA-189), con opciones cerradas, y lo que ya quedó medido para rehacer la spec apenas respondas
en el issue (sección «Respuestas», DF-047). En una tanda esto no frena las demás RF (`referencia.md` §Tanda).

## 1. Objetivo
Cada mes, la base calcula por combinación las métricas del radar en vivo (operaciones, PF, caída, expectativa, acierto,
ignoradas que ganaron, salidas por regla dura que habrían llegado al objetivo) y, si se cumple la regla de pausa
RN-43, deja una `propuesta_pausa` que Sergio aplica o no como versión nueva de parámetros. n8n `RD-informe` pide a
Claude la narrativa y la envía por email. El informe nunca escribe en `combinaciones` ni en `parametros`.

## 2. Contexto (fuentes)
- RF-28 (Spec §4.3, línea 367): vista materializada `metricas_mensuales` por combinación con las siete métricas; regla
  de pausa RN-43 → `propuesta_pausa`; `RD-informe` → Claude `claude-sonnet-5-5` vía Batch → email. Listo cuando: el
  informe no escribe en `combinaciones` ni `parametros`; **con < 8 operaciones no propone pausa**.
- RN-43 de Spec §5.7 (línea 650): «PF del mes < 1,0 con ≥ 8 operaciones, **o** DD > 1,5 × el DD del backtest →
  `propuesta_pausa`; la aplica Sergio como versión nueva de parámetros». Fuente: `metricas_mensuales`.
- **⚠ del mapa en RN-43:** el mismo ID nombra dos reglas distintas, E5 (Spec §5.2, línea 513) y la pausa mensual
  (§5.7, línea 650); el índice §13 lo lista dos veces (líneas 1108 y 1111), igual que RN-42 (1107 y 1110). Para RF-28 el
  sentido es claro (dice «regla de pausa RN-43» y §13 línea 1111 la liga a RF-28): el choque de ID no bloquea por sí solo.
- Spec §4.2 Flujo C (mensual: `metricas_mensuales` + regla de pausa → `RD-informe` → Claude vía Batch → email → Sergio
  aplica cambios como fila nueva en `parametros`).
- Spec §6.3 (línea 713, `metricas_mensuales` materializada, `refresh` el día 1 por pg_cron) · §6.4 (línea 728,
  `refrescar_metricas()` con pg_cron `0 6 1 * *`) · §6.3 `parametros` (una versión por mes salvo emergencia, RN-43).
- Spec §9.2 (línea 904, `RD-informe`: schedule `0 7 1 * *`, lee `metricas_mensuales`, lote para Claude Batch, `Wait`,
  guarda el informe en Storage y lo encola por email) · §7.8 (Sonnet vía Batch, sin `temperature`, salida estructurada,
  texto externo solo como dato escapado) · RT-07 · RN-40 (Claude no cambia números).
- Spec §1.5 reglas 3, 9 y 10 (la regla la decide el código; parámetros una vez al mes y nunca después de una pérdida; la
  base es el cerebro, n8n solo transporta).
- ADR-016 línea 10: el fuera de muestra agrupado de E5 dio **50 operaciones** en 2019–2026 y **caída máxima 4,5 %**.
- Código medido (FA-48): no existe `metricas_mensuales`, `refrescar_metricas()` ni `propuesta_pausa` en el repo (la última
  migración es `0011_prueba_agrupada_y_rejuicio.sql`). `packages/radar-core/src/estadistica/metricas.ts`
  (`calcularMetricas`) ya calcula PF, caída máxima en % del capital (`drawdownMaxPct`), expectativa y acierto del
  backtest: lo que se mida en vivo debería usar las mismas fórmulas (Spec §1.5 regla 2). `backtests.drawdown_max_pct`
  (`0004_backtests.sql:38`) guarda la caída de cada corrida (diseño, robustez, prueba por combinación y agrupada).
- Specs hermanas: `01-spec-RF-20.md` deja a esta RF `metricas_mensuales` y `refrescar_metricas()` (su NO, línea 60: «→ RF-28,
  bloque 5»). `RD-informe` es de RF-31 y la plantilla del email «informe» de RF-29 (Spec §4.3), las dos en el bloque 4;
  sus specs aún no existen, así que esta spec no las manda al NO todavía.
- Pedido: sin adjuntos.

## 3. Preguntas para Sergio (todas bloquean; respóndelas en el issue, sección «Respuestas»)
- **P1 · Menos de 8 operaciones y caída grande.** RN-43 dice: pausa si el PF del mes es menor que 1,0 con al menos 8
  operaciones, **o** si la caída supera 1,5 veces la del backtest (la caída va aparte, sin mínimo de operaciones). RF-28 dice
  «con menos de 8 operaciones no propone pausa». Con E5 el fuera de muestra dio 50 operaciones en siete años (ADR-016):
  un mes casi nunca llega a 8, así que si manda RF-28 **la pausa no se propondría nunca**. ¿Cuál vale?
  (a) RN-43: la caída propone pausa aunque haya menos de 8 operaciones; el mínimo de 8 es solo para el PF.
  (b) RF-28: con menos de 8 operaciones no hay propuesta, tampoco por caída.
  · **Bloquea:** sí · **Se resuelve con:** Spec §5.7 RN-43 contra Spec §4.3 RF-28 «Listo cuando».
- **P2 · ¿Contra qué caída del backtest se compara el «1,5 ×»?** Una combinación tiene varias corridas guardadas, cada
  una con su caída máxima:
  (a) la corrida fuera de muestra agrupada de E5 (4,5 %: la pausa saltaría con más de 6,75 %);
  (b) la corrida fuera de muestra de esa combinación sola;
  (c) la corrida de diseño (2005–2018) de esa combinación;
  (d) la caída del Monte Carlo P95 del diseño.
  · **Bloquea:** sí · **Se resuelve con:** Spec §5.7 RN-43 («el DD del backtest», sin decir cuál) · `backtests` (Spec §6.2).
- **P3 · ¿Qué caída del radar y sobre qué?** (a) por combinación y solo dentro del mes; (b) por combinación, desde el
  máximo de capital de esa combinación; (c) de toda la cuenta, desde el máximo de capital (la que ya calcula la Edge
  Function `semana` en `parametros_semana.drawdown_pct`, Flujo A). Y el PF del mes: ¿por combinación (como la vista de
  RF-28) o de todo el radar? Si la pausa es de todo el radar, ¿la `propuesta_pausa` va una sola vez y no por fila?
  · **Bloquea:** sí · **Se resuelve con:** Spec §4.3 RF-28 («por combinación») y §5.7 RN-43 («PF del mes», «DD»), §4.2 Flujo A.
- **P4 · Cómo se cuentan dos métricas que imaginan «lo que habría pasado».** La Spec no lo define y en vivo solo llegan
  de TradingView el máximo, el mínimo y el cierre de cada vela (RF-30: el JSON no trae apertura, así que si una vela toca
  stop y objetivo el mismo día no se sabe cuál fue primero). Propuesta cerrada:
  - «Ignorada que ganó» = una señal `ignorada` cuya entrada (buy-stop o sell-stop) se tocó con las velas siguientes y,
    después, el precio llegó al objetivo 2R antes que al stop, dentro de 25 días (RN-32); si la misma vela toca stop y
    objetivo, cuenta como stop.
  - «Salida por regla dura que habría llegado al objetivo» = una posición cerrada por `t15`, `t25` o `ema50` en la que,
    después del cierre y dentro de los 25 días desde la entrada, el precio tocó el objetivo antes que el stop (mismo
    desempate).
  ¿Vale así, o prefieres otra definición (por ejemplo, sin el límite de 25 días)?
  · **Bloquea:** sí · **Se resuelve con:** Spec §4.3 RF-28 (nombra las dos métricas sin definirlas), §5.6 RN-32.

## 4. Lo que ya está claro (para rehacer la spec con tus respuestas)
No depende de las preguntas y entrará tal cual en la spec rehecha:
- Migración nueva (la siguiente correlativa tras las del bloque 4; hoy `0012`…`0016` están tomadas por RF-20, RF-25, RF-26,
  RF-22 y RF-24) con la vista materializada `metricas_mensuales` (una fila por combinación y mes, en UTC), lectura para
  dueño y lector como las demás tablas del radar (Spec §6.1), `refrescar_metricas()` `security definer` con
  `set search_path = ''` y su job de pg_cron `0 6 1 * *` (Spec §6.4), y su pgTAP.
- La propuesta de pausa la calcula Postgres en la vista con la regla que decidas (Spec §1.5 regla 10); n8n solo la lee.
- El rol que usa `RD-informe` solo lee: sin `insert`/`update`/`delete` en `combinaciones` ni en `parametros` (RF-28
  «sin permisos»), probado con pgTAP.
- Lo que va a Claude es solo el JSON de la vista, como dato escapado; Claude escribe la narrativa y no cambia ningún
  número (Spec §7.8, RN-40); el prompt del informe se guarda versionado en `prompts`.
- Ningún test llama a Claude, n8n, Resend ni a un proyecto remoto (RT-08, skill `plataforma-automatizacion`).
- Riesgo esperado: **alto** por `supabase/migrations/**` (contrato de riesgo, `riesgo.reglas_proyecto`, skill
  `plataforma-datos`). Al llegar a `dev`, la migración queda aplicada en `iapro-dev` con un cron mensual que reescribe la
  vista; no borra datos de tablas. Ninguna escritura a n8n-prd ni a prd (no existe, ADR-004). Lo mergea Sergio.

## 5. Fuera de la Spec
- La Spec no dice cómo queda una combinación «en pausa» cuando Sergio acepta la propuesta: RN-43 dice «como versión nueva
  de parámetros», pero `parametros.contenido` no tiene una clave fijada para eso y `detectar` (RF-23) no la lee. Si la
  pausa debe frenar las señales, falta escribir dónde se guarda y quién la lee.
- El ID RN-43 nombra dos reglas (E5 y la pausa), y RN-42 también (E4 y el sesgo macro): conviene que la Spec deje un ID
  distinto para cada una en su próxima versión.
