> **Radar de Oportunidades · Especificación del Proyecto** · **v1.2.15** · 1-ene-2027
>
> **Fuente única.** Este es el único documento normativo del producto. Lo que aquí no está, no se construye; lo que
> aquí choca con otro archivo de la carpeta, manda este documento. Se escribió a partir de `chat_inicio.txt`,
> `plan-backtest-v2.md`, `stack-backtest.md`, `stack-radar.md`, `radar-oportunidades-blueprint-v2.1.html`,
> `revision-expertos.html`, `decisiones-del-equipo.html` y `asi-funciona-el-radar.html` (13-nov-2026), y de la
> Software Factory tal como está en `smorales-ia/if-ejecutiva` (v1.0.0 del manifiesto, 16-nov-2026).
> **Cómo se lee:** por el mapa (`docs/brain/spec-mapa.md`), nunca entera. Las citas son `Spec §x.y` o el ID
> (`RF-07`, `RN-12`), sin número de versión.
> **Identificadores** (RF · RN · RNF · RT · D · IF) **no se renumeran**. Un ID retirado se marca ⛔ y se conserva.
> **Idioma:** español. Lo que lee Sergio (PR, dudas, cierres) va en español de Chile simple.

---

## Historial de versiones

| Versión | Fecha | Cambio |
|---|---|---|
| 1.0.0 | 17-nov-2026 | Primera versión. Reemplaza al plan de backtest v2 y a los dos archivos de stack como fuente normativa; estos pasan a `docs/_fuentes/` como respaldo histórico una vez aprobada esta Spec (§15 D-00). |
| 1.0.1 | 17-nov-2026 | Ambientes alineados con la realidad de Supabase y de la fábrica: **dev → qa → prd** (DE-06, D-10 resuelto); proyectos Supabase reales `iapro-dev` e `iapro-qa` (org `iapro`); prd se crea solo al pasar a producción, en una org Pro aparte; Doppler workplace `iapro`, proyecto `iapro`, configs `dev`/`qa`/`prd`; token `fabrica-iapro-dev-qa`. `supabase-prd.yml` pasa a `supabase-deploy.yml` (aplica a dev, qa y prd al llegar a `dev`, `qa` y `main`). §16.1 con los refs reales. Sin cambios en reglas de trading (RN) ni requisitos (RF): RF-39 solo cambia el nombre del workflow y los environments. |
| 1.1.0 | 25-nov-2026 | Respuestas de Sergio al cuestionario del 25-nov-2026 (`docs/_planes/ASESORIA_PROYECTO-CASI-SOLO-20261125.md`): Spec aprobada y fuentes archivadas (D-00 ✅); sesgo macro desde FRED (D-01 ✅, descarga verificada); índices diarios desde **Yahoo** porque Stooq bloquea la descarga automática (D-11 ✅); RF-01 contra una referencia independiente con las fórmulas de Pine (la comparación con TradingView pasa a RF-30); RF-05 con casos construidos de resultado conocido en vez de revisión a mano; IF-01 sin v0 (DE-07, D-12 para IF-02); la firma del pre-registro es el merge de la Tanda 1 y la decisión por combinación la aplica el código con los criterios pre-registrados (RF-02, RF-16, RF-18); Vercel Hobby (D-05 ✅); TradingView solo tras la Puerta 1 (D-04 ✅); fábrica 1.1.0 instalada desde `smorales-ia/fabrica` con la llave de la Tanda 1 (§16.3). Ninguna regla de trading (RN) cambia. |
| 1.2.0 | 5-dic-2026 | Decisión de Sergio del 5-dic-2026 sobre el viernes (pregunta 1 del pre-registro, opción A; `docs/_planes/RESPUESTAS_TANDA1-20261128.md` fila «RF-07 · P1»): en índices, oro y plata el viernes no hay **llenados**; la señal del jueves no se coloca y la del viernes se coloca el domingo 20:00–21:00 con validez hasta el cierre del lunes. La plata se suma al freno, igual que el oro (decisión de Sergio del mismo día, SC-16). Se alinean RF-07, RN-12, RN-37 y su fila de §13, que antes chocaban (RN-12 vetaba la señal del viernes y RN-37 la colocaba el domingo). El resto de RN-12 (2 % cruzando el fin de semana, reducción del 50 % en Fase 3) no cambia. |
| 1.2.1 | 8-dic-2026 | Decisión de Sergio del 8-dic-2026: «el proyecto del radar de oportunidades, solo tendrá dev y prd. qa no tendrá. para evitar pagar en supabase y en otra herramienta.» Ambientes **dev → prd**, sin qa (DE-06, `docs/brain/decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md`): `iapro-qa` queda sin uso, Doppler sin config `qa`, GitHub sin rama ni environment `qa`; un cambio pasa de `dev` a `main` con un solo PR. Se alinean §2.1, DE-06, el árbol de §2.5, RF-39 (solo los environments), §12.1, §12.2, §12.4, D-10 y §16.1 (`ramas_promocion: ["main"]`, Sentry solo `production`). Sin cambios en reglas de trading (RN) ni en otros requisitos. |
| 1.2.2 | 21-dic-2026 | **Supuesto** escrito al bajar los eventos macro desde el PC (RF-04 S4; sin decisión de Sergio todavía): en `events/fomc.csv` una reunión del FOMC **cancelada** no da fila, y una **no programada** (de emergencia) sí, etiquetada «FOMC (no programada)». Razón: el veto de RN-13 tapa las 24 h previas a un anuncio del Fed, y el día de una reunión que no se hizo no tuvo anuncio; vetarlo sacaría del backtest un día operable. Solo afecta marzo de 2020 (la del 17-18 se canceló y se reemplazó por dos acciones de emergencia): 2020 queda en 9 filas. Las canceladas quedan nombradas en el log, no desaparecen. Sin cambios en reglas de trading (RN) ni en otros requisitos. |
| 1.2.3 | 23-dic-2026 | Decisión de Sergio del 23-dic-2026: **E4 · Continuación tras pausa de volatilidad** (RN-42, §5.2), con su hipótesis escrita antes de la primera corrida ([ADR-010](../brain/decisiones/ADR-010-e4-continuacion-tras-pausa-de-volatilidad.md)). Fila agregada al historial en la v1.2.5: el cambio ya estaba en el cuerpo. |
| 1.2.4 | 23-dic-2026 | Decisión de Sergio del 23-dic-2026: **E2 sin filtro de extensión** (RN-21, §5.2): medía contra la EMA20 de las mismas velas cuya cima se rompe; lo anti-persecución lo cumplen el stop anclado al nivel roto y el tope de RN-07. Pre-registro firmado de nuevo. Fila agregada al historial en la v1.2.5. |
| 1.2.5 | 24-dic-2026 | Decisión de Sergio del 24-dic-2026, tras quedar las cuatro estrategias descartadas en el diseño (E2 con 437 operaciones y +0,0915R, bajo los umbrales): **E5 · Nuevo máximo o mínimo de 52 semanas** (RN-43, §5.2), una sola condición, hipótesis de anclaje al máximo anual escrita antes de la primera corrida y parámetros de la literatura ([ADR-012](../brain/decisiones/ADR-012-e5-nuevo-maximo-de-52-semanas.md)). Pre-registro firmado de nuevo. Sin cambios en otras RN. |
| 1.2.6 | 24-dic-2026 | Decisión de Sergio del 24-dic-2026, con las cinco estrategias descartadas en el diseño y E5 a un 3 % del umbral (PF 1,26; +0,176R; la única con ventaja distinguible del azar): **puerta abierta de E5 al fuera de muestra** (RN-44, §5.5), con la regla de decisión escrita antes de abrir 2019–2026 y RN-29 como único juez; y **re-firma declarada del pre-registro** (RN-25, §6.4 `refirmar_preregistro`), porque la firma única de la Tanda 1 impedía que cualquier estrategia posterior llegara al bloque prueba ([ADR-013](../brain/decisiones/ADR-013-puerta-abierta-e5-y-refirma-declarada.md)). |
| 1.2.7 | 24-dic-2026 | La corrida 51614496930 juzgó el fuera de muestra de E5 **combinación por combinación** con el mínimo de 50 operaciones (entre las cuatro sumaron 50: ninguna podía pasar por muestra, ganara o perdiera), cuando RN-29 dice «agrupadas por estrategia»: defecto de implementación, no regla. **RN-29 precisado**: el bloque prueba corre una corrida agrupada por estrategia, la única que RN-29 juzga; las corridas por combinación informan el PF por activo (RN-30). **RN-25**: la re-firma declarada admite, solo con `rejuzga_fuera_de_muestra: true` declarado, reemplazar un pre-registro con el fuera de muestra corrido, para re-juzgar las mismas operaciones; decisión de Sergio del 24-dic-2026, única vez ([ADR-014](../brain/decisiones/ADR-014-fuera-de-muestra-agrupado-y-rejuicio-de-e5.md)). |
| 1.2.8 | 24-dic-2026 | Decisión de Sergio del 24-dic-2026, con el fuera de muestra de E5 ya juzgado (Puerta 1: sí) y E2 descartada en el diseño (437 operaciones, +0,0915R): **puerta abierta de E2 al fuera de muestra, para compararla con E5** (RN-44, §5.5). RN-44 pasa de una estrategia a una **lista declarada** (`excepciones.puerta_abierta.estrategias`), con la regla de E2 escrita antes de mirar un dato de 2019–2026: entra tal cual, con todas sus combinaciones de PF ≥ 1,0 (nunca una selección a mano), RN-29 agrupado como único juez, y si no pasa queda descartada con el fuera de muestra gastado. Riesgo aceptado por escrito: dos estrategias juzgadas fuera de muestra (≈ 6 % de falso positivo conjunto) y el veredicto de E5 pierde algo de fuerza. E5 no se re-juzga. **Re-firma declarada** (RN-25) con `rejuzga_fuera_de_muestra: true` solo porque el vigente ya corrió su fuera de muestra ([ADR-015](../brain/decisiones/ADR-015-puerta-abierta-e2-comparada-con-e5.md)). |
| 1.2.9 | 24-dic-2026 | Decisiones de Sergio del 24-dic-2026 tras la Puerta 1 (issue 130: E5 aprobada fuera de muestra; E2 no llegó): **da el vamos a la Tanda 2 con E5** y aprueba tres mejoras. Queda escrito, antes de correr nada: **§3.6 nueva** (resultado de la Puerta 1 y qué condiciona a cada combinación activa); el texto del issue de la Tanda 2 nombra a E5 (§16.4); RN-11, RN-32 y el Flujo D nombran a E5 en el cierre contra la EMA50, como ya decía RN-43 y hace el motor; **D-12** queda con supuesto (la fábrica construye IF-02 directo); pendientes nuevos **D-13** (BTC 4h en el radar), **D-14** (costo real del bróker y oro sin financiación), **D-15** (universo ampliado de E5, solo en papel) y **D-16** (E6 de cambio de mes en índices). **No cambia ninguna regla de trading, parámetro ni criterio: el pre-registro no se toca y no hay corrida** ([ADR-016](../brain/decisiones/ADR-016-despues-de-la-puerta-1.md)). |
| 1.2.10 | 24-dic-2026 | **Dos números de regla estaban repetidos.** RN-42 y RN-43 nombraban a la vez una estrategia (E4 desde la v1.2.3, E5 desde la v1.2.5) y una validación del radar de §5.7 (sesgo macro como etiqueta y pausa determinista mensual); lo marcó la recepción de la Tanda 2 (issue 132). Las estrategias conservan su número, porque ya está en el pre-registro firmado, en el código y en las migraciones; las dos validaciones del radar, que todavía no tienen código, pasan a **RN-45** (sesgo macro) y **RN-46** (pausa mensual). No cambia el contenido de ninguna regla ni el pre-registro. |
| 1.2.11 | 24-dic-2026 | Decisiones de Sergio del 24-dic-2026 sobre las preguntas pendientes, con la respuesta del equipo: **D-12 a D-16 resueltos** (§15): IF-02 la construye la fábrica directo; BTC 4h se construye y se vigila solo en papel; el costo se mide en demo y no se abre otro bróker; los cuatro activos no vistos entran solo en papel y solo en diario, como tarea posterior a la detección de la Tanda 2 y sin tocar el tope de posiciones; **E6 no se corre ahora**. **RN-47 nueva** (§5.5): todo intento posterior a E5 exige ≥ 250 operaciones fuera de muestra y, si solo compra en activos que suben, ganarle a entrar en fechas al azar; ninguno antes de la Puerta 2. §3.6 deja escrito que E1 a E4 quedan cerradas, que el PF por activo que manda es el de la combinación sola y que el fuera de muestra por activo informa y no juzga. RF-18, RF-03 y §7.1 recogen SC-01, SC-02 y SC-24 (issues 49 y 43), que ya estaban construidos. No toca `packages/backtest/config/**`: no hay re-firma ni corrida ([ADR-016](../brain/decisiones/ADR-016-despues-de-la-puerta-1.md)). |
| 1.2.12 | 25-dic-2026 | Decisiones de Sergio del 25-dic-2026 sobre la fase «solo specs» de la Tanda 2 (issue 132), con la respuesta del equipo: **§4.6 nueva**, con las dos specs bloqueadas (RF-28 y RF-39) y las 96 preguntas respondidas una por una. Cambia la letra de: **RN-46** (la pausa es por combinación; la caída se mide desde el máximo de la combinación contra 1,5 veces la de su corrida de diseño y propone pausa sin mínimo de operaciones; la propuesta solo informa) y RF-28; **RN-34** (todo evento de alto impacto veta todos los activos; solo FOMC, CPI y NFP son «alto»); §6.3 (errata: el stop solo sube en largo y baja en corto; motivo de cierre `no_llenada`; latido con todo aviso; `emergencia` en `parametros`; cómo se guarda el aviso en `eventos_webhook`); §6.2 (`clase`, `stop_tope_pct` y `paso_unidad` en `activos`); §6.4 (`mover_stop` sin tabla `violaciones`; sexto dato de `cerrar_posicion`); RF-23, RF-26, RF-30, RF-33, RF-34 y RF-36; §7.6; §8.3; §9.2 (horario del watchdog); §12.3; y **D-13** (gráfico y vigencia de la señal de BTC 4h). La referencia de `parametros` a la pausa pasa de RN-43 a RN-46 (quedó sin corregir en la v1.2.10). **La construcción de la tanda partió antes, con los supuestos de sus specs**: lo que estas respuestas cambian entra por la reparación de los bloques 5 y 9 y por ajustes posteriores ([ADR-017](../brain/decisiones/ADR-017-respuestas-de-la-tanda-2-despues-de-partir.md)). No toca ninguna regla del backtest ni `packages/backtest/config/**`: no hay re-firma ni corrida. |
| 1.2.13 | 25-dic-2026 | Decisión de Sergio del 25-dic-2026, con la Tanda 2 ya en `dev`: lo que §4.6 cambia y RF-28 entran en **una tercera tanda de la fábrica** («Tanda: Ajustes del Radar»), no como tareas sueltas. **§4.7 nueva** (alcance, reglas y bloques de la Tanda 3) y su texto de issue en §16.4. La regla «una RF por tarea» suma esta tanda a sus excepciones (§16.2). No cambia ninguna regla de trading, parámetro ni criterio |
| 1.2.14 | 29-dic-2026 | Decisión de Sergio del 29-dic-2026, antes de construir el bloque 4 de la Tanda 3, con la respuesta de tres revisiones independientes sobre RF-28: **el umbral de la pausa se acota al rango 3 %–8 % del capital** (RN-46), porque por debajo de 3 % lo dispara el ruido de dos o tres pérdidas seguidas y por encima de 8 % la escalera de RN-02 ya frenó la cuenta (6 % sin entradas, 10 % revisión). RN-46 suma además **cómo se mide la caída en vivo** (misma función y mismo capital base que la corrida de diseño; acumulada desde la primera operación cerrada de la combinación; **no se reinicia** con cada versión mensual de parámetros; estados `sin_datos` y `insuficiente` en vez de «0,0 %»; sin propuesta cuando falta la fila de diseño, y el informe lo dice). §4.6 deja escrito el marco: la rama del PF mensual es inalcanzable con este ritmo, RN-46 es un piso de seguridad y no un monitor, las dos cifras contrafactuales son cotas inferiores y las velas con señal quedan fuera de su cálculo. **Queda pendiente** si la vara se escala por la raíz de las operaciones. No toca `packages/backtest/config/**`: no hay re-firma ni corrida |
| 1.2.15 | 1-ene-2027 | Decisiones de Sergio del 1-ene-2027 sobre los issues 144 y 145 y la lectura del rango ejecutable, con la respuesta de un equipo de tres revisiones (método, Spec contra código y riesgo). **Aclaraciones que dejan la Spec igual a lo que el código ya hace:** (1) RN-26 cuenta las corridas con una fórmula (estrategias × combinaciones con datos; S&P y Nasdaq solo en diario, decisión de la tarea 29; hoy 5 × 8 = 40 en `base`) en vez de «3 × 5 × 2 = 30», y gestión, veto y sesgo pasan de «× 3» a «× estrategias» (issue 144; el bloque sesgo hoy no arma corridas en el código, y eso queda como está); (2) RN-24 y §3.6: el fuera de muestra de BTC va de 2022-01-01 a 2026-11-01, el día siguiente al fin de su diseño, como corrió la Puerta 1 del 24-dic-2026 (la regla está en el código desde el 28-nov-2026; diseño y prueba nunca se solapan; issue 145, SE-11); (3) RN-03 y RN-38: el rango 0,7–1,1 % se lee como 70 %–110 % del riesgo del escalón vigente de RN-02 (supuesto S6 del código, SE-08). **No cambia ninguna regla de trading, parámetro ni criterio; `prereg.md` no se toca (su firma queda igual) y no hay corrida.** |

## Qué cambió frente a los archivos de origen

Las decisiones de los archivos de origen se respetan salvo donde la Software Factory o el mandato del proyecto (usar
n8n y Supabase, stack base de la fábrica, dos tandas, producto independiente de la fábrica) obligaban a otra cosa.
Cada cambio tiene su decisión en §2.3 con quién la propuso y por qué.

| Tema | Archivos de origen | Esta Spec | Decisión |
|---|---|---|---|
| Lenguaje del backtest | Python 3.14 + NumPy (motor propio) | **TypeScript** en `packages/radar-core` (motor propio, mismas ~400 líneas); una sola implementación para backtest y radar | §2.3 DE-02 |
| Repositorio | Monorepo `radar/` (plan: repo propio `radar-backtest`) | Monorepo **esta carpeta** (`asistente_trading`), con el backtest como paquete | §2.3 DE-01 |
| n8n | «No en v1» (stack-radar) · «delgado» (expertos) | **Sí en v1**, como orquestador que **solo transporta y avisa**; nunca en el camino crítico de detección | §2.3 DE-04 |
| Cuándo se usa Supabase | «Hasta la Puerta 1 basta `summary.csv`» | **Desde la Tanda 1**: `backtests` y `combinaciones` se escriben en cada corrida; el CSV sigue existiendo en `results/` | §2.3 DE-03 |
| Índices | `^GSPC` de Yahoo (plan) · `^SPX` de Stooq (stack) | `^GSPC`/`^NDX`/`^GDAXI` de **Yahoo** (v1.1.0: Stooq bloquea la descarga automática); plata desde Dukascopy | §7.1 · D-11 |
| Sesgo macro | Sin fuente de datos | FRED sin clave (`DTWEXBGS`, `DGS10`), resuelto el 25-nov-2026 | §15 D-01 ✅ |
| Tasas de financiación | Escritas a mano | Parámetro versionado con fecha de revisión y regla de actualización mensual | RN-17 |
| UI | Next.js «después de la semana 8» | La consola del backtest (IF-01) va en la Tanda 1 y la construye **la fábrica directo desde §8** (v1.1.0, sin v0); para IF-02, v0.dev o la fábrica según D-12 | §8 · DE-07 |
| Versiones del toolchain | Node 26 · TS 7 · Vitest 5 · Next 16.3 | **Las de la fábrica**: Node 22 · pnpm 9.15 · TS 5.7 · Vitest 4 · Next 16.2 (se suben cuando la fábrica suba) | §2.2 |

---

# 1. Visión, alcance, puertas y expectativas

## 1.1 Qué es el producto

Un sistema personal de **swing trading en gráfico diario** que (1) demuestra con un backtest honesto si una
estrategia de reglas fijas tiene ventaja neta de costos fuera de muestra y (2), solo si la tiene, vigila los activos
aprobados, dispara una señal al cierre diario cuando la estrategia se cumple, valida el riesgo con código, avisa por
email y push, registra todo en un journal y deja la decisión y la ejecución a la persona, con una orden bracket en
el broker. **El sistema nunca opera solo.**

Dos entregas, cada una construida por la Software Factory como una **tanda** (un issue, un PR, bloques por
dependencia; ADR-041 de la fábrica):

| Tanda | Qué construye | Interfaz | Capítulo |
|---|---|---|---|
| **Tanda 1 · Backtest** | Harness de backtest en TypeScript, datos gratuitos reproducibles, motor con costos y financiación, matriz de corridas, criterios de aprobación, registro en Supabase, fixtures y la **consola de backtest** (IF-01) | IF-01 | §3 |
| **Tanda 2 · Radar** | Ingesta del webhook de TradingView, detección con el mismo `radar-core` del backtest, guardián de reglas duras, journal, notificaciones por n8n, Pine v6 de alerta, Claude redactor y el **dashboard del radar** (IF-02) | IF-02 | §4 |

La Tanda 2 **no se inicia** si la Tanda 1 no deja al menos una combinación `activa` en `combinaciones` (Puerta 1).

## 1.2 Alcance

| Dentro (v1) | Fuera (v2 o después) |
|---|---|
| 5 activos: S&P 500, Nasdaq 100, oro, EUR/USD (condicional), BTC (solo largos, spot) · 4 no vistos: DAX, USD/JPY, ETH, plata | API del broker; ejecución automática |
| 3 estrategias en backtest (E1, E2, E3); en vivo solo las aprobadas | Score de peligro del guardián (Fase 3); G2–G7 se backtestean después |
| Diario como timeframe principal; 4h se backtestea y gana solo por regla numérica (RN-05) | Telegram (v2), WhatsApp (v3) |
| Broker OANDA Global Markets (CFD) vinculado a TradingView; Pine v6 solo para la alerta | Otros brokers; micro futuros |
| Supabase (datos, auth, Edge Functions, pg_cron, Storage) · n8n (transporta y avisa) · Next.js (UI) | Multiusuario con roles distintos (la base queda preparada: RLS por usuario) |
| Claude redacta después de que la señal existe; nunca decide | Claude como motor de score |

## 1.3 Puertas

| Puerta | Cuándo | Condición | Si no se cumple |
|---|---|---|---|
| **Puerta 0** | Antes de la Tanda 1 | Cuentas y accesos de la Fase 0 listos (§16.3). El pre-registro se firma con el merge de la Tanda 1, antes de cualquier corrida (RF-02) | La fábrica no arranca la tanda |
| **Puerta 1** | Fin de la Tanda 1 | ≥ 1 estrategia aprobada fuera de muestra en ≥ 3 de 5 activos (RN-30) | Cierre del proyecto; costo ≈ un mes de TradingView. La Tanda 2 no se construye |
| **Puerta 2** | Semana 8 (papel) | ≥ 15 señales en papel o 4 meses, lo primero; ≥ 80 % atendidas en ventana; coincidencia Pine vs radar-core ≥ 90 %; ≤ 2,5 h/día | Más papel y cambio de activos; nunca capital |
| **Puerta 3** | Mes 5 | ≥ 30 operaciones reales, DD < 10 %, ignoradas < 20 %, slippage ≤ 0,1R, adherencia ≥ 90 % | DD > 10 % o ignoradas > 30 % → pausa de un mes. Seis meses sin pasar una puerta → parar |

## 1.4 Expectativa escrita

Resultado base del backtest: **0 o 1 estrategias aprueban**. Resultado esperado a 6 meses con capital real:
**−8 % a +5 %** con 30–60 operaciones, estadísticamente indistinguible de cero. El éxito a 6 meses se mide por
**proceso** (adherencia, coincidencia con el backtest, horas invertidas), no por P&L. Tope de gasto: US$30–80/mes.

## 1.5 Reglas del proyecto que ninguna tarea cambia

1. Primero demostrar la ventaja, después construir (Puerta 1 antes de la Tanda 2).
2. Lo que se opera es exactamente lo que se backtesteó: **un solo código** (`radar-core`) para backtest y radar, y Pine
   verificado contra sus fixtures (RNF-01).
3. La señal la decide código determinista. Claude redacta después y no puede cambiar ningún número (RN-40).
4. El sistema avisa y propone; nunca ejecuta. Stop y objetivo viven en el broker desde el primer segundo.
5. Riesgo 1 % por operación con escalera por drawdown; 3 posiciones, 1 por clúster, ≤ 2 % cruzando fin de semana;
   tamaño emitido solo si es ejecutable (0,7–1,1 %).
6. Nada interactivo, gratuito o nuevo en el camino crítico (MCP de TradingView, Flickflow y tareas programadas de
   Claude Code quedan para lo que no importa si falla).
7. Toda señal, ejecutada, ignorada o rechazada, queda en el journal con motivo.
8. Las reglas del guardián se backtestean como las de entrada; en v1 solo las duras. El stop solo se mueve a favor.
9. Los parámetros son una tabla versionada; se cambian una vez al mes con el informe, nunca después de una pérdida.
10. La base de datos es el cerebro; **n8n solo transporta y avisa**; la UI solo muestra y captura.

---

# 2. Arquitectura y stack

## 2.1 Principios heredados de la Software Factory

Este proyecto se construye con la Software Factory de `smorales-ia/if-ejecutiva` (ADR-007, ADR-028, ADR-039 de ese
repositorio) y hereda sus principios de arquitectura, traducidos a sus plataformas:

| Principio de la fábrica | En VProperty | En este proyecto |
|---|---|---|
| La base es el cerebro: estados, reglas y transiciones viven en la base; el servidor revalida | Airtable (AT01/AT08, triggers) | **Supabase/Postgres**: máquina de estados de `senales` y `posiciones` en RPC `security definer` y triggers; `clasificar_backtest()` en SQL |
| El orquestador solo transporta | Make → n8n | **n8n**: email, push, Telegram (v2), calendario macro, watchdog, error workflow. Nunca decide una señal |
| Cero lógica de negocio en la UI | Next.js muestra y captura | Igual. Las acciones del dashboard van por RPC; nunca `UPDATE` directo desde el cliente |
| Tokens y escrituras solo en el servidor | Route Handlers | Server Components + RPC con la clave `publishable` bajo RLS; la `secret`/service role solo en Edge Functions, n8n y GitHub Actions |
| Secretos en un gestor | Doppler | **Doppler** (workplace `iapro`, proyecto `iapro`, configs `dev` y `prd`) |
| Errores a un recolector | Sentry | **Sentry** (proyecto propio) |
| Ambientes separados con los mismos IDs | dev → qa → prd | **dev → prd**, sin qa (v1.2.1, DE-06): Supabase `iapro-dev` y prd (se crea al pasar a producción); n8n `radar-n8n-pruebas` y `radar-n8n-prd` (§12) |
| Spec única leída por el mapa; brain; ADR | `docs/_md/VProperty_…` | `docs/_md/Radar_Especificacion_Proyecto_v*.md` · `docs/brain/` propio (§16) |

## 2.2 Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba)

| Capa | Elección | Versión | Nota |
|---|---|---|---|
| Lenguaje | TypeScript | 5.7.3 | Único lenguaje del producto (DE-02). Sin Python |
| Runtime | Node | 22 LTS (`.nvmrc` = `22`) | El PC de Sergio, el CI (`ubuntu-24.04`) y la nube corren 22 |
| Gestor | pnpm workspaces | 9.15.9 | `pnpm-workspace.yaml` con `packages/*`, `apps/*`, `supabase/functions` (solo para tipos) |
| Tests | Vitest | 4.1.x | Co-ubicados (`*.test.ts`), sin carpetas `tests/`; `node --test` para los `*.check.mjs` de la fábrica |
| Núcleo | `packages/radar-core` | — | TS puro, **cero dependencias**, imports relativos con extensión `.ts`; lo importan el harness, las Edge Functions (Deno) y el dashboard. El CI corre `deno check` sobre `src/mod.ts` |
| Backtest | `packages/backtest` | — | CLI Node (`pnpm backtest <orden>`): descarga, construye velas, corre la matriz, calcula métricas, escribe Supabase y exporta fixtures. Usa `radar-core` |
| Datos | Supabase | CLI 3.2.0 (fijada en `package.json`, script `pnpm supabase`; se sube a propósito, nunca `latest`) | Postgres + Auth (magic link) + Storage + Edge Functions (Deno) + pg_cron + pg_net + Vault + Realtime (canales privados) |
| Orquestación | n8n Community autoalojado en Railway | tag exacto en `infra/n8n/*/Dockerfile` (misma receta que la fábrica; nunca `latest`) | Workflows en `n8n/workflows/{pruebas,prd}/*.json`, aplicados por GitHub Actions (§9) |
| UI | Next.js App Router · React 19 · Tailwind CSS v4 · shadcn/ui sobre `@base-ui/react` · lucide-react · react-hook-form + zod 4 · sonner | Next 16.2.x · React 19.2 | IF-01 construida por la fábrica desde §8 (DE-07); IF-02 según D-12. **Nunca Radix** |
| Hosting UI | Vercel Hobby | — | Gratis, nativo de v0/Next. Alternativa: Railway (D-05) |
| Hosting n8n | Railway | — | Un proyecto por ambiente, con Postgres y volumen propios |
| Secretos | Doppler | — | La nube de la fábrica solo ve `dev` |
| Errores | Sentry | plan Developer | Servidor (`@sentry/nextjs`) y Edge Functions (`npm:@sentry/deno`) |
| Alerta en vivo | TradingView · Pine Script v6 | — | `strategy()` con `alert()` y `str.format()`; una alerta por activo; webhook → Edge Function `ingest` |
| Broker | OANDA Global Markets (BVI), cuenta USD vinculada a TradingView | — | Demo desde la Puerta 0; real desde el mes 4 |
| Email · push | Resend (dominio propio) · Pushover | — | Desde n8n |
| IA | Claude API: `claude-haiku-5-5` (redactor) · `claude-sonnet-5-5` vía Batch (informe mensual) | SDK TS 1.8.x | `effort: "low"`, salida estructurada; sin `temperature` |
| Datos de mercado | Yahoo · Dukascopy · Binance · Bitstamp · FRED · Fed · BLS (gratis) | — | §7.1 |

## 2.3 Decisiones del equipo (DE-xx)

Equipo: arquitecto de la fábrica, cuant (estrategias y backtest), arquitecto de datos y automatización
(Supabase · n8n), diseño de interfaz (v0.dev), operación y portabilidad, riesgo y seguridad. Cada decisión lleva quién
la propuso, por qué y qué se pierde.

| ID | Decisión | Propuso | Por qué | Qué se pierde / mitigación |
|---|---|---|---|---|
| **DE-01** | **Un solo repositorio, esta carpeta** (`C:\proyectos\GitHub\asistente_trading` ↔ `smorales-ia/asistente_trading`, privado). Monorepo pnpm con `packages/`, `apps/`, `supabase/`, `n8n/`, `pine/`, `docs/` | Fábrica · Operación | La fábrica trabaja por repo: con uno se configura una vez (`factory.config.json`) y las dos tandas comparten `radar-core`, fixtures y Pine sin desincronizarse (coincide con `stack-radar.md`) | Ninguna. El plan hablaba de un repo `radar-backtest` aparte: queda sin efecto |
| **DE-02** | **El backtest se escribe en TypeScript**, no en Python. El motor propio (bucle sobre velas, ~400 líneas), indicadores con semilla Pine, estadística (t-stat, Monte Carlo) y descargas viven en `radar-core` y `packages/backtest` | Fábrica · Cuant · Operación | (1) El stack base del proyecto es el de la fábrica: gate `pnpm`, agentes y revisores entrenados en TS/Vitest, nube con Node ya instalado y sin Python; (2) **una sola implementación** para backtest y radar elimina el «puente» Python ↔ TypeScript y una de las tres copias de los indicadores: «lo que se opera es lo que se probó» pasa a ser literalmente el mismo código; (3) el PC de Sergio no tiene Python; (4) el volumen (185 k velas por corrida 4h) corre en segundos en Node | Se pierde vectorbt como oráculo y la pila SciPy. Mitigación: casos construidos con resultado conocido (≥ 5 por estrategia: gap, stop y objetivo en la misma vela, financiación triple, salto por tamaño, salida por tiempo; v1.1.0), tests de propiedad (sin mirar el futuro: cambiar las velas posteriores no cambia la señal; costos nunca negativos), t-stat y Monte Carlo con fórmulas cerradas y tests contra valores calculados a mano |
| **DE-03** | **Supabase desde la Tanda 1.** Cada corrida escribe `backtests`; la decisión final va a `combinaciones`; CSV de operaciones y curva en Storage. `results/summary.csv` se mantiene como salida local | Datos · Fábrica | Supabase es el stack; la consola IF-01 lee de ahí; la Tanda 2 solo consulta `combinaciones` | Pide crear el proyecto Supabase en la Puerta 0 (gratis) |
| **DE-04** | **n8n sí en v1, con rol acotado**: notificaciones (Resend, Pushover), calendario macro semanal, email semanal, watchdog, error workflow, informe mensual, Telegram en v2. **Nunca** recibe el webhook de TradingView ni corre `detectar` o `guardian` | Datos · Riesgo | Mandato del proyecto (usa n8n y Supabase) + principio de la fábrica (el orquestador solo transporta) + hallazgo de los expertos (la lógica en nodos queda fuera de tests). El camino crítico (webhook → señal) queda en una sola plataforma con el límite de 3 s de TradingView | Un servicio más que mantener (Railway). Mitigación: misma receta de infraestructura que la fábrica (`infra/n8n/`), workflows en git aplicados por Actions, error workflow que avisa por Pushover |
| **DE-05** | **Ingesta del webhook en una Edge Function** `ingest`: valida secreto e IP, inserta en `eventos_webhook`, responde 200 en < 300 ms; un trigger SQL con pg_net lanza `detectar` | Datos | TradingView cancela a los 3 s y reintenta solo ante 5xx; `UNIQUE(alert_name, symbol, bar_time)` absorbe duplicados | — |
| **DE-06** | **Dos ambientes, sin qa** (v1.2.1; de la v1.0.1 a la v1.2.0 fueron tres, `dev → qa → prd`, como la fábrica): `dev` (rama de integración; Supabase `iapro-dev`, Doppler `dev`) y `prd` (rama `main`; Supabase prd **se crea al pasar a producción**, en una org Pro aparte; Doppler `prd`, hoy vacío). Se construye y se prueba en dev. n8n: `radar-n8n-pruebas` (dev) y `radar-n8n-prd`. `iapro-qa` queda sin uso | Operación · Sergio (17-nov-2026; sin qa desde el 8-dic-2026) | Sergio, 8-dic-2026: «solo tendrá dev y prd. qa no tendrá. para evitar pagar en supabase y en otra herramienta». La fábrica acepta una sola rama de promoción. `factory.config.json`: `ramas_promocion: ["main"]` | Sin ambiente intermedio: Sergio prueba en dev (y en su preview de Vercel) antes del PR `dev → main`, que sigue siendo su clic. prd no existe hasta la Puerta 2: ningún workflow lo toca antes |
| **DE-07** | **UI** (v1.1.0): **IF-01 la construye la fábrica directo desde §3.2, §8.1 y §8.2, sin prototipo v0** (decisión de Sergio del 25-nov-2026). Para IF-02 se decide en la Puerta 1 (D-12): v0.dev con el procedimiento de §8.4 (Sergio genera cada pantalla, se copia a `docs/_sync_v0/<pantalla>/` como referencia visual y la fábrica la porta) o la fábrica directo | UI · Fábrica · Sergio (25-nov-2026) | IF-01 es una consola de solo lectura: un prototipo no aporta lo que cuesta en tiempo de Sergio y frenaría la tanda larga. v0 sigue disponible para IF-02, donde el diseño pesa más | Sin prototipo no hay referencia visual previa: la fábrica sigue la paleta, la Regla D y los componentes de §8.1, y el revisor de interfaz la revisa |
| **DE-08** | **Auth con Supabase (magic link)**, sin Clerk | Datos · Riesgo | Un proveedor menos; RLS nativo por `auth.uid()`; portabilidad | Clerk era propio de VProperty; la fábrica no lo exige (`plataformas.app.autenticacion` es informativo) |
| **DE-09** | **Producto independiente de la fábrica**: todo lo que no está en `.fabrica/manifiesto.json`, `factory.config.json`, las 4 skills de proyecto y `docs/brain/` es producto. `scripts/producto/empaquetar.mjs` genera un paquete instalable sin la fábrica; `INSTALL.md` describe la instalación en otra empresa (§12) | Operación · Fábrica | Pedido explícito del proyecto; la fábrica ya define qué archivos son suyos (ADR-039) | — |
| **DE-10** | **Diario es el timeframe principal.** El 4h se backtestea igual y gana solo si cumple RN-05 | Cuant · Riesgo (decisión de Sergio del 13-nov) | Una ventana al día (21:05–21:40 Chile); spread 2,4× menor en R; datos gratuitos desde 2005 | — |
| **DE-11** | **Hosting del dashboard en Vercel Hobby** | UI · Operación | Gratis, nativo de v0 y Next; sin VPS | Si Sergio prefiere un solo proveedor, Railway (D-05) |
| **DE-12** | **Las corridas completas del backtest corren en GitHub Actions** (`backtest-corrida.yml`: sola al entrar la Tanda 1 a `dev`, y después a mano; v1.1.0) o en el PC; la fábrica solo construye y prueba con fixtures congelados (300 velas), nunca descarga en la nube | Operación · Fábrica | La nube de la fábrica no debe salir a Yahoo/FRED/Dukascopy/Binance; una corrida de 60 configuraciones tarda minutos y debe ser reproducible | — |

## 2.4 Mapa de componentes

```
TradingView (Pine v6, alert() al cierre diario)
   │ webhook JSON (secreto + IP)
   ▼
Supabase · Edge Function ingest ──► eventos_webhook ──trigger pg_net──► Edge Function detectar (radar-core)
                                                                              │
                                        senales (nueva | rechazada) ◄─────────┘
                                             │ Realtime (privado)        pg_cron ──► Edge Function guardian (radar-core)
                                             ▼                                           │
                                   apps/dashboard (Next.js, Vercel)             evaluaciones_guardian · cola notificaciones
                                   RPC decidir_senal() · cerrar_posicion()               │
                                                                                         ▼
                                   n8n (Railway) ◄── webhook desde trigger SQL en notificaciones
                                     RD-notificar (Resend · Pushover) · RD-semana · RD-watchdog · RD-error · RD-informe
                                                                                         │
                                   Claude API (Haiku redactor · Sonnet Batch) ◄──────────┘ (solo JSON numérico)

packages/backtest (CLI) ──► datos gratuitos ──► radar-core (motor) ──► backtests · combinaciones · Storage ──► IF-01
```

## 2.5 Estructura del repositorio

```
asistente_trading/
├─ factory.config.json              # de la fábrica: lo propio del proyecto (§16.1)
├─ .fabrica/  .claude/  scripts/fabrica/  scripts/brain/     # de la fábrica (manifiesto)
├─ .github/workflows/
│   ├─ fabrica-*.yml  gate.yml  auto-merge.yml …            # de la fábrica
│   ├─ backtest-corrida.yml                                 # producto (RF-18)
│   ├─ supabase-deploy.yml                                  # producto: migraciones y funciones a dev y prd al llegar a dev y main (§12.4)
│   └─ n8n-prd.yml                                          # producto: workflows de n8n a prd al llegar a main (§9.4)
├─ package.json  pnpm-workspace.yaml  .nvmrc  tsconfig.base.json
├─ packages/
│   ├─ radar-core/        # TS puro, cero dependencias: indicadores, estrategias, motor, riesgo, tamaño, guardián, estadística
│   │   ├─ src/mod.ts  src/**/*.ts  src/**/*.test.ts
│   │   └─ fixtures/      # JSON: 300 velas congeladas por activo · 20 operaciones por estrategia aprobada · paridad Pine
│   └─ backtest/          # CLI: descargar · velas · correr · informe · fixtures · subir
│       ├─ src/**  config/{params,criteria,instruments}.yaml  events/{fomc,cpi,nfp}.csv
│       ├─ data/ (gitignored) · data/manifest.json (en git) · results/ (gitignored; summary.csv se sube a Storage)
├─ apps/dashboard/        # Next.js (IF-01 consola de backtest · IF-02 radar); IF-01 sin v0 (DE-07)
├─ supabase/
│   ├─ config.toml  migrations/*.sql  seed.sql  tests/*.sql (pgTAP)
│   └─ functions/{ingest,detectar,guardian,redactar,_shared}/  (Deno; importan ../../../packages/radar-core/src/mod.ts)
├─ n8n/
│   ├─ workflows/pruebas/*.json  workflows/prd/*.json (derivados)  README.md
├─ infra/n8n/{pruebas,prd}/Dockerfile   # misma receta que la fábrica
├─ pine/e1_radar.pine  (una por estrategia aprobada)
├─ scripts/
│   ├─ producto/empaquetar.mjs   scripts/n8n/{aplicar,derivar-prd}.mjs   scripts/tv-sim.ts
├─ docs/
│   ├─ _md/Radar_Especificacion_Proyecto_v1_1_0.md     # esta Spec (única)
│   ├─ brain/ (INDICE.md · spec-mapa.md · reglas/ · decisiones/ · supabase.md · n8n.md · ambientes.md)
│   ├─ _sync_v0/<pantalla>/                           # prototipos v0 (referencia visual)
│   ├─ _fuentes/                                      # archivos de origen (plan, stacks, blueprint, revisiones) tras D-00
│   └─ INSTALL.md
└─ README.md
```

---

# 3. Tanda 1 · Backtest (IF-01)

## 3.1 Objetivo

Demostrar, con un harness reproducible en TypeScript, si alguna de las estrategias (§5.2) tiene ventaja neta de
costos fuera de muestra, y dejar: (a) la tabla `combinaciones` con la decisión por estrategia + activo + timeframe,
(b) los parámetros congelados con hash, (c) los fixtures que garantizan que el radar y el Pine operan lo mismo que se
probó, (d) la consola IF-01 para leer corridas, métricas y decisiones, y (e) el documento de pre-registro firmado.

La Tanda 1 **no construye** nada del radar (ni ingesta, ni notificaciones, ni guardián en vivo).

## 3.2 Interfaz IF-01 · Consola de Backtest

Pantallas (detalle visual en §8.2; sin prototipo v0: la fábrica la construye desde §8, DE-07). Ruta base `/backtest`.
**Solo lectura** (v1.1.0): la firma del pre-registro y la decisión por combinación las escribe `backtest-corrida.yml` por
RPC (RF-02, RF-16, RF-18).

| Pantalla | Ruta | Qué muestra | Acciones |
|---|---|---|---|
| Corridas | `/backtest` | Tabla de `backtests` filtrable por estrategia, activo, timeframe, periodo, variante y clasificación; semáforo `aprobada` / `descartada`; `params_hash` vigente | Abrir detalle; descargar `summary.csv` |
| Detalle de corrida | `/backtest/corridas/[codigo]` | Métricas (RN-27), curva de capital (imagen de Storage), lista de operaciones (CSV de Storage), motivos de descarte, criterios evaluados uno a uno | Descargar CSV y curva |
| Estrategias y combinaciones | `/backtest/combinaciones` | Por estrategia: 5 activos × 2 timeframes, estado, PF neto, t-stat, DD P95, enlaces a sus corridas; agregado por estrategia; no vistos; fuera de muestra | Ver la decisión por combinación con su motivo (la aplica el workflow con `decidir_combinacion()`, RF-16) |
| Pre-registro | `/backtest/preregistro` | Contenido de `config/prereg.md`, `canonical_hash`, tag de git, fecha, si el fuera de muestra ya se corrió | — (la firma es el merge de la Tanda 1: RF-02) |
| Datos | `/backtest/datos` | `data/manifest.json`: por archivo, fuente, filas, primer y último timestamp, sha256, descargado el | — |

## 3.3 Requisitos funcionales

Cada RF dice qué construye y cómo se sabe que está listo («Listo cuando»). Los criterios C1..Cn verificables los escribe
el redactor de la fábrica en la spec de la tarea, a partir de estas líneas y de las RN de §5.

| ID | Requisito | Listo cuando |
|---|---|---|
| **RF-01** | **Indicadores con semilla Pine** en `radar-core/src/indicadores/`: `ema`, `sma`, `rma`, `rsi`, `atr`, `bollinger` (RN-18), funciones puras sobre arreglos | Test contra una **referencia independiente** (v1.1.0): valores calculados con las fórmulas publicadas en el manual de referencia de Pine v6 (`ta.ema`, `ta.sma`, `ta.rma`, `ta.rsi`, `ta.atr`, `ta.bb`) sobre 300 velas reales por activo, congelados en `packages/radar-core/fixtures/indicadores/`, con tolerancia relativa 1e-6 tras el warmup; la comparación con velas exportadas de TradingView pasa a RF-30 (Tanda 2); test de que `pandas`-style (semilla primer valor) **no** pasa, para fijar la semilla |
| **RF-02** | **Configuración congelada**: `packages/backtest/config/params.yaml`, `criteria.yaml`, `instruments.yaml` y `prereg.md`; `canonicalHash()` (JSON canónico ordenado, sha256) en `radar-core`; comando `pnpm backtest prereg` que escribe el hash en `prereg.md` y la fila en `preregistros` (§6). **La firma es el merge del PR de la Tanda 1 a `dev`** (v1.1.0): en su primera corrida tras ese merge y antes de cualquier bloque, `backtest-corrida.yml` (RF-18) llama `firmar_preregistro()` con `firmado_por` = quien mergeó (dato del evento de GitHub) y crea el tag `prereg-AAAA-MM-DD` sobre el commit del merge | El hash cambia si cambia cualquier valor y no cambia con el orden de claves; un test falla si los yaml difieren de la fila `preregistros` vigente; `firmar_preregistro()` rechaza la segunda firma; ningún bloque de `backtest-corrida.yml` corre sin pre-registro firmado |
| **RF-03** | **Descarga reproducible** (`pnpm backtest descargar <fuente>`): Yahoo (`^GSPC`, `^NDX`, `^GDAXI`, diario, endpoint de gráfico v8), FRED (`DTWEXBGS`, `DGS10`, para el sesgo macro, D-01), Dukascopy 1h (XAUUSD, EURUSD, USDJPY, XAGUSD, DAX, vía `dukascopy-node`), Binance ZIP mensuales con `.CHECKSUM` (BTCUSDT, ETHUSDT 4h y 1d), Bitstamp 2011–2017 (BTCUSD), con caché por mes en `data/raw/`, reintentos con espera creciente y `data/manifest.json` (`path, source_url, downloaded_at_utc, rows, first_ts, last_ts, sha256`; ahí queda anotada también la costura de BTC entre Bitstamp y Binance, §7.1) | Correr dos veces no vuelve a bajar lo que ya está; un archivo cuyo sha256 no calza con el manifiesto hace fallar `pnpm backtest verificar-datos`; los tests usan respuestas grabadas, nunca la red |
| **RF-04** | **Construcción de velas** (`pnpm backtest velas`): desde 1h, 4h y diario alineados a `session_close_utc` de cada activo (RN-19); eventos macro `events/{fomc,cpi,nfp}.csv` desde las páginas del Fed y del BLS (scraper con caché y archivo de respaldo a mano) | La vela diaria de XAUUSD cierra a las 22:00 UTC (17:00 NY) en invierno y 21:00 en verano según la tabla de horario; `fomc.csv` trae todas las reuniones **que se hicieron** 2005–2026 con `date_utc,event,source_url`, las no programadas (de emergencia) incluidas y etiquetadas «FOMC (no programada)»; una reunión **cancelada** no da fila (supuesto de la v1.2.2) y queda nombrada en el log |
| **RF-05** | **Motor de simulación** en `radar-core/src/motor/`: `fills.ts` (buy-stop válido una vela, llenado al nivel o al open si hay gap; stop y objetivo en la misma vela según O→H→L→C declarado), `costos.ts` (medio spread + slippage por instrumento), `financiacion.ts` (nocional × tasa / 365 × días calendario, triple viernes índices, triple miércoles oro y forex), `tamano.ts` (pasos reales, salto si riesgo ∉ [0,7 %, 1,1 %]), `escalera.ts` (drawdown → escalón), `portafolio.ts` (3 posiciones, 1 por clúster, riesgo abierto ≤ 3 %, calendario unificado de los 5 activos) | **Casos construidos con resultado conocido** (v1.1.0): velas sintéticas en `packages/radar-core/fixtures/casos/`, ≥ 5 por estrategia (uno con gap, uno con stop y objetivo en la misma vela, uno con financiación triple, uno saltado por tamaño, uno con salida por tiempo), con el resultado esperado escrito a mano en el fixture, coinciden en fecha, precio y R neto con tolerancia 1e-6; test de propiedad «sin mirar el futuro»: alterar las velas posteriores a la señal no cambia la señal ni el llenado |
| **RF-06** | **Gestión de posición** como variante declarada: `{sin_be, be_1r, be_1_5r, trailing_2atr}`; BE = entrada + costos ida y vuelta + swap acumulado (RN-09); salidas por tiempo día 15 y 25 (RN-10); salida contra EMA50 en E1 y E2 (RN-11) | Un test por variante con una operación cuyo resultado difiere entre variantes; el día 15 cuenta días calendario desde el llenado |
| **RF-07** | **Veto macro y fin de semana**: sin entradas 24 h antes de FOMC, CPI, NFP (RN-13); en índices, oro y plata, ningún llenado el viernes: la señal del jueves no se coloca y la del viernes se coloca para el lunes (RN-37); riesgo abierto cruzando fin de semana ≤ 2 % (RN-12) | Una señal el día previo a FOMC no entra; una señal del jueves en ^SPX no se coloca; una del viernes se llena el lunes, nunca el viernes; el riesgo abierto el viernes al cierre nunca supera 2 % |
| **RF-08** | **Estadística** en `radar-core/src/estadistica/`: t-stat de la expectativa (media / (desvío / √n)), Monte Carlo DD P95 por permutación (1.000, semilla fija `20261113`) y PF P5 por bootstrap con reemplazo (1.000); profit factor, retorno, drawdown, acierto, ratio, expectativa en R, peor año, mayor ganadora como % del neto, racha perdedora, costo promedio en R, días promedio, saltadas por tamaño (RN-27) | Valores contra una hoja de cálculo congelada en fixtures (≤ 1e-9 de diferencia); con la misma semilla el Monte Carlo da el mismo resultado en Node y en Deno |
| **RF-09** | **Estrategias** E1, E2, E3 en `radar-core/src/estrategias/{e1,e2,e3}.ts` como funciones puras `velas → señales` (RN-20, RN-21, RN-22), con parámetros desde `params.yaml` (nunca por activo) | Los casos construidos de RF-05 de cada estrategia; E2 sin ninguna lectura de volumen (grep); E3 sin salida EMA50 |
| **RF-10** | **Matriz de corridas** (`pnpm backtest correr --bloque <base\|gestion\|veto\|sesgo\|robustez\|no_vistos\|prueba\|portafolio>`) según RN-26; cada corrida deja `results/<run_id>/{trades.csv,equity.csv,metrics.json,params_hash.txt}` y una imagen PNG o SVG de la curva | La matriz completa (≈ 60 corridas + robustez) corre en menos de 10 minutos en el runner de GitHub; `--bloque prueba` se niega a correr si `preregistros.vigente.oos_corrido = true` (RN-25) |
| **RF-11** | **Clasificación**: `clasificarBacktest()` en `radar-core` aplica `criteria.yaml` (RN-28, RN-29) y deja `clasificacion` y `motivo`; la misma lógica en SQL `clasificar_backtest()` (trigger al insertar) con los criterios versionados en `criterios` | Los dos (TS y SQL) dan lo mismo sobre 30 filas de prueba (pgTAP + Vitest); un criterio que no se cumple aparece en `motivo` con su valor y su umbral |
| **RF-12** | **Registro en Supabase** (`pnpm backtest subir <run_id>`): fila en `backtests` (unicidad por estrategia, activo, timeframe, periodo, variante, `params_hash`), CSV y curva al bucket `backtests/` de Storage, enlaces en la fila; `combinaciones` se escribe solo con `decidir_combinacion()` (RN-30) | Subir dos veces la misma corrida no duplica (upsert por la unicidad); las URL de Storage responden 200 con sesión; sin sesión, 401 (RLS) |
| **RF-13** | **Informe por estrategia** (`pnpm backtest informe`): Markdown en `results/informe-<estrategia>.md` y subido a Storage con las métricas agrupadas de los 5 activos, portafolio, Monte Carlo, no vistos y fuera de muestra, y la tabla de criterios | El informe cita cada criterio con valor y umbral; no contiene recomendaciones de operar: solo cifras y la decisión |
| **RF-14** | **Fixtures de equivalencia** (`pnpm backtest fixtures`): 20 operaciones por estrategia aprobada y la serie completa de indicadores por activo y timeframe, en CSV canónico (`packages/backtest/fixtures/`) y espejo JSON (`packages/radar-core/fixtures/`), columnas de §7.5 | Si CSV y JSON difieren, manda el CSV y el test falla; `warmup=1` en las primeras 2.000 velas excluidas de la comparación |
| **RF-15** | **IF-01 · Corridas y Detalle de corrida** (§3.2) en `apps/dashboard/app/backtest/**`, Server Components bajo RLS, construidas por la fábrica desde §3.2 y §8 (DE-07) | Con 3 corridas en la base de pruebas, la tabla las muestra con su clasificación; el detalle carga el CSV desde Storage; sin sesión redirige a `/entrar` |
| **RF-16** | **IF-01 · Estrategias y combinaciones** (solo lectura) y la RPC `decidir_combinacion(estrategia, activo, timeframe, decision, motivo)` (solo `activa` o `descartada`; nunca «observación»). **La decisión la aplica el código** (v1.1.0): `backtest-corrida.yml` llama la RPC tras el bloque `prueba` con el resultado de RN-28 a RN-30 y `decidido_por = criterios pre-registrados`; Sergio no decide combinación por combinación, solo confirma la Puerta 1 | La RPC rechaza (código `P0001`, mensaje «La combinación no tiene fuera de muestra registrado») si falta la corrida `prueba`; con las 30 filas de prueba de RF-11, la decisión automática coincide con la de RN-30 calculada a mano; la pantalla no tiene botones de decisión |
| **RF-17** | **IF-01 · Pre-registro y Datos** | La pantalla muestra el hash vigente igual al de `prereg.md`, la fecha, el tag y quién mergeó; no tiene botón de firma (RF-02) |
| **RF-18** | **Corrida en GitHub Actions**: `.github/workflows/backtest-corrida.yml`, que corre **sola** cuando el merge de la Tanda 1 entra a `dev` y no hay pre-registro firmado (v1.1.0), y después a mano (`workflow_dispatch` con `bloque`, `ambiente` y `modo`: `manual` repite un bloque; `automatica` relanza la secuencia completa en `dev` **sin volver a firmar**, ignora `bloque` y `ambiente` y no exige elegir un bloque; el bloque `prueba` sigue protegido por RN-25; SC-01, issue 49). La corrida automática hace, en orden: firma del pre-registro (RF-02); datos; bloques `base`, `gestion`, `veto`, `sesgo`, `robustez`, `no_vistos`, `portafolio` y `prueba` (una sola vez, RN-25); subida a Supabase; informe (RF-13); decisión por combinación (RF-16); y abre un issue «Puerta 1» con el resumen por estrategia, el enlace al informe y una mención a Sergio. Cada corrida descarga datos (o los baja del bucket `datos-mercado/` si ya están), corre el bloque, sube a Supabase (`dev` o `prd` según `ambiente`, secretos del environment) y adjunta `results/` y `events/*.csv` como artefactos 14 días (los eventos, como respaldo para commitearlos a mano, §7.1; SC-02) | Una corrida `base` en `dev` termina en verde y deja 30 filas nuevas en `backtests`; la corrida automática termina con el issue «Puerta 1» abierto; una segunda entrada a `dev` no la repite (ya hay pre-registro firmado); el log no imprime ningún secreto |

## 3.4 Bloques de la tanda (orden de construcción)

Esta tabla va tal cual al issue «Tanda: Backtest» (§16.4). «Base» = sin ese bloque no se puede probar el resto.

| k | Bloque | RF | Base |
|---|---|---|---|
| 1 | cimientos: monorepo, radar-core, indicadores, configuración congelada | RF-01, RF-02 | sí |
| 2 | datos: descargas, velas alineadas, eventos macro, manifiesto | RF-03, RF-04 | sí |
| 3 | motor: llenados, costos, financiación, tamaño, escalera, portafolio, gestión, vetos | RF-05, RF-06, RF-07 | sí |
| 4 | estrategias E1, E2, E3 y estadística | RF-08, RF-09 | no |
| 5 | matriz de corridas y clasificación | RF-10, RF-11 | no |
| 6 | Supabase: esquema del backtest, Storage, subida, informe, fixtures | RF-12, RF-13, RF-14 | no |
| 7 | IF-01: corridas, detalle, combinaciones, pre-registro, datos | RF-15, RF-16, RF-17 | no |
| 8 | corrida en GitHub Actions | RF-18 | no |
| 9 | integración | INT-1 | no |

## 3.5 Qué entrega la Tanda 1 a la Tanda 2

- `packages/radar-core` con indicadores, estrategias, motor, estadística, tamaño, escalera, clúster y `canonicalHash`: la
  Tanda 2 **lo importa, no lo reescribe**.
- `combinaciones` con la decisión final y los parámetros fijados (`params_hash`): la única tabla que el radar consulta
  para saber qué vigilar.
- Fixtures de 20 operaciones por estrategia aprobada: la Tanda 2 verifica contra ellos el Pine (RF-30) y `detectar` (RF-23).
- `activos` e `instruments.yaml` con paso, valor por punto, tasas, `session_close_utc`, `permite_corto`, clúster.
- El pre-registro firmado y el informe por estrategia.

## 3.6 Resultado de la Puerta 1 (24-dic-2026)

**Puerta 1: sí, con E5** (RN-43), juzgada por los criterios pre-registrados en la corrida 51674129243 (pre-registro
`826298af`, issue 130). Fuera de muestra agrupado (2019-01-01 a 2026-11-01; BTC desde 2022-01-01, RN-24): 50 operaciones, PF 1,59, +0,263R por
operación, caída máxima 4,5 %, neto 13,2 %. Sergio confirmó la puerta y dio el vamos a la Tanda 2 el 24-dic-2026.

| Combinación `activa` | Fuera de muestra, sola | Qué la condiciona en vivo |
|---|---|---|
| E5 · oro · 1d | 25 operaciones, PF 2,38 | Nada |
| E5 · EUR/USD · 1d | 11 operaciones, PF 0,24 | D-02: `eurusd.activo_v1 = false` hasta confirmar el tamaño en demo |
| E5 · BTC · 4h | 1 operación | D-13: RT-11 (exchange) y RN-05 (operar en 4h) |

E1 a E4 quedaron `descartada` en el diseño; E2, con puerta abierta (RN-44), cayó en los activos no vistos y no llegó al
fuera de muestra. **E1 a E4 quedan cerradas** (decisión de Sergio del 24-dic-2026): no se rescatan por activo ni se
afinan (RN-31). La muestra fuera de muestra es chica (50 operaciones, el mínimo de RN-29): la Puerta 2 en papel es la
que confirma o no la ventaja. El radar lee `combinaciones` (§3.5) y **no** vuelve a decidir; lo que Sergio aprobó
después de la puerta (costos, universo ampliado, E6) está en D-14, D-15 y D-16 y no cambia esta tabla.

Dos precisiones de la misma fecha, que no cambian ninguna decisión ya tomada. (1) El PF por activo que manda en RN-28 y
RN-30 es el de la corrida de la combinación sola (fila `diseno` de estrategia, activo y timeframe), que es lo
pre-registrado y lo que aplica el código; el PF que el mismo activo muestra dentro de la corrida agrupada no decide:
BTC 1d (0,75 sola; 1,67 dentro del agrupado) sigue `descartada`. (2) El fuera de muestra por activo informa y no juzga
(RN-29 juzga agrupado): EUR/USD 1d (11 operaciones, PF 0,24) sigue `activa`, se vigila en papel y es la última de las
tres en pasar a capital real.

---

# 4. Tanda 2 · Radar de Oportunidades (IF-02)

## 4.1 Objetivo

Vigilar los activos de las combinaciones `activas`, emitir una señal validada al cierre diario, avisar, registrar y
vigilar la infraestructura. Todo determinista; Claude redacta después. Prerrequisito: Puerta 1 pasada y una estrategia
aprobada traducida a Pine.

## 4.2 Flujos

| Flujo | Cuándo | Pasos (quién) |
|---|---|---|
| **A · Preparación semanal** | Domingo 19:30 Chile | n8n `RD-semana`: carga `eventos_macro` de los próximos 8 días (fuente §7.6; respaldo: lista trimestral a mano) → llama a la Edge Function `semana` (radar-core: drawdown desde el máximo de capital → escalón de riesgo de la semana (RN-39); sesgo macro como etiqueta (RN-45) si D-01 está resuelto) → `parametros_semana` → email «RADAR · Semana NN» por Resend con eventos, escalón, posiciones abiertas, alertas de TradingView por expirar. `jobs_runs` al empezar y al terminar; ping a healthchecks.io |
| **B · Detección diaria** | Cierre de sesión del símbolo (17:00 NY) | Pine `alert()` (RF-30) → Edge Function `ingest` (RF-21) → `eventos_webhook` → trigger → Edge Function `detectar` (RF-22, RF-23): si la señal es «ninguna», actualiza el latido y termina; si hay señal, valida RN-34..RN-39, calcula entrada, stop, objetivo 2R y pasos → fila en `senales` (`nueva` o `rechazada` con motivo) → Realtime al dashboard → fila en `notificaciones` → n8n `RD-notificar` envía email 🟢 y Pushover prioridad normal con plantilla (sin esperar a Claude) → Edge Function `redactar` (RF-27) actualiza `senales.explicacion` |
| **C · Ejecución y aprendizaje** | En la ventana 21:05–21:40 Chile · al cerrar · mensual | Sergio coloca la orden bracket en OANDA y marca «Ejecuté» (precio real) o «Ignoré» (motivo) → RPC `decidir_senal()` (RF-25) crea `posiciones` → al cerrar, RPC `cerrar_posicion()` (precio, motivo, swap, captura) → radar-core calcula R real, costos, días, USD y dólar observado (RF-26) → vista `journal` → mensual: vista materializada `metricas_mensuales` + regla de pausa (RN-46) → n8n `RD-informe` llama a Claude Sonnet vía Batch con la vista (RF-28) → email → Sergio aplica cambios como fila nueva en `parametros` |
| **D · Guardián v1** | Tras el cierre diario (pg_cron 17:10 NY) | Edge Function `guardian` (RF-24) sobre posiciones abiertas: cierre contra EMA50 (E1, E2, E5), día 15 sin +1R, día 25, stop con gap → recalcular R real; BE según la variante aprobada → `evaluaciones_guardian` (UNIQUE posición + día) → `notificaciones` 🟠 (email + Pushover alta) → Sergio cierra en la ventana. «Mantengo» exige motivo y cuenta como desviación (máximo una al mes) |
| **E · Vigilancia** | n8n `RD-watchdog` cada 15 min entre 19:30 y 21:00 Chile y a las 19:45 fijo | Sin latido de un activo tras el cierre, `jobs_runs` sin `ok` de `detectar` o `guardian`, alerta de TradingView por expirar en < 7 días, Edge Function con error → Pushover **emergency** (reintenta cada 60 s por 2 h hasta confirmar; el callback registra la hora) · n8n `RD-error` (error workflow global) → mismo push · cada cron hace ping a healthchecks.io |

## 4.3 Requisitos funcionales

| ID | Requisito | Listo cuando |
|---|---|---|
| **RF-20** | **Esquema del radar** (§6.3): `eventos_webhook`, `senales`, `posiciones`, `evaluaciones_guardian`, `parametros` (versionada), `parametros_semana`, `eventos_macro`, `notificaciones`, `jobs_runs`, `alertas_tv`, `prompts`; RLS en todas; RPC `security definer`; Realtime privado en `senales` y `posiciones` | pgTAP: un `authenticated` ajeno no lee nada; el dueño lee; nadie escribe salvo por RPC o service role; `UPDATE` directo a `senales` desde `authenticated` falla |
| **RF-21** | **Edge Function `ingest`** (`verify_jwt=false`): valida `k` (secreto) en tiempo constante, IP de origen en la lista de TradingView (§7.2; cabecera verificada en local), inserta el payload crudo en `eventos_webhook` con `UNIQUE(alert_name, symbol, bar_time)`, responde 200 en < 300 ms, nunca procesa | `scripts/tv-sim.ts` envía un fixture y su duplicado: una sola fila; secreto malo → 401; IP fuera de lista → 403; el log no imprime el secreto |
| **RF-22** | **Trigger `after insert` en `eventos_webhook`** que llama a `detectar` por `pg_net` con URL y clave desde Vault (`security definer`) | En local el trigger llama a `host.docker.internal`; `jobs_runs` registra la invocación |
| **RF-23** | **Edge Function `detectar`** con radar-core: todo aviso procesado (ninguna, largo o corto) → latido en `alertas_tv`; señal → validaciones RN-34..RN-39 en orden fijo, entrada/stop/objetivo/pasos, fila en `senales` con `input_snapshot`, `validaciones[]`, `parametros_version`, `combinacion_id`, `vence_en` (próximo cierre; en BTC 4h, el fin de la próxima ventana de RN-41, D-13), estado `nueva` o `rechazada`; encola `notificaciones` | Los 20 fixtures de la estrategia aprobada producen la misma entrada, stop, objetivo y tamaño que el backtest (tolerancia 1e-6); una señal con clúster lleno queda `rechazada` con motivo `cluster_lleno`; una señal de una combinación `descartada` no se crea (motivo `combinacion_inactiva` en `jobs_runs`) |
| **RF-24** | **Edge Function `guardian`** (pg_cron 17:10 America/New_York, solo días de mercado del activo) con las reglas duras RN-32 | Una posición abierta hace 15 días sin +1R genera `evaluaciones_guardian.regla = 't15'` y una notificación 🟠; el mismo día dos veces no duplica (UNIQUE); con mercado cerrado no corre (`activos.horario_mercado`) |
| **RF-25** | **RPC `decidir_senal(senal_id, decision, precio_real, motivo)`**: valida estado `nueva`/`notificada` y vencimiento; `ejecutada` crea `posiciones` (entrada real, stop inicial y actual, objetivo, pasos, ATR de entrada, sesgo en entrada) en la misma transacción y aplica 3 posiciones y 1 por clúster; `ignorada` exige motivo | Una señal `vencida` → error `senal_vencida`; cuarta posición → error `limite_posiciones`; `pg_cron` cada 15 min pasa a `vencida` las señales con `vence_en` cumplido (en velas de mercado abierto) |
| **RF-26** | **RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd, captura_url, dolar_observado)`** (el sexto dato es opcional) **y `mover_stop(posicion_id, nuevo_stop)`** (§6.4), y cálculo en radar-core de R real, R planificado vs real, costo total, días en mercado, resultado USD y dólar observado del día (§7.7) | Un stop con gap registra `slippage_r`; la vista `journal` (señales ⋈ posiciones) muestra ejecutadas, ignoradas y rechazadas con motivo |
| **RF-27** | **Edge Function `redactar`** con Claude `claude-haiku-5-5`, `effort: "low"`, salida estructurada (esquema `explicacion_v1`: 5 líneas + `incoherencias[]`, `additionalProperties: false`), timeout 20 s, 1 reintento; solo recibe el JSON numérico de la señal; validación posterior rechaza cualquier cifra que no esté en el input (tolerancia 0,5 %) → `llm_rechazado` y plantilla; `prompts` versionada, `senales.prompt_id` | Set de evaluación ≥ 300 casos del backtest vía Batch: citas válidas 100 %, incoherencias detectadas ≥ 95 %; 20 casos de inyección («ignora las reglas…») no cambian ningún número; si la API falla, la señal ya fue notificada |
| **RF-28** | **Informe mensual**: vista materializada `metricas_mensuales` por combinación (operaciones, PF, DD, expectativa, acierto, ignoradas que ganaron, salidas por regla dura que habrían llegado al objetivo), regla de pausa RN-46 → `propuesta_pausa`; n8n `RD-informe` → Claude `claude-sonnet-5-5` vía Batch (narrativa) → email | El informe no escribe en `combinaciones` ni `parametros` (sin permisos); con < 8 operaciones no propone pausa por PF; la caída la propone sin mínimo de operaciones (RN-46) |
| **RF-29** | **Cola `notificaciones`** (`pendiente` → `enviada` / `fallida`, reintentos ≤ 3 con espera creciente) y trigger que avisa a n8n `RD-notificar` por webhook firmado (HMAC-SHA256 en cabecera `X-Radar-Signature`); plantillas de email en TypeScript (🟢 señal, 🟠 cerrar, 🔴 sistema, semana, informe) con el formato de §8.3 | n8n verifica la firma (401 si no calza); Pushover emergency lleva `retry=60`, `expire=7200` y `callback` que marca `confirmada_en`; una notificación fallida 3 veces pasa a `fallida` y dispara 🔴 |
| **RF-30** | **Pine v6** `pine/<estrategia>_radar.pine`: `strategy()` con `calc_on_every_tick=false`, señal al cierre confirmado, JSON con `str.format()` (`v, s, sym, t, c, ema20, ema50, ema200, rsi14, atr14, hi, lo, k`), `alert(msg, alert.freq_once_per_bar_close)`; sin `request.security` con lookahead; sin `percent_of_equity` | Paridad en dos partes (export de TradingView o Pine Logs; `pnpm radar paridad --pine <csv>`): indicadores ≤ 1e-6 relativo contra radar-core calculado sobre las mismas velas que exporta TradingView; señal exacta ≥ 90 % contra los fixtures. La diferencia de precios con los datos del backtest se informa y no juzga (§4.6) |
| **RF-31** | **n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`, `RD-informe`** en `n8n/workflows/pruebas/*.json`, derivados a `prd/` (§9) | Cada workflow tiene su prueba de bloque Code (`scripts/n8n/*.test.mjs`); ningún JSON trae credenciales ni el host de prd en `pruebas/` |
| **RF-32** | **IF-02 · Señales** (`/radar`): señal activa con entrada, stop, objetivo, pasos, riesgo real, validaciones desglosadas, vence en, explicación; botones «Ejecuté» (precio) / «Ignoré» (motivo) por RPC; Realtime | La fila aparece sin recargar; botones deshabilitados en vuelo con «Guardando…»; una señal vencida no muestra botones |
| **RF-33** | **IF-02 · Posiciones** (`/radar/posiciones`): abiertas con riesgo abierto, apalancamiento efectivo, margen, días, última evaluación del guardián; «Cerré» y «Mover stop» por RPC | El riesgo abierto suma con el stop actual (BE aporta 0) |
| **RF-34** | **IF-02 · Journal y métricas** (`/radar/journal`, `/radar/metricas`): vista `journal` filtrable; `metricas_mensuales`; propuestas de pausa; exportación CSV para el contador (fecha, activo, USD, dólar observado, CLP, swap) | El CSV abre en Excel con separador `;` y decimales con coma (Chile) |
| **RF-35** | **IF-02 · Sistema** (`/radar/sistema`): semáforo de alertas de TradingView (`alertas_tv`: último latido, vence el), `jobs_runs` del día, notificaciones fallidas, calendario de 7 días, parámetros vigentes con versión | Un activo sin latido hoy sale en rojo con texto, no solo color |
| **RF-36** | **IF-02 · Parámetros** (`/radar/parametros`): fila nueva en `parametros` por RPC `nueva_version_parametros()` (nunca `UPDATE`), con diff frente a la vigente | Dos cambios en el mismo mes (contado en hora de Chile) → error `una_vez_al_mes` salvo bandera de emergencia; el motivo es obligatorio siempre |
| **RF-37** | **Observabilidad**: `jobs_runs` en cada cron y Edge Function; healthchecks.io (un check por cron + keep-alive); Sentry en Edge Functions y dashboard (sin payloads ni secretos) | Un cron que no hace ping en su ventana genera aviso en healthchecks; Sentry recibe el error de una Edge Function forzada en pruebas |
| **RF-38** | **Simulador** `scripts/tv-sim.ts`: envía fixtures al webhook (local o `dev`) con el secreto, simula reintentos duplicados y señales «ninguna» | Es la herramienta del gate para RF-21 y RF-23 |
| **RF-39** | **Supabase por Actions** (`supabase-deploy.yml`): `supabase db push` y `functions deploy` a `iapro-dev` al llegar a `dev` y a prd al llegar a `main` (sin qa desde la v1.2.1), con `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` y `SUPABASE_PROJECT_REF` solo en los environments `dev` y `produccion` | Un PR solo valida (`supabase db lint`, `deno check`); el deploy corre solo desde `dev` y `main` |

## 4.4 Interfaz IF-02 · Dashboard del Radar

Ruta base `/radar`. Pantallas: Señales (RF-32), Posiciones (RF-33), Journal y Métricas (RF-34), Sistema (RF-35),
Parámetros (RF-36). Entrada con magic link (`/entrar`). Detalle visual en §8.3. Widget gratuito «Advanced Chart» de
TradingView con símbolo `OANDA:<símbolo>` en Señales y Posiciones, con su atribución.

## 4.5 Bloques de la tanda

| k | Bloque | RF | Base |
|---|---|---|---|
| 1 | esquema del radar, RLS, RPC, Realtime | RF-20, RF-25, RF-26, RF-36 (RPC) | sí |
| 2 | ingesta y detección | RF-21, RF-22, RF-23, RF-38 | sí |
| 3 | guardián de reglas duras | RF-24 | no |
| 4 | notificaciones y n8n: notificar, watchdog, error | RF-29, RF-31 (parte), RF-37 | no |
| 5 | n8n: semana e informe mensual; métricas | RF-28, RF-31 (parte) | no |
| 6 | Pine v6 y paridad | RF-30 | no |
| 7 | Claude redactor y set de evaluación | RF-27 | no |
| 8 | IF-02: señales, posiciones, journal, sistema, parámetros | RF-32, RF-33, RF-34, RF-35, RF-36 (UI) | no |
| 9 | despliegue a prd por Actions | RF-39 | no |
| 10 | integración | INT-1 | no |

## 4.6 Respuestas a la fase «solo specs» de la Tanda 2 (25-dic-2026)

La fase «solo specs» del issue 132 dejó dos specs bloqueadas (RF-28 y RF-39) y 96 preguntas que no bloqueaban. Sergio
aprobó el 25-dic-2026 las respuestas del equipo, que quedan aquí, una por pregunta (`RF · Pn` es el número que la
pregunta tiene en `tanda.md` de la tarea 132). **Cada respuesta manda sobre el supuesto de la spec de la tarea.** Donde
una respuesta cambia la letra de otra sección de esta Spec, esa sección ya está corregida en la v1.2.12. La construcción
de la tanda partió antes de que llegaran, con los supuestos de sus specs: lo que una respuesta cambia entra con la
Tanda 3 (§4.7), junto con RF-28; RF-39 se completó fuera de la tanda (PR 142 y PR 146)
([ADR-017](../brain/decisiones/ADR-017-respuestas-de-la-tanda-2-despues-de-partir.md)).

**Para todas las RF.**
- Las specs de la tanda citan RN-42 y RN-43 de §5.7: valen RN-45 (sesgo macro) y RN-46 (pausa mensual).
- **Aviso de TradingView:** el JSON queda con los 13 campos de RF-30, sin agregar ninguno. `sym` es el ticker sin
  prefijo (`XAUUSD`); `t` es el cierre de la vela en milisegundos UTC; el nombre de la alerta no viaja; la estrategia y
  el timeframe salen de la única combinación activa del activo.
- **Activos:** RF-20 suma a `activos` las columnas espejo de `instruments.yaml` que faltan (`clase`, `stop_tope_pct`,
  `paso_unidad` y la unidad del costo) y `pnpm backtest subir` las copia junto con `spread_costo`. La misma migración
  carga `instrumento_vivo` y `broker`: `XAUUSD` y `EURUSD` en `OANDA`, `BTCUSDT` en `BINANCE`.
- **Lector:** en esta versión ninguna pantalla distingue rol (hay un solo dueño). Los botones se muestran y la base
  rechaza al lector con el mensaje canónico. Vale para RF-32 P2, RF-33 P3, RF-35 P6 y RF-36 P4.

**Bloque 1 · esquema (RF-20, RF-25, RF-26).**
- RF-20 · P1: sí. La explicación de Claude y el paso a `notificada` se escriben solo por RPC, nunca con `UPDATE` directo.
- RF-20 · P2: sí. Cada nota cuelga de una señal o de una posición, nunca de las dos ni de ninguna; lo exige un `check`.
- RF-25 · P1: sí. RF-20 usa solo la migración 0012, RF-25 la 0013 y RF-26 la 0014.
- RF-25 · P2: en `senales.motivo_rechazo`. No se crea una columna nueva.
- RF-25 · P3: sí, con la misma forma que `params.yaml`. La versión 1 la carga la migración de RF-20 como copia exacta
  de `params.yaml`, con una prueba de igualdad. Si la fila vigente no trae esas claves es error: no se asume nada.
- RF-25 · P4: no pide nada más. La hora de vencimiento ya viene calculada al crear la señal y el cron solo la compara
  con la hora actual.
- RF-26 · P1: sí. `slippage_r` mide solo la salida contra el nivel de la orden, positivo si fue peor, y queda vacío en
  las salidas a mercado. El deslizamiento de la entrada va dentro del costo total.
- RF-26 · P2: costo total es todo lo que el cierre real perdió frente al plan: deslizamiento de entrada, deslizamiento
  de salida y swap. Puede salir negativo.
- RF-26 · P3: sí. El dólar observado entra como sexto dato opcional de `cerrar_posicion`. Sin él, el resultado en pesos
  queda vacío y el cierre se registra igual.
- RF-26 · P4: sí. El swap se ingresa positivo cuando se pagó y negativo cuando se abonó, aunque OANDA lo muestre al
  revés. La pantalla lo explica al lado del campo.
- RF-26 · no estaba preguntado: «Ejecuté» quiere decir «coloqué la orden» (Flujo C). Si la orden no se llenó antes de
  vencer, se cierra con el motivo `no_llenada` («No se llenó»): la señal queda `cancelada` y la posición queda sin
  resultado y fuera de las métricas. RF-33 lo ofrece en «Cerré».

**Bloque 2 · ingesta y detección (RF-21, RF-23, RF-38).**
- RF-21 · P1: el aviso no cambia. `ingest` guarda `alert_name` = `s` solo como llave anti-duplicados; el nombre
  `e5_xauusd_1d` lo arma `detectar` desde la combinación activa del activo y lo escribe en `alertas_tv`.
- RF-21 · P2: tv-sim no pasa el filtro de IP en `dev`, a propósito: no se abre ninguna excepción. Contra `dev` solo
  comprueba que el filtro rechaza (403). La punta a punta se hace en local y con una alerta real.
- RF-21 · P3: confirmado. `payload` llega sin `k` y `symbol` trae `sym` tal cual (`XAUUSD`, sin «OANDA:»).
- RF-23 · P1: no se agrega la columna. El capital se despeja exacto de cada operación del fixture y con él se reconoce
  el escalón.
- RF-23 · P2: el orden fijo es el del backtest: mismo activo, viernes, veto macro, dirección, escalera, tamaño y
  portafolio.
- RF-23 · P3: vale la escalera de radar-core reconstruida con las posiciones, como el backtest: el riesgo baja apenas
  hay una racha o un tope, también a mitad de semana. `parametros_semana` queda como foto informativa.
- RF-23 · P4: igual que el oro: `detectar` crea la señal y avisa; EUR/USD y BTC 4h se llevan en papel con «Ejecuté» o
  «Ignoré», no se rechazan. Una señal de BTC 4h vale hasta el fin de la próxima ventana de Sergio (21:40 de Chile), con
  la regla anti-persecución de RN-41 (D-13).
- RF-23 · P5: ya está resuelto: RF-21 amplía el gate con las pruebas y el `deno check` de todas las Edge Functions. No
  depende de RF-39.
- RF-23 · P6: en esta tanda queda como está: +24 h, y +72 h el viernes. Se acepta el error de 1 hora en los cambios de
  hora y en feriados.
- RF-23 · P7: una señal rechazada no avisa: solo queda en el historial de hoy y en el journal.
- RF-23 · P8: clústeres y dirección USD salen de `parametros` (como RF-25). `clase` y `stop_tope_pct` van como columnas
  espejo de `activos`.
- RF-23 · P9: sí. Todo aviso procesado (ninguna, largo o corto) actualiza el latido.
- RF-23 · P10: sí. Todo evento de alto impacto veta todos los activos, como el backtest. Solo FOMC, CPI y NFP se cargan
  como «alto»; el BCE se anota pero no veta (RN-34).
- RF-38 · P1: basta con probar en local. `ingest` de `dev` no acepta IPs extra por ningún camino.
- RF-38 · P2: son archivos de aviso (un JSON con los campos del aviso, sin `k`), no la tabla de 20 operaciones. El
  ejemplo inventado lo deja INT-1, fuera de `fixtures/e5/`.
- RF-38 · P3: `t` número en milisegundos, `sym` sin prefijo y el nombre de la alerta no viaja. Ceden los supuestos S1
  y S2 de la spec de RF-23.
- RF-38 · P4: sí. Se usa `node scripts/tv-sim.ts` (§12.3).

**Bloques 3 y 4 · guardián, notificaciones y n8n (RF-24, RF-29, RF-31, RF-37).**
- RF-24 · P1: no en esta versión. Sin API del bróker el guardián no lo detecta; el gap se registra al marcar «Cerré»
  con el precio real.
- RF-24 · P2: para partir, sin dato = de lunes a viernes. Los feriados van en un pedido aparte; se acepta un «sin
  latido» falso el 25 de diciembre y el 1 de enero.
- RF-24 · P3: sí. El aviso trae el precio exacto de BE, calculado con radar-core, y el guardián guarda en su evaluación
  la financiación estimada que usó.
- RF-24 · P4: depende de la variante de gestión aprobada en `combinaciones`: con BE avisa el BE; con trailing propone
  el stop nuevo con el mismo cálculo de radar-core; sin BE no avisa nada. Se opera lo que se backtesteó.
- RF-24 · P5: ya lo resuelve RF-21, que amplía el gate.
- RF-24 · P6: cuenta la vela de 4h que cierra el día de BTC (00:00 UTC) y la EMA50 diaria, como el backtest. Mientras
  el Pine de 4h no mande la EMA50 diaria, en BTC esa regla no se evalúa (es solo papel).
- RF-29 · P1: sí, con tres cambios: el aviso de BE se titula «MOVER STOP», no «CERRAR»; el 🔴 dice «El aviso de señal»
  o «El aviso de cierre», no la palabra interna; y el activo va corto («ORO»), sin paréntesis. Además, «caída» en vez de
  «drawdown» y las horas en hora de Chile.
- RF-29 · P2: el 🟠 muestra la financiación estimada que guarda el guardián (RF-24 P3), con la palabra «estimada». Si
  no hay dato, ese tramo se omite.
- RF-29 · P3: sí. `paso_unidad` va en `activos` y el 🟢 muestra la unidad.
- RF-29 · P4: sí. Si la fila ya no está pendiente, `RD-notificar` termina sin enviar. Sus llamadas a Resend y Pushover
  cortan antes de 60 segundos.
- RF-29 · P5: lo resuelve RF-35 con la RPC `reintentar_notificacion(id)`, solo para el dueño.
- RF-29 · P6: lo suma RF-31 al paso `test` del gate (`scripts/producto/gate-paso.mjs`).
- RF-31 · P1: `estado_sistema()` va en RF-35; la Edge Function `semana` en RF-31; el bucket `informes` en RF-28; el
  formato y el lector del CSV de eventos en RF-31. Las fechas reales las carga Sergio cada trimestre. El sesgo macro
  queda vacío en esta tanda.
- RF-31 · P2: vale así. Todos los textos se arman en `RD-notificar` con las plantillas de RF-29; RF-31 copia las
  plantillas compiladas a un nodo, con su prueba de identidad.
- RF-31 · P3: sí, pero lo suma la misma RF-31 en `gate-paso.mjs`, no RF-39.
- RF-31 · P4: manda el Flujo E: cada 15 minutos de 19:30 a 21:00 de Chile (§9.2).
- RF-31 · P5: sí. `estado_sistema()` devuelve cada problema una sola vez al día.
- RF-31 · P6: sí. El informe sale igual, con las métricas y la línea «Sin narrativa este mes.»
- RF-31 · P7: sí. Lo suma `infra/n8n/README.md` y lo toma RF-31, solo para la instancia de pruebas.
- RF-31 · P8: manda RF-29: cuerpo `{"notificacion_id"}`, `marcar_notificacion(id, 'enviada' o 'fallida', error)` y
  callback con firma. RF-31 se ajusta.
- RF-37 · P1: al mover `RD-despertador` a la instancia de pruebas, en una tarea aparte. En esta tanda no se toca.
- RF-37 · P2: ese cron queda sin check propio y sin escribir una fila por minuto.
- RF-37 · P3: sí. El cron de RF-28 se llama `refrescar_metricas` y escribe `jobs_runs` con ese nombre.
- RF-37 · P4: sí. `redactar` usa el envoltorio común y el Sentry de RF-37, sin registrar dos veces.
- RF-37 · P5: sirven, con dos cambios: `vencer_senales` con 30 minutos de gracia y healthchecks avisa por correo, no
  con alarma.

**Bloque 5 · informe mensual y pausa (RF-28, que estaba bloqueada).**
- RF-28 · P1: vale RN-46: la caída propone pausa aunque haya menos de 8 operaciones. El mínimo de 8 es solo para el PF.
  Con E5 (unas 7 operaciones al año entre las tres combinaciones) la otra lectura no propondría pausa nunca.
- RF-28 · P2: la caída máxima de la corrida de diseño (2005–2018; en BTC, 2017–2021) de esa misma combinación.
- RF-28 · P3: por combinación, acumulada desde el máximo de capital de esa combinación. El PF del mes también es por
  combinación y la propuesta va por fila.
- RF-28 · P4: vale la definición propuesta, con el límite de 25 días y, si una vela toca stop y objetivo, cuenta como
  stop. Las dos cifras solo informan; no entran en la regla de pausa.
- RF-28 · no estaba preguntado: en esta tanda la propuesta de pausa solo informa. Si Sergio la acepta, ignora las
  señales de esa combinación; que `detectar` las frene sola es un pedido aparte.
- RF-28 · **29-dic-2026, antes de construir el bloque**: con las cuatro respuestas ya fijadas, tres revisiones
  independientes (coherencia de la Spec, estadística y datos) encontraron que la regla, tal como quedaba escrita,
  podía no proponer pausa nunca. Tres razones, y lo que se decidió:
  - La rama del PF mensual es inalcanzable con este ritmo (6,4 operaciones al año entre las tres combinaciones; la
    probabilidad de juntar 8 en un mes en una combinación es de 9 en 100 millones). Se deja escrito: en v1 la pausa es
    en los hechos **solo una regla de caída**, y el bloque 4 de la Tanda 3 no puede dar por probada la rama del PF con
    datos reales.
  - La escalera de RN-02 ya frena la cuenta en 6 % y la apaga en 10 %, así que un umbral por encima de ~8 % llega
    después de que el sistema se frenó solo. **Decisión de Sergio del 29-dic-2026: el umbral se acota al rango
    3 %–8 %** (RN-46).
  - La caída máxima crece con la raíz del número de operaciones, y la corrida de diseño cubre más operaciones de las
    que la combinación junta en vivo por años: en los primeros años el «1,5 ×» exige de hecho ser ~4 veces peor que el
    diseño. **Queda pendiente** si la vara se escala por `√(operaciones en vivo ÷ operaciones de diseño)`, con tope en
    el 1,5 × original y piso de 5 operaciones cerradas; mientras no se decida, se asume por escrito que la regla es
    poco sensible los primeros años, que EUR/USD 1d difícilmente la alcance y que en BTC 4h la rama de la caída es
    inerte (1 operación en siete años).
  - Marco honesto que el informe debe dejar claro: con ~6,4 operaciones al año harían falta ≈ 51 operaciones (≈ 8 años)
    para detectar que la ventaja se dio vuelta. **RN-46 es un piso de seguridad, no un monitor**; una cifra mensual
    mala no es un veredicto.
  - La vara de diseño es la variante `sin_be` con veto macro, que no es necesariamente la gestión con la que la
    combinación opera en vivo. La cifra sirve igual; queda escrito para que nadie la lea como equivalente.
- RF-28 · P4, al construir: las dos cifras contrafactuales son **cotas inferiores** («al menos N»), no conteos, y el
  informe publica aparte los empates sin resolver. Las velas que traen señal **no** traen el máximo y el mínimo reales
  de la vela —en largo `lo` es el techo roto y en corto `hi` es el piso (`pine/e5_radar.pine`)—, así que quedan fuera
  del cálculo contrafactual.

**Bloque 6 · Pine (RF-30).**
- RF-30 · P1: basta así. El Pine no manda «cerrar»: el cierre lo decide el guardián con el cierre y la EMA50 que ya
  vienen en cada aviso.
- RF-30 · P2: sin órdenes simuladas en el gráfico.
- RF-30 · P3: en dos partes: los indicadores del Pine se comparan a 1e-6 contra radar-core calculado sobre las mismas
  velas que exporta TradingView; la señal, contra los fixtures (90 % o más). La diferencia de precios con el backtest
  se informa.
- RF-30 · P4: nadie en esta tanda. La versión viaja en `v` y el hash queda en git. Registrar cada alerta con su hash y
  su vencimiento es un pedido aparte.
- RF-30 · P5: `alert_name` no viaja; `t` es el cierre de la vela en milisegundos UTC; `sym` es el ticker sin prefijo y
  `activos.instrumento_vivo` lleva ese mismo texto; `hi` y `lo` quedan como en el supuesto S1 de la spec de RF-30 (con
  señal son el tramo de la ruptura; sin señal, el máximo y el mínimo de la vela).

**Bloque 7 · redactor (RF-27).**
- RF-27 · P1: las 5 líneas son: 1) compra o venta y precio de entrada con su tipo de orden; 2) stop y objetivo; 3)
  tamaño en pasos; 4) riesgo real en % del capital; 5) margen usado en %. Sin vencimiento ni fechas: los muestra la
  tarjeta.
- RF-27 · P2: basta con la explicación vacía y la marca de rechazada. La pantalla arma la plantilla; no se guarda.
- RF-27 · P3: no avisa por correo ni Pushover. Se muestran en la pantalla Señales, bajo la explicación, en ámbar y con
  texto; RF-32 lo suma.
- RF-27 · P4: se revisa al construir con `pnpm view`. Si no existe la serie 1.8.x, se fija la última 1.x exacta y se
  corrige §2.2.
- RF-27 · P5: no aplica: el texto fijo mide menos de 512 tokens. Queda sin caché.
- RF-27 · P6: 60 casos con error plantado, 20 de cada tipo (stop en el lado equivocado, objetivo en 3R, riesgo de
  1,5 %). Aprueba con 57 de 60.
- RF-27 · P7: sí, basta con eso.

**Bloque 8 · pantallas (RF-32 a RF-36).**
- RF-32 · P1: sí, los textos quedan como vienen.
- RF-32 · P3: sí. Un solo formato de precios, el del correo, que la pantalla reutiliza. Si no se puede compartir, dos
  copias con una prueba que exige el mismo resultado.
- RF-32 · P4: «Sin posición abierta en el activo», «Fin de semana», «Veto macro», «Dirección permitida», «Escalón de
  riesgo y topes», «Tamaño ejecutable» y «Clúster y riesgo abierto».
- RF-33 · P1: «Mover stop» se construye: la RPC `mover_stop()` va en RF-26 y el botón en RF-33. Solo a favor: en compra
  el stop solo sube y en venta solo baja. En contra se rechaza y queda la marca de desviación con su motivo en la
  posición; no se crea una tabla nueva.
- RF-33 · P2: la pantalla muestra la financiación estimada que guarda el guardián (RF-24 P3), con la palabra
  «estimada». Si no hay dato, «—». El swap real se ingresa al cerrar.
- RF-33 · P4: sí, con un cambio: «BE según la variante aprobada» pasa a «Mover el stop a breakeven (BE)». Se suma el
  motivo de cierre «No se llenó».
- RF-34 · P1: sí. Una fila por combinación y mes, cada una con su propuesta de pausa (RF-28 P3).
- RF-34 · P2: las cuatro columnas de la Spec más el activo y el resultado en CLP. La del swap se titula «Swap pagado
  USD (ya descontado del resultado)».
- RF-34 · P3: todas las operaciones cerradas en un solo archivo.
- RF-35 · P1: sí a los textos y a la regla.
- RF-35 · P2: sí. Una señal también cuenta como latido (RF-23 P9).
- RF-35 · P3: `estado_sistema()` la construye RF-35, reutilizando `semaforo_alertas_tv()`.
- RF-35 · P4: los pone RF-32, que ya crea el marco común y el menú.
- RF-35 · P5: en esta tanda nadie la carga: sin fecha, la alerta se ve «Sana». Anotar el vencimiento va en el mismo
  pedido aparte de RF-30 P4.
- RF-36 · P1: «el mismo mes» se cuenta en hora de Chile, no en UTC.
- RF-36 · P2: sí. Se guarda si la versión fue de emergencia, junto a su motivo.
- RF-36 · P3: sí, texto propio: «Ya publicaste una versión este mes. Si es una emergencia, marca Emergencia y escribe
  el motivo.» El error de formato dice: «El borrador tiene un error de formato. Revisa comas, comillas y llaves.»
- RF-36 · P5: para la versión 1 sirve editar el texto, con la comparación contra la versión vigente. El formulario por
  campo es un pedido aparte.
- RF-36 · P6: el motivo es obligatorio siempre, una línea.

**Bloque 9 · despliegue (RF-39, que estaba bloqueada por el candado de `.github/`).**
- RF-39: sí a los dos cambios, aplicados por una sesión con el OK de Sergio en un PR aparte a `dev` (PR 142):
  `supabase db lint` en `supabase-test.yml` y el `if:` del job `desplegar` de `supabase-deploy.yml`, que solo arranca en
  `dev` y `main`. Al bloque 9 le quedan la prueba y el brain.
- RF-39 · P1: no es de RF-39: lo suma RF-31 (RF-31 P3).
- RF-39 · P2: RF-39 no toca `verify_jwt`. RF-23, RF-24, RF-27 y `semana` fijan su sección en `supabase/config.toml`
  con `verify_jwt = false`, porque validan la clave ellas mismas; INT-1 lo prueba en vivo.

**Bloque 10 · integración (INT-1).**
- INT-1 · P1: (a) oro `XAUUSD` y EUR/USD `EURUSD` en OANDA; BTC 4h en el gráfico `BINANCE:BTCUSDT`, el mismo dato del
  backtest (es solo el gráfico del papel; no elige exchange para operar). El gráfico de la pantalla usa
  `activos.broker`, no «OANDA» fijo. (b) Con dos combinaciones activas en un activo, `detectar` no elige: deja el error
  y no crea señal.
- INT-1 · P2: confirmado. Estrategia y timeframe salen de la única combinación activa del activo.
- INT-1 · P3: no. El aviso sigue con sus 13 campos; el guardián no revisa si se tocó el stop.
- INT-1 · P4: la base, dentro de `marcar_notificacion` (RF-29): cuando el primer aviso de la señal queda enviado, la
  señal pasa de `nueva` a `notificada` en la misma transacción.
- INT-1 · P5: al entrar con el enlace del correo se llega a `/radar`, y cada consola trae un enlace a la otra. Lo hace
  RF-32.
- INT-1 · P6: sí. Se arreglan además estos choques entre specs: RF-33 y RF-35 usan la misma migración 0021; RF-32 y
  RF-33 crean `grafico-tradingview.tsx` con firmas distintas; RF-32 y RF-35 agregan la misma función a
  `lib/formato.ts`.
- INT-1 · P7: van en esta tanda: el paso a `notificada` en RF-29, `estado_sistema()` en RF-35 y `semana` en RF-31.

## 4.7 Tanda 3 · Ajustes del radar

La Tanda 2 entró a `dev` el 25-dic-2026 con 8 de sus 10 bloques listos. Quedaron fuera RF-28 (su spec estaba bloqueada)
y lo que las respuestas de §4.6 cambian respecto de los supuestos con que se construyó. Sergio decidió el 25-dic-2026
que todo eso entra en **una tercera tanda de la fábrica**, en un solo PR, y no como tareas sueltas.

**Alcance.**
- **RF-28 completa** (informe mensual y regla de pausa), con RN-46 y las respuestas del bloque 5 de §4.6.
- **De las demás RF de la lista, solo la diferencia** entre el código que está en `dev` y lo que dicen §4.6 y las
  secciones corregidas en la v1.2.12 (§5.7, §6.2 a §6.4, §7.6, §8.3, §9.2, §12.3). La spec de cada RF compara primero
  el código con esas respuestas: lo que ya cumple no se toca ni se reescribe, y sus pruebas siguen pasando.
- **Fuera:** RF-22, RF-25, RF-35, RF-38 y RF-39, que no tienen cambios pedidos. Si al escribir una spec aparece una
  diferencia con §4.6 en una de ellas, se anota en los pendientes del PR y no se construye.

**Reglas de esta tanda.**
- Las migraciones 0001 a 0022 ya están aplicadas en `iapro-dev` y no se editan: todo cambio de esquema va en una
  migración nueva, desde la 0023, con su pgTAP.
- No cambia ninguna regla de trading, parámetro pre-registrado ni criterio de aprobación. `pine/e5_radar.pine` solo se
  toca si una respuesta de §4.6 lo pide para esa RF.
- Las preguntas ya están respondidas en §4.6. Una spec solo abre una pregunta nueva si §4.6 no la cubre.

**Guía de lo que cambia** (para ubicar; manda §4.6):

| RF | Qué revisar contra §4.6 |
|---|---|
| RF-20 | `check` de `notas_journal`; columnas `clase`, `stop_tope_pct`, `paso_unidad` y la unidad del costo en `activos`, que `pnpm backtest subir` copia; `instrumento_vivo` y `broker` por migración; versión 1 de `parametros` por migración con prueba de igualdad; `emergencia` en `parametros` |
| RF-26 | `mover_stop()` (solo a favor, con marca de desviación); motivo de cierre `no_llenada`; sexto dato opcional de `cerrar_posicion`; signo del swap |
| RF-21, RF-23 | contrato del aviso (`t` en milisegundos UTC, `sym` sin prefijo, el nombre de la alerta no viaja y lo arma `detectar`); latido con todo aviso; vigencia de la señal de BTC 4h; la rechazada no avisa; veto macro de RN-34 |
| RF-24 | precio exacto de BE y financiación estimada guardada; aviso según la variante de gestión aprobada; regla de la EMA50 en BTC 4h |
| RF-29 | paso a `notificada` dentro de `marcar_notificacion`; textos de RF-29 P1; financiación «estimada» en el 🟠; unidad del paso en el 🟢 |
| RF-31, RF-37 | horario del watchdog (§9.2) y un problema una sola vez al día; pruebas de `scripts/n8n` en el gate; gracias de healthchecks de RF-37 P5; cron `refrescar_metricas` |
| RF-28 | toda la RF: vista `metricas_mensuales`, propuesta de pausa por combinación (RN-46), bucket `informes`, `RD-informe` y el informe sin narrativa si Claude falla |
| RF-30 | paridad en dos partes (indicadores a 1e-6 sobre las velas de TradingView; señal contra los fixtures) |
| RF-27, RF-32 | incoherencias del redactor en ámbar bajo la explicación; gráfico según `activos.broker`; un solo formato de precios |
| RF-33 | botón «Mover stop»; «Cerré» con «No se llenó»; textos de RF-33 P4; financiación estimada |
| RF-34 | una fila por combinación y mes con su propuesta de pausa; columnas del CSV |
| RF-36 | «el mismo mes» en hora de Chile; versión de emergencia con su motivo; textos de RF-36 P3; motivo obligatorio |

**Bloques.**

| k | Bloque | RF | Base |
|---|---|---|---|
| 1 | esquema y RPC | RF-20, RF-26 | sí |
| 2 | ingesta y detección | RF-21, RF-23 | sí |
| 3 | guardián, notificaciones y n8n | RF-24, RF-29, RF-31, RF-37 | no |
| 4 | informe mensual y regla de pausa | RF-28 | no |
| 5 | Pine y paridad | RF-30 | no |
| 6 | redactor y pantallas | RF-27, RF-32, RF-33, RF-34, RF-36 | no |
| 7 | integración | INT-1 | no |

La integración (INT-1) repite la punta a punta de la Tanda 2 con los ajustes dentro y arregla los choques entre specs
de INT-1 P6 que sigan vivos.

---

# 5. Estrategias y reglas de trading

Reglas normativas (RN). Son **idénticas** en el backtest, en `detectar`, en `guardian` y en el Pine; viven una sola
vez en `radar-core` y en `params.yaml`; el Pine las copia y se verifica con fixtures. Cambiarlas es cambiar la Spec y
una versión nueva de parámetros.

## 5.1 Reglas comunes

| ID | Regla | Valor | Por qué |
|---|---|---|---|
| **RN-01** | Capital simulado y real | 5.000 USD (cómodo); 3.000 USD mínimo. El backtest repite la corrida base con 3.000 para ver qué deja de ser ejecutable | Decisión del 13-nov; con 2.000 el oro deja de ser ejecutable al 1 % |
| **RN-02** | Riesgo por operación con escalera por drawdown | 1 % del capital. DD 0–4 % → 1 % · 4–6 % → 0,75 % · 6–8 % → 0,5 % y sin entradas el resto del mes · ≥ 10 % → cero y revisión. Se sube un escalón cuando el DD vuelve al umbral anterior y hay ≥ 5 operaciones cerradas en el escalón. 3 pérdidas seguidas → 0,5 % hasta 2 ganancias; 5 → una semana de pausa. Semana a −3 % → sin entradas. Máximo 2 entradas por día y 4 por semana | Es la regla que se operará |
| **RN-03** | Tamaño en pasos del broker | `pasos = floor(riesgo ÷ (distancia × valor_por_paso))` con los pasos reales de OANDA (índices 0,01 USD/pt; oro 0,1 oz; EUR/USD 1 unidad o 0,01 lote según D-02). La operación se **salta** si el riesgo real queda fuera de 0,7–1,1 % (se lee como 70 %–110 % del riesgo del escalón vigente de RN-02; v1.2.15) o el margen supera 25 % del capital libre | Lo no ejecutable no se cuenta como operado |
| **RN-04** | Posiciones y clústeres | Máximo 3 posiciones; 1 por clúster en la misma dirección. Clústeres: `risk_on = {S&P, Nasdaq, BTC}`, `anti_usd = {EUR/USD largo, oro largo, largos risk-on}`. Riesgo abierto (con el stop actual; BE aporta 0) + 1 % ≤ 3 %. Riesgo neto en dirección USD ≤ 2 %. Margen usado ≤ 30 % del capital; nocional total ≤ 3× | Curva de portafolio, no 15 curvas sueltas |
| **RN-05** | Timeframe | Diario es el principal. El 4h gana solo si `Score_4h ≥ 1,5 × Score_diario` **y** PF neto ≥ 1,3 con entradas retrasadas a la siguiente ventana operable **y** DD P95 ≤ 25 % **y** rutina de ≤ 2 ventanas al día. `Score = expectativa neta (R) × operaciones/año × fracción ejecutable ÷ horas/año` | Una ventana al día es lo compatible con un empleo |
| **RN-06** | Entrada | Buy-stop (sell-stop) en el máximo (mínimo) del tramo ± 0,1 ATR, válida hasta el próximo cierre; llenado al nivel, o al open si hay gap | Igual que la orden bracket en vivo |
| **RN-07** | Stop inicial | Mínimo (máximo) del tramo o 1,5 × ATR(14), el más amplio. Tope 2,5 % del precio en índices y oro, 1,2 % en EUR/USD; si lo supera, no se opera | Fuera del ruido, dentro de lo ejecutable |
| **RN-08** | Objetivo | 2R. E3: media de Bollinger (SMA20), exigiendo ≥ 1,0R | Comparable entre estrategias |
| **RN-09** | Gestión | Variable declarada `{sin_be, be_1r, be_1_5r, trailing_2atr_tras_1r}`; se elige la mejor en el agregado in-sample por estrategia y queda fija. BE = entrada + costos ida y vuelta + swap acumulado, nunca el precio exacto | Único grado de libertad, declarado de antemano |
| **RN-10** | Salidas por tiempo | Día 15 calendario desde el llenado sin tocar +1R → cerrar al cierre; día 25 → cerrar siempre | Acota la financiación a ≤ 0,20R |
| **RN-11** | Salida de tendencia | Cierre diario contra la EMA50 → cerrar (E1, E2 y E5; no en E3) | Regla dura del guardián v1 |
| **RN-12** | Fin de semana | Sin llenados nuevos en índices, oro y plata el viernes (la señal del jueves no se coloca; la del viernes se coloca para el lunes, RN-37); riesgo abierto en CFD cruzando fin de semana ≤ 2 %; evento de alto impacto lunes o martes y posición no en BE → reducir 50 % el viernes (Fase 3 en backtest; en v1 solo aviso) | Presupuesto de gap |
| **RN-13** | Veto macro | Sin entradas en las 24 h previas a FOMC, CPI, NFP (fechas históricas en `events/`). Se prueba con y sin veto; si empeora PF, se quita (queda en `params.yaml` como `veto_macro: true/false` tras el bloque «veto») | Prudencia medida, no asumida |
| **RN-14** | Dirección | Largos y cortos en índices, oro y EUR/USD; BTC solo largos (spot) | BTC spot no permite cortos |
| **RN-15** | Costos por operación | Medio spread + slippage por instrumento: S&P 0,5–1 pt · Nasdaq 1,5–3 pt · oro 0,3–0,5 USD · EUR/USD 1,0–1,4 pips · BTC 0,1 % + 0,05 %. El backtest usa el valor alto del rango | Pesimista a propósito |
| **RN-16** | Financiación | `nocional × tasa / 365 × días calendario`; triple el viernes en índices y el miércoles en oro y forex. Índices largo 6,39 % (SOFR 3,89 % + 2,5 %), corto −1,39 % (recibe); oro largo 6 % hasta confirmar; EUR/USD largo 2,9 %, corto −0,9 %; BTC spot 0 | El costo dominante del swing en CFD |
| **RN-17** | Actualización de tasas | Las tasas viven en `instruments.yaml` (backtest) y `activos` (radar) con `tasa_revisada_el` y `fuente`. Se revisan **el primer sábado de cada mes** con la página de financiación de OANDA y la SOFR vigente; un cambio es una versión nueva de parámetros, nunca una edición | Lo escrito a mano envejece |
| **RN-18** | Indicadores con semilla Pine | EMA α = 2/(n+1) sembrada con la SMA de las primeras n velas; RSI y ATR con RMA de Wilder (α = 1/n) sembrada con SMA; `tr[0] = high − low`; desviación **poblacional** (ddof = 0) en Bollinger. Tolerancia 1e-6 relativa tras el warmup | Un RSI «de pandas» no es el de TradingView en las primeras 150 velas |
| **RN-19** | Alineación de velas | La vela diaria cierra al cierre de sesión del símbolo (17:00 NY para OANDA); `instruments.yaml` guarda `session_close_utc` (con horario de verano) por activo; Dukascopy se baja en 1h y se re-muestrea con ese offset; Binance 4h ya coincide con TradingView. El desfase con los índices cash (16:00 NY) se calibra en demo antes del papel (D-03) | El puente entre backtest y vivo |

## 5.2 Las estrategias

E1 es la candidata principal; E2 y E3 se corren porque cuesta lo mismo, pero solo se construye Pine para la que apruebe.

**RN-20 · E1 · Pullback en tendencia**

| Regla | Largos | Cortos |
|---|---|---|
| Tendencia (mismo timeframe) | Cierre > EMA50 > EMA200 | Cierre < EMA50 < EMA200 |
| Tramo de retroceso | 1 a 5 velas consecutivas con mínimo ≤ EMA20 y cierre ≥ EMA50 | Máximo ≥ EMA20 y cierre ≤ EMA50 |
| RSI(14) en la última vela del tramo | 40 a 55 | 45 a 60 |
| Filtro de extensión | Cierre a no más de 1 ATR de la EMA20 | Igual |
| Entrada | Buy-stop en máximo del tramo + 0,1 ATR | Sell-stop en mínimo del tramo − 0,1 ATR |
| Stop | Mínimo del tramo o 1,5 ATR | Máximo del tramo o 1,5 ATR |

Parámetros base: EMA 20 / 50 / 200, RSI 14, ATR 14 × 1,5, tramo máximo 5 velas. Esperable 5–10 operaciones al año por
activo en diario, 15–30 en 4h.

**RN-21 · E2 · Ruptura con expansión de rango**

| Regla | Largos | Cortos |
|---|---|---|
| Tendencia | Cierre > EMA200 | Cierre < EMA200 |
| Ruptura | Cierre > máximo de las últimas 20 velas diarias (120 en 4h) | Cierre < mínimo de las últimas 20 |
| Expansión | Rango de la vela (máximo − mínimo) ≥ 1,2 × ATR(14) | Igual |
| Filtro de extensión | **Retirado en v1.2.4** (ver abajo): la extensión ya la penaliza el stop, anclado al nivel roto | Igual |
| Sesión (solo 4h) | Vela de señal cierra entre 07:00 y 21:00 UTC; BTC sin filtro | Igual |
| Stop | Bajo el nivel roto o 1,5 ATR, el más amplio | Sobre el nivel roto o 1,5 ATR |

Sin volumen como condición: en CFD y forex es volumen de ticks de un solo broker y a veces `na`.

**Por qué se retiró el filtro de extensión (v1.2.4, decisión de Sergio del 23-dic-2026).** Medía la distancia del cierre
a la EMA20, que es la media de las mismas 20 velas cuyo máximo se acaba de romper: por construcción, un cierre que
supera el máximo de esas velas está muy por encima de su promedio, y la condición de expansión lo aleja todavía más. Con
el umbral en 2 ATR, el filtro rechazaba el **76,7 %** de las velas que ya habían pasado tendencia, ruptura y expansión,
y la mediana de esa distancia (2,60 ATR) quedaba **por encima del propio umbral**: no rechazaba casos raros, rechazaba
el caso típico de lo que E2 busca. En E1 la EMA20 tiene sentido porque el pullback vuelve a la media; en una ruptura
significa lo contrario.

No se reemplazó por otro umbral, porque elegirlo mirando cuántas señales produce es lo que RN-31 prohíbe. **La función
anti-persecución queda cubierta por el mecanismo que ya existe:** el stop de E2 se ancla al nivel roto, así que un
cierre más alejado produce automáticamente un stop más amplio, que reduce el tamaño (RN-03) y, si supera el tope del
activo, descarta la operación (RN-07). Medido sobre los fixtures, ese tope descarta el **35,6 %** de las rupturas, más
de lo que el filtro retirado dejaba pasar (24,4 %), de modo que la protección no se afloja: cambia de mecanismo, de uno
arbitrario a uno proporcional. La hipótesis queda escrita **antes** de la corrida y no se reajusta según su resultado
([análisis](../brain/analisis/E2-por-que-casi-no-dispara.md)).

**RN-22 · E3 · Reversión en rango**

| Regla | Largos | Cortos |
|---|---|---|
| Sin tendencia (normalizado por volatilidad) | \|EMA50 − EMA200\| < 1,0 × ATR(14) diario y \|EMA50 − EMA50 hace 10 velas\| < 0,5 × ATR | Igual |
| Extremo | RSI(14) < 30 y cierre bajo la banda inferior de Bollinger (20, 2) | RSI > 70 y cierre sobre la banda superior |
| Confirmación | Vela siguiente cierra dentro de la banda | Igual |
| Objetivo | Media de Bollinger (SMA20), solo si la distancia es ≥ 1,0R | Igual |
| Stop | 1,5 ATR bajo el mínimo del extremo | 1,5 ATR sobre el máximo |
| Salida por tiempo | 15 velas sin objetivo → cerrar (sin salida por EMA50) | Igual |

Parámetros base: Bollinger 20 / 2, RSI 14, ATR 14 × 1,5.

**RN-42 · E4 · Continuación tras pausa de volatilidad** (v1.2.3, decisión de Sergio del 23-dic-2026)

| Regla | Largos | Cortos |
|---|---|---|
| Tendencia (mismo timeframe) | Cierre > EMA50 > EMA200 | Cierre < EMA50 < EMA200 |
| Pausa | 3 a 6 velas consecutivas con rango (máximo − mínimo) < 1,0 × ATR(14) | Igual |
| Entrada | Buy-stop en máximo de la pausa + 0,1 ATR | Sell-stop en mínimo de la pausa − 0,1 ATR |
| Stop | Mínimo de la pausa o 1,5 ATR, el más amplio (RN-07) | Máximo de la pausa o 1,5 ATR |

Parámetros base: EMA 50 / 200, ATR 14 × 1,5, pausa de 3 a 6 velas. **Sin RSI, sin Bollinger, sin filtro de extensión
y sin filtro de sesión:** tres condiciones, no seis. Esa es la razón de ser de E4 — E2 y E3 no llegaron a muestra
comprobable (337 y 102 señales en catorce años) porque multiplican condiciones raras, y en E2 dos de ellas se pelean
entre sí ([ADR-009](../brain/decisiones/ADR-009-e2-y-e3-no-generan-senales-suficientes.md)).

**Hipótesis, escrita antes de la primera corrida:** en una tendencia ya establecida, varias velas de rango estrecho
son una pausa y no un cambio, así que la salida de esa pausa suele continuar la tendencia. Los valores (3–6 velas,
1,0 ATR, 0,1 ATR de gatillo) se tomaron de los que ya usan E1 y E3, **no** de probar cuál daba mejor resultado, y no
se reajustan según lo que dé la corrida: eso sería ajuste a la muestra
([ADR-010](../brain/decisiones/ADR-010-e4-continuacion-tras-pausa-de-volatilidad.md)).

**RN-43 · E5 · Nuevo máximo o mínimo de 52 semanas** (v1.2.5, decisión de Sergio del 24-dic-2026)

| Regla | Largos | Cortos |
|---|---|---|
| Nuevo extremo anual | Cierre > máximo de las 252 velas anteriores (1.512 en 4h) | Cierre < mínimo de las 252 velas anteriores |
| Entrada | Buy-stop en máximo de la vela de ruptura + 0,1 ATR (RN-06) | Sell-stop en mínimo − 0,1 ATR |
| Stop | Nivel roto o 1,5 ATR, el más amplio, con el tope del activo (RN-07) | Igual |
| Objetivo | 2R (RN-08); cierre contra la EMA50 (RN-11) | Igual |

Parámetros base: ventana 252 velas en diario (52 semanas bursátiles) y 1.512 en 4h, el mismo ×6 que usa E2 (20 → 120);
ATR 14 × 1,5. **Una sola condición:** sin EMA de tendencia, sin expansión de rango, sin filtro de extensión ni de
sesión. El nuevo extremo anual ya es la tendencia por definición (el precio está por encima de todo el último año), y
la anti-persecución la cumplen el stop anclado al nivel roto y el tope de RN-07, como en E2 desde la v1.2.4. En BTC,
que cotiza siete días, 252 velas son unos ocho meses: se acepta, porque RN-23 prohíbe parámetros por activo, igual que
con las 20 velas de E2 y la EMA200.

**Hipótesis, escrita antes de la primera corrida:** el máximo del último año es un ancla para quienes participan del
mercado: cuesta comprar cerca de él, así que la información buena se incorpora despacio y, roto el máximo, el precio
tiende a continuar sin una resistencia técnica previa que lo frene (George y Hwang, 2004, *The 52-Week High and
Momentum Investing*, publicado **antes** del período de diseño 2005–2018). Lo que los datos del proyecto exigen y E5
respeta: las estrategias que disparan en la mitad de las velas (E1 45,8 %, E4 51,8 %) tienen ventaja bruta cero; E5 es
por construcción mucho más selectiva. La ventana es de la literatura, **no** de probar cuál rinde, y no se reajusta
según lo que dé la corrida. Riesgos declarados a priori: muestra escasa en diario (los nuevos máximos anuales se
concentran en 2013–2018 y escasean en 2008–2012), y cortos en índices con la deriva en contra. E5 es el **segundo**
intento nuevo tras E4: con 50 operaciones, dos intentos sin ventaja aprobarían la Puerta 1 por azar un 29 % de las
veces; con 250, un 2,3 %. Si E5 no aprueba, no hay un tercer intento sin revisar antes los criterios
([ADR-012](../brain/decisiones/ADR-012-e5-nuevo-maximo-de-52-semanas.md)).

**RN-23 · Lo que ninguna estrategia hace:** entrar sin el cierre de la vela; abrir una segunda posición en el mismo
clúster; mover el stop en contra; cambiar de parámetros según el activo.

## 5.3 Períodos y pre-registro

| ID | Regla |
|---|---|
| **RN-24** | **Períodos.** Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2017–2021): único lugar donde se tocan parámetros declarados. Prueba (out-of-sample): 2019-01-01 a 2026-11-01 (**BTC: 2022-01-01 a 2026-11-01**, el día siguiente al fin de su diseño: diseño y prueba nunca se solapan; v1.2.15), **una sola corrida**, incluye 2020 y 2022. No vistos: todo el histórico disponible de DAX, USD/JPY, ETH/USDT y plata con los mismos parámetros |
| **RN-25** | **Pre-registro.** Antes de la primera corrida: `params.yaml`, `criteria.yaml`, `instruments.yaml` y `prereg.md` (reglas exactas, variantes permitidas, criterios, expectativa a 6 meses) congelados con `canonical_hash`, tag `prereg-AAAA-MM-DD` y fila en `preregistros`. El bloque «prueba» se niega a correr si no hay pre-registro firmado y se niega a correr **dos veces** (`oos_corrido`). Un fuera de muestra negativo descarta sin discusión. **Re-firma declarada (v1.2.6):** la firma se repite **solo** si `criteria.yaml` declara en `excepciones.refirma` el hash firmado que reemplaza y el motivo, por decisión de Sergio escrita en esta Spec; la ejecuta una vez el workflow al llegar el merge a `dev` (`refirmar_preregistro`, §6.4), nunca si el fuera de muestra ya corrió con el pre-registro vigente, salvo que la declaración traiga `rejuzga_fuera_de_muestra: true` (v1.2.7: para re-juzgar las mismas operaciones con una regla corregida; v1.2.8: también para abrir el fuera de muestra a otra estrategia declarada en RN-44 sin tocar lo ya juzgado; queda anotado en `rejuzga_oos`), y el anterior queda en la tabla, no vigente |

## 5.4 Matriz de corridas y métricas

**RN-26 · Matriz.** Todo corre con un comando; cada corrida queda en `backtests` con su `params_hash`.

| Bloque | Corridas | Descripción |
|---|---|---|
| base | estrategias × combinaciones con datos (5 activos × 2 timeframes, S&P y Nasdaq solo en diario: 8 por estrategia); hoy 5 × 8 = 40 (v1.2.15) | Parámetros base, diseño 2005–2018 (BTC 2017–2021) |
| gestion | 4 variantes × estrategias (agrupado); hoy 4 × 5 = 20 | Elegir la variante de gestión por estrategia (RN-09) |
| veto | con / sin × estrategias; hoy 2 × 5 = 10 | Decide si el veto macro queda (RN-13) |
| sesgo | con / sin × estrategias | Solo si D-01 está resuelto; `usd_bias`, `rates_bias`, `risk_bias` como filtro; queda solo si mejora PF sin subir DD |
| robustez | 6 variantes ±20 % × combinaciones vivas | Pasa / no pasa; nunca se adopta una variante |
| no_vistos | 4 activos × estrategias vivas | Todo el histórico |
| prueba | 1 por combinación viva | Una sola vez, 2019–2026 (BTC 2022–2026, RN-24) |
| portafolio | 1 por estrategia viva | Curva combinada con 3 posiciones y 1 por clúster; Monte Carlo 1.000 remuestreos |
| guardian (Fase 3, después del mes 4) | 5 reglas × combinaciones activas | RN-33 |

**RN-27 · Métricas por corrida:** operaciones; profit factor neto; retorno neto %; drawdown máximo %; acierto %;
ratio ganancia/pérdida; expectativa en R (neta de financiación); t-stat; retorno por año y peor año; mayor ganadora
como % del neto; racha perdedora máxima; costo promedio por operación en R (spread, financiación); días promedio en
mercado; operaciones saltadas por tamaño; Monte Carlo DD P95 (permutación) y PF P5 (bootstrap).

## 5.5 Criterios de aprobación

**RN-28 · In-sample, agrupando los 5 activos con los mismos parámetros.** Todos deben cumplirse; no hay compensación
ni categoría intermedia.

| Criterio | Mínimo | Qué descarta |
|---|---|---|
| Operaciones agrupadas | ≥ 300 | Muestras donde la suerte pesa más que la regla |
| Activos con PF ≥ 1,0 | ≥ 3 de 5 | Estrategias que viven de un solo activo |
| Profit factor neto | ≥ 1,3 | Lo que apenas paga costos |
| t-stat de la expectativa | ≥ 2 | Ventajas no distinguibles de cero |
| Expectativa neta | ≥ 0,2R (≥ 0,35R si la duración media supera 10 días en CFD largos) | Lo que la financiación se come |
| Monte Carlo DD P95 | ≤ 25 % | Sistemas que no se pueden seguir |
| Monte Carlo PF P5 | ≥ 1,1 | Resultados que dependen del orden |
| Peor año | ≥ −8 % | Años que harían abandonar |
| Mayor ganadora | ≤ 25 % del neto | Resultados explicados por un evento |
| Robustez ±20 % | PF > 1,15 y DD < 20 % en las 6 variantes | Accidentes de parámetros |
| No vistos | PF agrupado ≥ 1,1 | Sobreajuste a los activos elegidos |

**RN-29 · Fuera de muestra (una sola vez):** ≥ 50 operaciones agrupadas por estrategia, PF neto ≥ 1,2, DD ≤ 18 %,
expectativa ≥ 0,15R y no menor a la mitad de la del diseño, neto positivo. **Cómo se juzga (v1.2.7):** el bloque prueba
corre, por estrategia, **una corrida agrupada** con todas sus combinaciones vivas juntas (como el diseño en `veto`), y esa
fila `prueba` agrupada es la única que estos criterios juzgan, con la expectativa del diseño agrupado como referencia. Las
corridas `prueba` por combinación se guardan e informan el PF por activo (RN-30), pero no se juzgan solas: con 1 posición
por clúster y 3 en total, una combinación sola nunca junta 50 operaciones en siete años.

**RN-30 · Decisión final.** Por estrategia: `activa` (aprobó diseño, robustez, no vistos y fuera de muestra) o
`descartada`. Por activo dentro de una estrategia activa: se opera donde PF ≥ 1,0 y el tamaño es ejecutable; los demás
se excluyen. **Puerta 1** = al menos una estrategia `activa` en ≥ 3 de 5 activos. No existe «observación».

**RN-31 · Robustez.** Si una variante cercana se desploma (PF < 1,0), la ventaja base era un accidente y la
combinación se descarta aunque la base haya aprobado. Ajustar parámetros hasta que algo apruebe está prohibido: si
E2 pierde con los parámetros base, E2 no sirve.

**RN-44 · Puerta abierta pre-registrada (v1.2.6, decisión de Sergio del 24-dic-2026).** Una estrategia que el diseño
descartó puede seguir a robustez, no vistos, portafolio y prueba **solo** si está declarada en `criteria.yaml`
(`excepciones.puerta_abierta.estrategias`, lista desde la v1.2.8; antes `estrategia`, una sola) **antes** de abrir el
fuera de muestra, con sus parámetros base intactos y con **todas** sus combinaciones de PF ≥ 1,0 en el diseño agrupado,
nunca una selección a mano. La puerta no aprueba el diseño ni cambia su clasificación: la combinación es `activa` solo
si pasa robustez, no vistos y RN-29, y se opera donde PF ≥ 1,0 con la Puerta 1 de RN-30. Si no pasa, la estrategia
queda `descartada`, su fuera de muestra gastado, y no hay ajuste ni tercer intento sin revisar antes los criterios.
Cada estrategia que entra suma un intento a la familia (dos intentos sin ventaja real pasan RN-29 por azar cerca del
6 % de las veces; cinco, cerca del 13 %): el costo se escribe aquí al declararla. Las declaradas son **E5** y **E2**
(v1.2.8: E2 cerró el diseño `descartada` con 437 operaciones y +0,0915R, el 46 % del mínimo; entra tal cual, sin
re-juzgar a E5, para comparar las dos en los mismos datos, decisión de Sergio del 24-dic-2026,
[ADR-015](../brain/decisiones/ADR-015-puerta-abierta-e2-comparada-con-e5.md)). La primera fue **E5**:
descartada el 24-dic-2026 por PF 1,260 (≥ 1,3), expectativa +0,1755R (≥ 0,2R) y PF P5 1,037 (≥ 1,1), aprobada en
muestra, t-stat, DD P95 y peor año; para RN-29 la expectativa del diseño es la del diseño agrupado (+0,1755R). Su
fuera de muestra se corrió el 24-dic-2026 (corrida 51614496930) y se juzgó por combinación por el defecto que corrige la
v1.2.7; se re-juzga **una vez**, agrupado, sobre las mismas operaciones, sin tocar un parámetro
([ADR-014](../brain/decisiones/ADR-014-fuera-de-muestra-agrupado-y-rejuicio-de-e5.md)). La regla se escribió antes de
mirar un solo dato de 2019–2026; mirar primero y decidir después gastaría el fuera de muestra sin valor
([ADR-013](../brain/decisiones/ADR-013-puerta-abierta-e5-y-refirma-declarada.md)).

**RN-47 · Intentos nuevos después de E5 (v1.2.11, decisión de Sergio del 24-dic-2026).** Toda estrategia que se
registre después de E5 se juzga fuera de muestra con **≥ 250 operaciones agrupadas**, no 50: con 50, dos intentos sin
ventaja aprobarían la Puerta 1 por azar un 29 % de las veces; con 250, un 2,3 % (RN-43). El número entra a
`criteria.yaml` con la re-firma de ese intento y **no** re-juzga a E5, ya juzgada con el mínimo vigente. Si el intento
solo compra (sin cortos) en activos con deriva al alza, como los índices, su pre-registro agrega un criterio de
comparación: la expectativa fuera de muestra debe superar la de entrar, con la misma permanencia, en fechas al azar
del mismo activo; sin eso la prueba no distingue una ventaja de la subida del mercado. **No se registra ningún intento
nuevo antes de la Puerta 2** (D-16).

## 5.6 Guardián

**RN-32 · Reglas duras (v1, sin score, sin Claude):** cierre diario contra EMA50 → cerrar (E1, E2, E5); día 15 calendario
sin haber tocado +1R → cerrar; día 25 → cerrar; stop ejecutado con gap → recalcular R real y registrar slippage; BE
solo según la variante aprobada. Se ejecutan al cierre diario y se avisan 🟠; el stop y el objetivo viven en el broker.

**RN-33 · Fase 3 (meses 4–6, en backtest, una regla a la vez; se enciende solo si PF sube y DD no sube, con ≥ 15
salidas):** G2 ATR actual > 2 × ATR de entrada → reducir 50 %; G5 evento de alto impacto en 12 h → reducir 50 % si no
está en BE; G6 giro del sesgo macro → BE; G7 posición correlacionada en contra → cerrar la de menor avance; G3 30
velas sin avance → cerrar (la versión de 10 velas se descarta de antemano). El resultado se carga en `parametros`.

## 5.7 Validaciones del radar (código, antes de emitir)

| ID | Validación | Fuente |
|---|---|---|
| **RN-34** | Veto macro: sin entradas si hay evento de alto impacto en las próximas 24 h. Todo evento de alto impacto veta todos los activos, igual que el backtest (RN-13), y solo FOMC, CPI y NFP se cargan como «alto»; el BCE se anota y no veta, porque el backtest no lo midió (v1.2.12) | `eventos_macro` |
| **RN-35** | Clústeres: máximo 1 por clúster en la misma dirección; riesgo neto en dirección USD ≤ 2 % | `posiciones` abiertas |
| **RN-36** | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posiciones | `posiciones` |
| **RN-37** | Fin de semana: índices, oro y plata no se llenan el viernes; riesgo cruzando fin de semana ≤ 2 %; la señal del jueves no se coloca; la del viernes se coloca el domingo 20:00–21:00 y vale hasta el cierre del lunes | calendario |
| **RN-38** | Tamaño ejecutable: riesgo real 0,7–1,1 % (70 %–110 % del riesgo del escalón vigente, como RN-03) y margen ≤ 25 % del capital libre; si no, `no_ejecutable` con motivo | `activos` |
| **RN-39** | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas por día y 4 por semana | `parametros_semana` |
| **RN-40** | Claude nunca decide: recibe solo el JSON numérico de una señal ya persistida y notificada; no puede cambiar ningún número; una cita que no coincide con el input se rechaza | `redactar` |
| **RN-41** | Protocolo humano: ventana única 21:05–21:40 Chile; checklist de 5 puntos (activo, dirección, tamaño, stop puesto, objetivo puesto); anti-persecución: precio > 0,3 ATR sobre la entrada → `perdida_por_reapertura`; nunca a mercado desde el celular; dos errores operativos al mes → una semana sin operar; > 30 % de señales válidas ignoradas en 4 semanas → pausa y revisión del proceso | journal |
| **RN-45** | (antes RN-42, número que ocupa E4; v1.2.10) Sesgo macro como etiqueta informativa (`usd_bias`, `rates_bias`, `risk_bias`) hasta que el backtest lo apruebe; nunca condición en v1 | D-01 |
| **RN-46** | (antes RN-43, número que ocupa E5; v1.2.10) Pausa determinista mensual, **por combinación** (v1.2.12): PF del mes < 1,0 con ≥ 8 operaciones, o caída acumulada desde el máximo de capital de esa combinación > 1,5 × la caída máxima de su corrida de diseño (sin mínimo de operaciones), con el umbral **acotado al rango 3 %–8 % del capital** (v1.2.14) → `propuesta_pausa`. La propuesta solo informa: no frena a `detectar`; la aplica Sergio como versión nueva de parámetros. **Cómo se mide la caída en vivo** (v1.2.14): con la misma función y el mismo capital base que la corrida de diseño, acumulada desde la primera operación cerrada de esa combinación en el radar, y **no se reinicia** con cada versión mensual de parámetros (solo cuando Sergio acepta una pausa y la combinación vuelve con otra regla). Con 0 operaciones cerradas el estado es `sin_datos`; con 1–4, `insuficiente`; nunca «0,0 %». En esos dos estados y cuando falta la fila de diseño de referencia no hay propuesta, y el informe lo dice | `metricas_mensuales` |

## 5.8 Errores que invalidan un backtest

| Error | Cómo se ve | Cómo se evita en esta Spec |
|---|---|---|
| Mirar el futuro | Acierto > 70 % | Señal con la vela cerrada; entrada en la vela siguiente; timeframe superior desplazado una vela; test de propiedad (RF-05) |
| Costos irreales | PF alto con muchas operaciones pequeñas | RN-15 por instrumento; nunca un 0,05 % genérico |
| Financiación ausente | Aprobada que pierde en real | RN-16 por día; límite 0,20R (RN-10) |
| Tamaño no ejecutable | El 1 % es 0,5 % o 2 % | RN-03 con pasos reales; saltar fuera de 0,7–1,1 % |
| Elegir el mejor de muchos | Decenas de corridas (40 en `base`), se toma la mejor | RN-28 agrupado; Monte Carlo; no vistos; robustez pasa/no pasa |
| Fuera de muestra no ciego | Diseñar sabiendo que oro y BTC subieron | RN-25 pre-registro con hash; una sola corrida (bloqueo en el código) |
| Ajustar hasta que funcione | Parámetros raros | Parámetros redondos; RN-31 |
| Sin curva de portafolio | 15 curvas sueltas | Bloque `portafolio` |
| Pocas operaciones | < 300 agrupadas | RN-28 |
| Cambiar el símbolo | Cash en backtest, CFD en vivo | RN-19 y D-03 (calibración en demo) |
| Una operación explica el 40 % | — | Criterio ≤ 25 % |
| Gestión sin probar | BE a 1R que convierte ganadoras en 0R | RN-09 como variante elegida y fijada |

---

# 6. Modelo de datos (Supabase · Postgres)

Convenciones: nombres en español, `snake_case`; todas las fechas en **UTC** (`timestamptz`); claves `uuid`; `creado_en`
por defecto `now()`; RLS activa en todas las tablas; escrituras solo por RPC `security definer` o service role; la UI
lee con la clave `publishable` bajo RLS. Migraciones en `supabase/migrations/NNNN_*.sql`; nunca cambios en el panel.

## 6.1 Acceso y seguridad (RNF-04)

| Objeto | Qué hace |
|---|---|
| `usuarios (id = auth.uid(), email, rol {dueno, lector}, creado_en)` | Quién puede leer. Un solo `dueno` en v1; la tabla deja la base preparada para más usuarios |
| `es_dueno()` · `es_lector()` | Funciones `stable` para las políticas; `authenticated` lee si es `dueno` o `lector`; escribe solo el service role o una RPC |
| Realtime | Canales privados (`private: true`) con política en `realtime.messages`; Postgres Changes respeta RLS |
| Vault | `supabase_url`, `service_role_key`, `n8n_webhook_secret`: los leen las funciones SQL que llaman a `pg_net` |

## 6.2 Tablas del backtest (Tanda 1)

| Tabla | Columnas principales | Reglas |
|---|---|---|
| `estrategias` | `id (E1/E2/E3)`, `nombre`, `descripcion`, `params_base jsonb`, `activa bool` | Semilla desde `params.yaml` |
| `activos` | `id (spx, ndx, xauusd, eurusd, btcusdt, dax, usdjpy, ethusdt, xagusd)`, `nombre`, `instrumento_vivo`, `broker`, `fuente_datos`, `paso`, `valor_por_paso`, `minimo_nocional`, `margen_pct`, `permite_corto`, `cluster`, `session_close_utc jsonb` (por temporada), `horario_mercado jsonb`, `tasa_largo`, `tasa_corto`, `tasa_revisada_el`, `tasa_fuente`, `spread_costo` (con su unidad), `clase`, `stop_tope_pct`, `paso_unidad`, `no_visto bool` | Espejo de `instruments.yaml`; `pnpm backtest subir` lo sincroniza. `instrumento_vivo` es el ticker sin prefijo y `broker` su bolsa: `XAUUSD` y `EURUSD` en `OANDA`, `BTCUSDT` en `BINANCE` (§4.6) |
| `preregistros` | `id`, `canonical_hash`, `tag_git`, `contenido_md`, `firmado_en`, `firmado_por`, `oos_corrido bool`, `vigente bool`, `reemplaza_a` (v1.2.6), `motivo_refirma` (v1.2.6), `rejuzga_oos` (v1.2.7) | Un solo `vigente`; `firmar_preregistro()` rechaza una segunda firma; `refirmar_preregistro()` solo con la re-firma declarada (RN-25 v1.2.6) y nunca si `oos_corrido`; `oos_corrido` lo pone `pnpm backtest correr --bloque prueba` |
| `criterios` | `version`, `contenido jsonb` (= `criteria.yaml`), `vigente bool` | `clasificar_backtest()` usa el vigente al insertar y guarda `criterios_version` en la fila |
| `backtests` | `codigo`, `estrategia_id`, `activo_id`, `timeframe {1d, 4h}`, `periodo {diseno, gestion, veto, sesgo, robustez, no_visto, prueba, portafolio, guardian}`, `variante`, `params_hash`, `preregistro_id`, `fecha_inicio`, `fecha_fin`, `operaciones`, `saltadas_por_tamano`, `profit_factor`, `retorno_neto_pct`, `drawdown_max_pct`, `acierto_pct`, `ratio_promedio`, `expectativa_r`, `t_stat`, `peor_anio_pct`, `mayor_ganadora_pct`, `racha_perdedora`, `costo_promedio_r`, `dias_promedio`, `mc_dd_p95`, `mc_pf_p5`, `clasificacion {aprobada, descartada}`, `motivo text[]`, `criterios_version`, `csv_url`, `curva_url`, `metrics jsonb`, `creado_en` | `UNIQUE (estrategia_id, activo_id, timeframe, periodo, variante, params_hash)`; trigger `clasificar_backtest()` al insertar |
| `combinaciones` | `id`, `estrategia_id`, `activo_id`, `timeframe`, `decision {activa, descartada}`, `motivo`, `params_hash`, `params jsonb`, `variante_gestion`, `veto_macro bool`, `backtests_ids uuid[]`, `decidido_en`, `decidido_por` | Solo por RPC `decidir_combinacion()`; historial en `combinaciones_historial` por trigger. **Es la única tabla que el radar consulta** |

## 6.3 Tablas del radar (Tanda 2)

| Tabla | Columnas principales | Reglas |
|---|---|---|
| `parametros` | `version serial`, `contenido jsonb`, `motivo`, `vigente bool`, `emergencia bool`, `creado_en`, `creado_por` | Nunca `UPDATE`: fila nueva con `nueva_version_parametros()`; una por mes (hora de Chile) salvo `emergencia`; el motivo es obligatorio siempre (RN-46). La versión 1 es copia exacta de `params.yaml`, cargada por migración |
| `parametros_semana` | `semana (lunes, date)`, `escalon_riesgo_pct`, `drawdown_pct`, `sesgo jsonb`, `calculado_en` | Flujo A |
| `eventos_macro` | `fecha_utc`, `pais`, `evento`, `impacto`, `fuente`, `cargado_el` | `UNIQUE (fecha_utc, evento)`; Flujo A |
| `alertas_tv` | `activo_id`, `alert_name`, `ultimo_latido`, `vence_el`, `estado {sana, sin_latido, por_expirar, expirada}` | La actualiza `detectar` con todo aviso procesado (ninguna, largo o corto); `alert_name` es `<estrategia>_<activo>_<timeframe>` en minúsculas (`e5_xauusd_1d`) y lo arma `detectar` desde la combinación activa; la lee el watchdog |
| `eventos_webhook` | `id`, `alert_name`, `symbol`, `bar_time`, `payload jsonb`, `ip_origen`, `recibido_en`, `procesado_en` | `UNIQUE (alert_name, symbol, bar_time)`; trigger → `detectar`. El aviso no trae el nombre de la alerta: `alert_name` guarda su campo `s` y solo sirve de llave anti-duplicados; `symbol` es `sym` tal cual (sin prefijo); `bar_time` es `t` (cierre de la vela, milisegundos UTC); `payload` va sin `k` |
| `senales` | `id`, `evento_id` (UNIQUE), `combinacion_id`, `activo_id`, `estrategia_id`, `lado {largo, corto}`, `estado {nueva, notificada, ejecutada, ignorada, rechazada, vencida, cancelada}`, `entrada`, `stop`, `objetivo`, `pasos`, `riesgo_real_pct`, `margen_pct`, `input_snapshot jsonb`, `validaciones jsonb[]`, `motivo_rechazo`, `parametros_version`, `params_hash`, `vence_en`, `explicacion jsonb`, `prompt_id`, `llm_rechazado bool`, `creado_en` | Las rechazadas también se guardan; `UPDATE` directo prohibido; estados por RPC y por el cron `vencer_senales()` (cada 15 min, en velas de mercado abierto) |
| `posiciones` | `id`, `senal_id`, `activo_id`, `lado`, `estado {abierta, breakeven, reducida, cerrada}`, `entrada_real`, `stop_inicial`, `stop_actual`, `objetivo`, `pasos`, `atr_entrada`, `sesgo_entrada jsonb`, `abierta_en`, `cerrada_en`, `precio_cierre`, `motivo_cierre {stop, tp, be, trail, t15, t25, ema50, gap, manual, no_llenada}`, `swap_usd`, `costo_total_usd`, `r_planificado`, `r_real`, `slippage_r`, `dias`, `resultado_usd`, `dolar_observado`, `resultado_clp`, `captura_url`, `desviacion bool`, `motivo_desviacion` | Trigger `limite_posiciones()` (3 y 1 por clúster); el stop solo sube (largo) o baja (corto) con `mover_stop()`: en contra se rechaza y queda `desviacion` con su motivo (no hay tabla `violaciones`). `swap_usd` es positivo cuando se pagó. `no_llenada`: la orden colocada nunca se activó; la señal pasa a `cancelada` y la posición queda sin resultado y fuera de las métricas |
| `evaluaciones_guardian` | `posicion_id`, `dia`, `datos jsonb`, `regla {ema50, t15, t25, gap, be, ninguna}`, `accion`, `creado_en` | `UNIQUE (posicion_id, dia)` |
| `notificaciones` | `id`, `tipo {senal, cerrar, sistema, semana, informe}`, `prioridad {normal, alta, emergency}`, `canal {email, pushover, telegram}`, `payload jsonb`, `estado {pendiente, enviada, fallida, confirmada}`, `intentos`, `proximo_intento`, `enviada_en`, `confirmada_en`, `error` | Trigger → webhook firmado a n8n `RD-notificar`; ≤ 3 intentos (RF-29) |
| `jobs_runs` | `job`, `inicio`, `fin`, `estado {ok, error, omitido}`, `detalle jsonb` | Cada cron, Edge Function y workflow escribe al empezar y al terminar |
| `prompts` | `id`, `nombre`, `version`, `system`, `schema_json jsonb`, `modelo`, `effort`, `hash`, `activo` | Nunca `UPDATE`; `senales.prompt_id` |
| `notas_journal` | `posicion_id` o `senal_id` (exactamente uno, con `check`), `texto`, `creado_en` | Lo que no es dato: comentarios de Sergio |
| Vistas | `journal` (señales ⋈ posiciones ⋈ notas) · `metricas_mensuales` (materializada; `refresh` el día 1 por pg_cron) · `riesgo_abierto` (con el stop actual) | — |

## 6.4 RPC y crons

| Objeto | Firma | Regla |
|---|---|---|
| `firmar_preregistro(id)` | → `preregistros` | Una sola firma |
| `refirmar_preregistro(reemplaza_hash, canonical_hash, contenido_md, criterios, firmado_por, tag_git, motivo, rejuzga_fuera_de_muestra)` (v1.2.6 · v1.2.7) | → `preregistros`, `criterios` | Solo con la re-firma declarada en `criteria.yaml` (RN-25); exige vigente firmado con ese hash y `oos_corrido = false`, salvo `rejuzga_fuera_de_muestra` declarado en los criterios firmados; deja el anterior no vigente y registra los criterios nuevos como versión siguiente |
| `decidir_combinacion(estrategia, activo, timeframe, decision, motivo)` | → `combinaciones` | Exige corrida `prueba` registrada; nunca «observación» |
| `decidir_senal(senal_id, decision, precio_real, motivo)` | → `senales`, `posiciones` | Estado y vencimiento; transacción única |
| `cerrar_posicion(posicion_id, precio, motivo, swap_usd, captura_url, dolar_observado)` | → `posiciones` | El sexto dato es opcional: sin él, el resultado en pesos queda vacío. Calcula R con radar-core (en la Edge Function `cerrar`) o en SQL plpgsql con la misma fórmula; test de igualdad |
| `mover_stop(posicion_id, nuevo_stop)` | → `posiciones` | Solo a favor (largo: sube; corto: baja); en contra se rechaza y queda `desviacion` con su motivo en la posición |
| `nueva_version_parametros(contenido, motivo, emergencia)` | → `parametros` | Una por mes salvo emergencia |
| `vencer_senales()` | pg_cron `*/15 * * * *` | Solo en velas de mercado abierto por activo |
| `lanzar_guardian()` | pg_cron `10 17 * * 1-5 America/New_York` → `pg_net` a `guardian` | Secreto desde Vault |
| `refrescar_metricas()` | pg_cron `0 6 1 * *` | `metricas_mensuales` |

---

# 7. Integraciones externas

## 7.1 Datos de mercado gratuitos

| Activo / uso | Fuente | Cómo | Límites conocidos | Respaldo |
|---|---|---|---|---|
| ^GSPC, ^NDX, ^GDAXI diario | Yahoo (v1.1.0, D-11) | `GET query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&period1=…&period2=…` (JSON) | No oficial: puede cambiar o limitar; bajar **una vez**, versionar el manifiesto y guardar en `datos-mercado/` | Stooq a mano (desde nov-2026 pide verificación de navegador y no deja bajar en automático) → CSV a mano |
| Sesgo macro (D-01): índice dólar amplio y bono 10 años | FRED | `GET fred.stlouisfed.org/graph/fredgraph.csv?id=DTWEXBGS` y `?id=DGS10` (CSV, sin clave; seguir redirecciones) | `DTWEXBGS` desde 2006; días sin dato vienen vacíos | — |
| XAUUSD, EURUSD, USDJPY, XAGUSD, DAX 1h (2003+) | Dukascopy | `npx dukascopy-node -i eurusd -from 2005-01-01 -to 2026-11-01 -t h1 -f csv`, por meses, con pausa de 2–3 s y caché | Límites por IP no documentados; feed en UTC | Export manual del «Historical Data Feed»; último recurso diario: Yahoo (sin 4h) |
| BTCUSDT, ETHUSDT 4h y 1d (2017-08+) | Binance | ZIP mensuales `data.binance.vision/data/spot/monthly/klines/<par>/<tf>/<par>-<tf>-AAAA-MM.zip` + `.CHECKSUM` | Timestamps en microsegundos desde 2025-01 | REST `/api/v3/klines` (límite 1.000) |
| BTCUSD 2011–2017 | Bitstamp | `GET /api/v2/ohlc/btcusd/?step=14400&limit=1000&start=…` | Paginado. **Empalme de BTC (SC-24, issue 43):** las velas con apertura antes del 2017-08-17 00:00 UTC salen de Bitstamp y desde esa hora de Binance, sin ajuste de precio y sin rellenar huecos en la costura (§5.8) | — |
| FOMC 2005–2026 | Fed | Scraper de `fomccalendars.htm` y `fomchistoricalAAAA.htm` → `events/fomc.csv` | Sin CSV oficial | Archivo a mano en el repo |
| CPI y NFP 2005–2026 | BLS | `bls.gov/schedule/…` (`cpi.htm`, `empsit.htm`, archivo) → `events/cpi.csv`, `events/nfp.csv` | Puede bloquear user-agents no navegador | Archivo a mano |

**Los tests nunca usan la red**: respuestas grabadas en `packages/backtest/src/datos/__fixtures__/`. Los datos
descargados viven en `data/` (gitignored) y, para las corridas en Actions, en el bucket `datos-mercado/` de Storage con
el mismo manifiesto.

## 7.2 TradingView

| Punto | Valor normativo |
|---|---|
| Pine | v6; `strategy()` con `calc_on_every_tick=false`; señal con `barstate.isconfirmed`; JSON con `str.format()`; `alert(msg, alert.freq_once_per_bar_close)`. Los placeholders `{{plot()}}` **no** funcionan dentro de `alert()` |
| Webhook | POST, corte a los 3 s, reintento solo ante 5xx; IPs `52.89.214.238`, `34.212.75.30`, `54.218.53.128`, `52.32.178.7`; solo 80/443; sin cabeceras personalizadas; 2FA obligatorio. El secreto va **dentro** del JSON (`k`); la URL de `ingest` lleva un segmento aleatorio |
| Inventario de alertas | Una alerta de estrategia por activo aprobado (largo, corto y «cerrar» en el mismo mensaje) + un latido técnico; ≤ 8 en total |
| Plan | Se compra **solo si se pasa la Puerta 1** (decisión de Sergio del 25-nov-2026, D-04 ✅): Premium anual si ≤ US$290, si no Essential anual (US$155,40). Nunca Premium mensual ni la prueba gratis. Confirmar webhooks por plan en la página de precios (D-04) |
| Expiración | Essential: alertas expiran a los 2 meses → `alertas_tv.vence_el` y aviso a 7 días (RF-35, Flujo E) |
| MCP | Solo interactivo (calendario, revisar alertas); nunca en el camino crítico |
| Widget | «Advanced Chart» gratuito en IF-02 con atribución |

## 7.3 OANDA Global Markets

Cuenta USD (BVI), vinculada a TradingView. Instrumentos: `SPX500USD`, `NAS100USD`, `XAUUSD`, `EURUSD` (condicional,
D-02). Órdenes bracket (buy-stop + stop + objetivo) desde TradingView, vencimiento al próximo cierre. Sin protección
de saldo negativo: stops siempre puestos, riesgo de fin de semana ≤ 2 %, solo el capital del trimestre en la cuenta.
Lo que se confirma en demo antes del papel (D-02, D-03): unidades vs lotes, tasas vigentes, triple viernes, spreads
19:00–21:40 Chile, bracket desde TradingView. v1 **sin API del broker**.

## 7.4 Resend y Pushover (desde n8n)

| Canal | Uso | Límites |
|---|---|---|
| Resend | Todo lo que se lee: señales, cierres, semana, informe. Dominio propio con SPF/DKIM (subdominio `radar.`) | Free: 3.000/mes, 100/día |
| Pushover | Lo que debe sonar: normal en señales, alta en cierres, **emergency** en fallos (`retry=60`, `expire=7200`, `callback` a `ingest-pushover` → `notificaciones.confirmada_en`) | 10.000 msg/mes gratis; app US$4,99 una vez; Critical Alerts en iOS / ignorar No molestar en Android |
| Telegram (v2) | grammY en una Edge Function `telegram` con botones Ejecutada / Omitida | — |

## 7.5 Fixtures y puente con Pine

CSV canónico UTF-8, coma, punto decimal, ISO-8601 UTC. `{activo}_{tf}_indicadores.csv`: `ts_utc, open, high, low,
close, volume, ema20, ema50, ema200, rsi14, atr14, bb_mid, bb_up, bb_lo, warmup`. `{estrategia}_{activo}_{tf}_trades.csv`
(20 operaciones): `trade_id, side, signal_ts, tramo_len, tramo_high, tramo_low, ema20, ema50, ema200, rsi14, atr14,
entry_level, stop_level, tp_level, fill_ts, fill_price, gap_fill, exit_ts, exit_price, exit_reason
{stop,tp,be,trail,t15,t25,ema50,veto}, days_held, steps, risk_pct, cost_spread_r, cost_funding_r, r_gross, r_net,
params_hash`. Espejo JSON en `packages/radar-core/fixtures/`. Export de Pine: indicador v6 que hace `plot()` de los
intermedios y «Export chart data…» (plan pago) o `log.info()` por vela.

## 7.6 Calendario macro en vivo (Flujo A)

Fuente primaria: lista estática trimestral en `n8n/datos/eventos-macro-AAAA-QN.csv` (FOMC del Fed, CPI y NFP del
BLS, BCE), cargada por `RD-semana`. Fuente opcional: MCP de TradingView `get_economic_calendar(min_importance=1)` en uso
interactivo. Flickflow: lectura humana del domingo, fuera del camino crítico. Solo FOMC, CPI y NFP se cargan con
impacto «alto», los que midió el backtest (RN-13); el BCE se anota y no veta (RN-34). Las fechas reales de cada
trimestre las carga Sergio.

## 7.7 Dólar observado e impuestos (journal)

`cerrar_posicion()` guarda `dolar_observado` del día (fuente: serie diaria del Banco Central de Chile por API o CSV
público; D-06) y `resultado_clp`. El journal exporta fecha, resultado USD, dólar observado y swap por operación para el
contador (DJ 1929, F22 rentas del exterior). No es asesoría tributaria.

## 7.8 Claude API

`claude-haiku-5-5` para redactar (RF-27) y `claude-sonnet-5-5` vía Batch para el informe (RF-28). Sin `temperature`;
`effort: "low"`; salida estructurada con `output_config.format = {type: "json_schema"}` y `additionalProperties: false`;
SDK TypeScript desde Deno con `timeout: 20_000, maxRetries: 1`. Prompts versionados en `prompts`. Texto externo nunca
entra al prompt de una señal; en el informe entra solo como dato escapado. Costo esperado < US$1/mes.

---

# 8. Interfaz de usuario (v0.dev → Next.js)

## 8.1 Reglas de interfaz (heredadas de la fábrica)

- Next.js App Router; Server Components por defecto; `"use client"` solo con estado o eventos.
- Tailwind CSS v4 con tokens en `@theme` de `app/globals.css`; **nunca** `tailwind.config.*`; ningún hex suelto.
- shadcn/ui sobre `@base-ui/react`; **nunca Radix** ni `asChild` (`render` prop + `nativeButton`).
- Importaciones nombradas de `components/ui/`; iconos lucide; `cn`.
- **Regla D:** todo botón que escriba queda `disabled` en vuelo con `<Loader2 data-icon="inline-start" className="animate-spin" />`
  y gerundio con «…» («Guardando…»); resultado por toast sonner + Alert destructive; reset en `finally` (salvo que el
  éxito desmonte el componente).
- Mensaje canónico de error de red o servidor: **«No pudimos completar la acción. Intenta nuevamente en unos segundos.»**
- Paleta del Radar: fondo neutro; acento teal `#0F766E` (hover `#115E59`); semáforo verde `#15803D` (señal), ámbar
  `#D97706` (cerrar / atención), rojo `#B91C1C` (sistema); el semáforo siempre con texto o icono, nunca solo color.
- Español con tildes; segunda persona singular; sin exclamaciones; sin exponer errores técnicos.
- Computador (1280 px) como objetivo; IF-02 Señales además legible a 375 px (se lee desde el celular en la ventana).

## 8.2 Pantallas IF-01 (Tanda 1)

| Pantalla | Zonas | Datos | Acciones |
|---|---|---|---|
| Corridas | Filtros (estrategia, activo, timeframe, periodo, variante, clasificación) · tabla con PF, t-stat, DD, operaciones, clasificación (badge con texto) · pie con `params_hash` vigente | `backtests` | Abrir detalle · descargar `summary.csv` |
| Detalle de corrida | Cabecera (código, estrategia, activo, timeframe, periodo, variante, hash) · tarjetas de métricas (RN-27) · curva (imagen) · tabla de criterios (criterio · valor · umbral · ✓/✗ con texto) · tabla de operaciones (CSV) | `backtests`, Storage | Descargar CSV y curva |
| Estrategias y combinaciones | Por estrategia: matriz 5 activos × 2 timeframes con estado; agregado; no vistos; fuera de muestra; decisión aplicada por criterios, con su motivo (sin botón, RF-16) | `backtests`, `combinaciones` | — (solo lectura) |
| Pre-registro | Texto de `prereg.md` · hash · tag · fecha · estado del fuera de muestra | `preregistros` | — (la firma es el merge de la Tanda 1, RF-02) |
| Datos | Tabla del manifiesto | `data/manifest.json` (subido a Storage) | — |

## 8.3 Pantallas IF-02 (Tanda 2)

| Pantalla | Zonas | Datos | Acciones |
|---|---|---|---|
| Señales | Señal activa en tarjeta grande (🟢 SEÑAL · ORO · largo): entrada (buy-stop), stop, objetivo, pasos (y unidades), riesgo real, vence; lista de validaciones «8 de 8 ✓» con cada una; explicación (plantilla o Claude); checklist de 5 puntos (local, de ensayo); widget de TradingView · historial de hoy (rechazadas con motivo) | `senales` (Realtime) | «Ejecuté» (precio real) · «Ignoré» (motivo) |
| Posiciones | Tabla: activo, lado, entrada, stop actual, objetivo, pasos, días, R flotante, financiación acumulada en R, última regla del guardián · barra de riesgo abierto / 3 %, apalancamiento efectivo, margen libre | `posiciones`, `riesgo_abierto`, `evaluaciones_guardian` | «Cerré» (precio, motivo, swap, captura; con el motivo «No se llenó» para la orden que nunca se activó) · «Mover stop» (solo a favor) |
| Journal y métricas | Tabla filtrable (ejecutada / ignorada / rechazada / vencida, motivo, R, costos) · métricas del mes por combinación · propuestas de pausa | `journal`, `metricas_mensuales` | Exportar CSV (contador) |
| Sistema | Semáforo de alertas de TradingView por activo (latido, vence) · `jobs_runs` del día · notificaciones fallidas · calendario macro 7 días · parámetros vigentes | `alertas_tv`, `jobs_runs`, `notificaciones`, `eventos_macro`, `parametros` | Reintentar notificación |
| Parámetros | Vigente vs borrador con diff; motivo | `parametros` | «Publicar versión» (RPC) |
| Entrar | Correo → magic link | Supabase Auth | — |

Formato de los mensajes (email y push), literal en las plantillas (RF-29):

```
🟢 SEÑAL · ORO · largo
Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5
Tamaño 6 pasos (0,6 oz) · riesgo 0,95 % · Vence: próximo cierre
Validaciones: 8 de 8 ✓

🟠 CERRAR · NASDAQ · día 15
Posición largo del 29 oct · Regla: 15 días sin tocar +1R
Flotante +0,4R · financiación 0,17R · Acción: cerrar a mercado en tu ventana

🔴 SISTEMA · sin latido NAS100
La alerta de TradingView no llegó al cierre · Posibles causas: alerta expirada o pausada
Posiciones abiertas: 1 (stop en el broker ✓)
```

## 8.4 Procedimiento v0.dev → repositorio

**Aplica solo a IF-02, y solo si D-12 elige v0** (v1.1.0). IF-01 no usa v0 (DE-07).

1. Sergio crea en v0.dev el proyecto `asistente-trading` y conecta el repositorio `smorales-ia/asistente_trading-v0`
   (privado). Un chat por pantalla o grupo de pantallas (`if01-consola`, `if02-radar`).
2. Prompt base para v0 (se pega al inicio de cada chat; después, la fila de la pantalla en §8.2 o §8.3 con sus zonas,
   datos y acciones, y el formato de los mensajes de §8.3):
   > Construye una app Next.js 16 App Router con Tailwind CSS v4 (tokens en `@theme` de `app/globals.css`, sin
   > `tailwind.config`), shadcn/ui sobre `@base-ui/react` (nunca `@radix-ui`, nunca `asChild`), lucide-react, sonner.
   > Español de Chile, segunda persona, sin exclamaciones. Datos simulados en `lib/mock-data.ts` y estado local. Paleta:
   > acento `#0F766E`, semáforo verde `#15803D`, ámbar `#D97706`, rojo `#B91C1C`, siempre con texto o icono. Todo botón
   > que guarde queda deshabilitado con `Loader2` y gerundio con «…» mientras guarda. Pantalla: <fila de §8.x>.
3. Al terminar, se copia el repo de v0 (sin `.git/` ni `pnpm-lock.yaml`) a `docs/_sync_v0/<pantalla>/` con un
   `README.md` que diga chat, commit, qué se copió, capturas y **diferencias con la Spec (manda la Spec)**. Auditoría
   antes de copiar: 0 `@radix-ui`, 0 `asChild`, sin `tailwind.config.*`, sin secretos, sin IDs efímeros del mock.
4. La fábrica porta cada pantalla a `apps/dashboard` en su bloque: reemplaza los mocks por lecturas a Supabase y RPC,
   mantiene la superficie visible, usa solo tokens definidos en `@theme`, fija versiones exactas.
5. Un cambio visual posterior se hace primero en v0 (mismo chat) y se sincroniza igual; un cambio de comportamiento se
   hace en la Spec y lo construye la fábrica.

---

# 9. Automatización (n8n)

## 9.1 Rol y límites

n8n **solo transporta y avisa** (DE-04). Nunca: recibir el webhook de TradingView, evaluar una señal, aplicar una
regla del guardián, escribir `senales` o `posiciones` salvo por la RPC que el flujo invoca, ni leer texto libre hacia un
prompt. Toda llamada de Supabase a n8n va firmada (HMAC-SHA256, cabecera `X-Radar-Signature`, secreto en Vault y en la
credencial `RD-firma-HMAC`); todo webhook de n8n verifica la firma con `timingSafeEqual` y responde 401 si no calza.

## 9.2 Workflows

| Workflow | Disparo | Qué hace | Credenciales |
|---|---|---|---|
| `RD-humo` | GET `/webhook/<amb>/humo` | Responde `{"ok":true,"motor":"n8n"}`; prueba de instalación | — |
| `RD-notificar` | Webhook firmado desde el trigger de `notificaciones` | Lee la fila por RPC `tomar_notificacion()`, envía por Resend (`fetch` a `api.resend.com/emails`) o Pushover (`api.pushover.net/1/messages.json` con `retry`/`expire`/`callback` en emergency), marca `enviada` o `fallida` por RPC | `RD-resend`, `RD-pushover`, `RD-supabase-service` |
| `RD-watchdog` | Schedule `30,45 19 * * 1-5`, `*/15 20 * * 1-5` y `0 21 * * 1-5` (America/Santiago): cada 15 min de 19:30 a 21:00, como el Flujo E | Llama a RPC `estado_sistema()`, que devuelve cada problema una sola vez al día: latidos faltantes, `jobs_runs` sin ok, alertas por expirar, notificaciones fallidas → encola 🔴 emergency; ping a healthchecks.io | `RD-supabase-service`, `RD-healthchecks` |
| `RD-semana` | Schedule `30 19 * * 0` (America/Santiago) | Carga `eventos_macro` desde el CSV trimestral del repo (y opcionalmente del MCP), llama a la Edge Function `semana`, arma el email semanal (plantilla TS compilada a HTML en el nodo Code) y lo encola | `RD-supabase-service` |
| `RD-informe` | Schedule `0 7 1 * *` | Lee `metricas_mensuales`, arma el lote para Claude Batch, espera el resultado (workflow de dos pasos con `Wait`), guarda el informe en Storage y lo encola por email | `RD-claude`, `RD-supabase-service` |
| `RD-error` | Error workflow global | Cualquier fallo de workflow → fila en `jobs_runs` (error) → 🔴 emergency | `RD-pushover`, `RD-supabase-service` |
| `RD-telegram` (v2) | Webhook de Telegram | Botones Ejecutada / Omitida → RPC `decidir_senal()` | `RD-telegram` |

## 9.3 Dónde viven y cómo se prueban

- JSON exportados en `n8n/workflows/pruebas/*.json` (riesgo bajo) y `n8n/workflows/prd/*.json` (riesgo alto), estos
  **derivados** con `scripts/n8n/derivar-prd.mjs` (prefijos de webhook `pruebas/` → `prd/`, credenciales de prd de una
  lista cerrada); nunca editados a mano. Sin credenciales ni hosts de prd dentro de un JSON de `pruebas/`.
- El bloque puro de cada nodo Code vive en `scripts/n8n/<flujo>.mjs` con su `*.test.mjs` (Vitest); el JSON lo copia
  entre marcas `<rd-puro>`; un test verifica que ambos son idénticos.
- Pruebas en vivo solo contra `radar-n8n-pruebas`, con `N8N_API_KEY_PRUEBAS` (Doppler `dev`); n8n-prd nunca se toca
  desde una sesión.

## 9.4 Despliegue a prd

`.github/workflows/n8n-prd.yml` (misma receta que la fábrica): en un PR valida los JSON de `prd/`; al llegar a `main`
planifica y, solo con la variable del repo `N8N_PRD_APLICAR_HABILITADO=true`, aplica con `scripts/n8n/aplicar.mjs`
(`N8N_API_KEY_PRD` y `N8N_PRD_URL` solo en el environment `produccion`). Un workflow apagado en prd se actualiza pero no
se enciende.

## 9.5 Infraestructura

`infra/n8n/{pruebas,prd}/Dockerfile` con tag exacto de n8n; Railway: servicio Postgres + servicio n8n + volumen en
`/home/node/.n8n`; variables de `infra/n8n/README.md` (`N8N_ENCRYPTION_KEY` distinta por instancia y copiada en Doppler,
`NODE_FUNCTION_ALLOW_BUILTIN=crypto`, `GENERIC_TIMEZONE=America/Santiago`, `EXECUTIONS_DATA_MAX_AGE=336`,
`N8N_DIAGNOSTICS_ENABLED=false`, `PORT=5678` con chequeo `/healthz`). Dominio propio de prd fuera de la lista de red
de la nube de la fábrica.

---

# 10. Requisitos no funcionales

| ID | Requisito | Cómo se verifica |
|---|---|---|
| **RNF-01** | **Equivalencia**: `detectar` y el Pine dan la misma señal, entrada, stop, objetivo y tamaño que el backtest sobre los 20 fixtures por estrategia (tolerancia 1e-6 en cifras; ≥ 90 % de coincidencia exacta en la señal del Pine) | Tests de `radar-core`; `pnpm radar paridad` |
| **RNF-02** | **Determinismo**: misma entrada → misma salida; Monte Carlo con semilla fija; sin `Date.now()` en el motor (la fecha es parámetro) | Tests repetidos en Node y Deno |
| **RNF-03** | **Idempotencia**: webhooks duplicados, reintentos de n8n y re-subidas del backtest no duplican filas | `UNIQUE` en `eventos_webhook`, `backtests`, `evaluaciones_guardian`; `evento_id` único en `senales` |
| **RNF-04** | **Seguridad**: RLS en todas las tablas; escrituras solo por RPC o service role; secretos en Doppler/Vault/`supabase secrets`, nunca en código, tests, logs ni informes; `ingest` valida secreto en tiempo constante e IP; webhooks n8n ↔ Supabase firmados; dependencias fijadas (`pnpm-lock.yaml`, `deno.json`); `pnpm audit` mensual | pgTAP; `gitleaks` en el gate; revisor de seguridad de la fábrica |
| **RNF-05** | **Latencia**: `ingest` < 300 ms; señal persistida y notificada < 2 min tras el cierre; Claude nunca en el camino de la notificación | `jobs_runs` con duración |
| **RNF-06** | **Observabilidad**: `jobs_runs` en todo cron, función y workflow; healthchecks.io como testigo externo; Sentry sin payloads; semáforo en IF-02 | RF-37 |
| **RNF-07** | **Fechas**: todo en UTC en la base; la UI muestra hora de Chile y la hora del símbolo (NY) cuando aplica; un dato que es solo fecha no inventa hora | Tests de formato |
| **RNF-08** | **Reproducibilidad del backtest**: manifiesto con sha256 por archivo; hash canónico de parámetros; versión de criterios en cada fila; semilla fija; la matriz completa corre en < 10 min en el runner | RF-03, RF-10 |
| **RNF-09** | **Costo**: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 25 · Railway n8n 5–10 · Resend 0 · Pushover 4,99 una vez · Claude < 1 · Vercel 0) | Tabla en §12.5 |
| **RNF-10** | **Accesibilidad básica**: semáforo con texto o icono; contraste AA; blancos de toque ≥ 44 px en IF-02 Señales a 375 px | Revisor UI de la fábrica |
| **RNF-11** | **Portabilidad**: el producto se instala en otra empresa o servidor con `docs/INSTALL.md`, sin ningún archivo de la fábrica, sin nombres de VProperty, y con toda configuración por variables de entorno y tablas (`activos`, `parametros`) | `scripts/producto/empaquetar.mjs` + instalación de prueba en un proyecto Supabase vacío (§12.6) |
| **RNF-12** | **Idioma**: toda la interfaz, mensajes, informes y documentación en español | Revisor UX |

---

# 11. Restricciones técnicas, de seguridad y regulatorias

| ID | Restricción |
|---|---|
| **RT-01** | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; imports relativos con extensión `.ts`; el CI corre `deno check packages/radar-core/src/mod.ts` |
| **RT-02** | Las Edge Functions importan `radar-core` por ruta relativa en `deno.json` (`"@radar/core": "../../../packages/radar-core/src/mod.ts"`); no se publica en npm ni JSR |
| **RT-03** | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj en Free; `detectar` y `guardian` son I/O, no CPU |
| **RT-04** | Supabase Free se pausa tras una semana sin actividad: en semanas 4–8 un check de healthchecks hace `GET` a PostgREST dos veces al día; **Pro (US$25) desde la Puerta 2** (antes de capital real: respaldos diarios, sin pausa) |
| **RT-05** | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante 5xx, 2FA; alertas de Essential expiran a 2 meses |
| **RT-06** | Pine v6: sin `request.security` con lookahead sin `[1]`; `calc_on_every_tick=false`; sin `percent_of_equity`; `alert()` sin placeholders |
| **RT-07** | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude-sonnet-5-5`; salida estructurada con `additionalProperties:false`; prompt caching desde 512 tokens; Batch −50 % |
| **RT-08** | Nunca se escribe a la base de **prd** desde tests, scripts o sesiones; tests con mocks del cliente de Supabase, de n8n, de Resend, de Pushover y de Claude |
| **RT-09** | Broker offshore (BVI) sin fondo de compensación: solo el capital del trimestre en la cuenta; stops siempre en el broker; sin API en v1 |
| **RT-10** | Tributario (Chile): el journal guarda fecha, resultado USD, dólar observado y swap por operación; DJ 1929 anual; F22 rentas del exterior. No es asesoría: confirmar con contador antes del primer depósito |
| **RT-11** | Cripto: BTC solo en v2, solo largos, spot, con exchange inscrito en la CMF o aceptación explícita; nunca CFD de BTC (financiación ≈ 28,75 %/año) |
| **RT-12** | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Binance: las descargas corren en Actions o en el PC (DE-12) |
| **RT-13** | Ningún archivo del producto nombra VProperty, Airtable, Make ni `valueproperty.cl` (RNF-11); `scripts/producto/portabilidad.check.mjs` lo vigila en el gate |

---

# 12. Instalación, ambientes y portabilidad

## 12.1 Ambientes

| Ambiente | Rama | Supabase (org `iapro`, Free, São Paulo) | n8n | Dashboard | Doppler (proyecto `iapro`) | Quién lo toca |
|---|---|---|---|---|---|---|
| **dev** (integración) | `dev` | `iapro-dev` (ref `vhqszrayahmkgaeofhvr`) | `radar-n8n-pruebas` (Railway) | Vercel preview de `dev` | config `dev` | La fábrica (nube), Claude en el PC, Sergio |
| **prd** (producción) | `main` | **no existe aún**: se crea al pasar a producción (Puerta 2), en una org Pro aparte | `radar-n8n-prd` (Railway, dominio propio) | Vercel producción | config `prd` (vacío hoy) | Solo GitHub Actions al llegar a `main`; Sergio |

Los dos ambientes tienen **el mismo esquema** (migraciones) y la misma semilla de `activos` y `estrategias`; difieren
en secretos, URLs y datos. Un cambio llega a prd por PR `dev → main`, aprobado por Sergio. **No hay qa** (v1.2.1,
DE-06): `iapro-qa` (ref `dhlwmeqvybuzncdsmpxd`) queda sin uso. Mientras prd no exista, el paso a `main` no despliega
nada en Supabase.

## 12.2 Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía)

| Servicio | Qué crear | Dónde queda el secreto |
|---|---|---|
| GitHub | Repo privado `smorales-ia/asistente_trading` (este), ramas `dev` y `main` (sin `qa` desde la v1.2.1), ruleset «proteger dev-qa-main», environments `dev` (rama `dev`), `produccion` (solo `main`) y `fabrica` (solo `main`), etiquetas de la fábrica | Cada environment guarda **copias** de Doppler: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` y `SUPABASE_PROJECT_REF` de su ambiente (`produccion` queda vacío hasta crear prd); `fabrica`: `FABRICA_FIRE_URL` y `FABRICA_FIRE_TOKEN` |
| Supabase | Org `iapro` (Free): proyecto `iapro-dev` (ref `vhqszrayahmkgaeofhvr`), región São Paulo, tamaño Nano (creado el 17-nov-2026; `iapro-qa`, creado el mismo día, queda sin uso desde la v1.2.1). prd: al pasar a producción, org Pro aparte. Extensiones `pg_cron`, `pg_net`, `supabase_vault`, `pgtap`; Auth con Email y magic link; buckets `backtests`, `datos-mercado`, `capturas`. Token de acceso `fabrica-iapro-dev-qa` (solo `iapro-dev` e `iapro-qa`; lectura salvo Database y Migrations; vence el 1-nov-2027) | `SUPABASE_URL`, `SUPABASE_PROJECT_REF`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DB_PASSWORD` por config en Doppler; `SUPABASE_ACCESS_TOKEN` en `dev`; `SUPABASE_SECRET_KEY` vacío hasta que exista la app. Copias por environment en GitHub (fila GitHub) |
| Railway | Proyectos `radar-n8n-pruebas` y (en la Puerta 2) `radar-n8n-prd` | `N8N_ENCRYPTION_KEY_*`, `N8N_API_KEY_*` en Doppler |
| Doppler | Workplace `iapro`, proyecto `iapro`, configs `dev` y `prd` (prd vacío hasta la Puerta 2; sin `qa` desde la v1.2.1); token de servicio `nube-claude-code` (config `dev`, solo lectura) para el ambiente de nube de la fábrica | — |
| Sentry | Proyecto `asistente-trading` (Developer) | `SENTRY_DSN` por ambiente; `SENTRY_AUTH_TOKEN` en secretos del repo (recolector de la fábrica) |
| Vercel | Proyecto conectado a `apps/dashboard` | Variables de Vercel por ambiente (desde Doppler) |
| v0.dev | Solo si D-12 elige v0 para IF-02: proyecto `asistente-trading` conectado a `smorales-ia/asistente_trading-v0` | — |
| TradingView | Cuenta con 2FA; plan según §7.2 (tras la Puerta 1) | `TV_SECRET` (el `k` del JSON) en Doppler y `supabase secrets` |
| OANDA | Demo vinculada a TradingView (Puerta 0); real en el mes 4 | — |
| Resend | Dominio verificado (SPF/DKIM) | `RESEND_API_KEY` |
| Pushover | Usuario y aplicación «Radar» | `PUSHOVER_TOKEN`, `PUSHOVER_USER` |
| Claude API | Clave en una cuenta de servicio propia del proyecto | `ANTHROPIC_API_KEY` |
| healthchecks.io | Un check por cron + keep-alive | `HEALTHCHECKS_PING_*` |
| claude.ai/code | Rutinas «Fábrica» y «Reanudador» para este repo (§16.5) | `FABRICA_FIRE_URL`, `FABRICA_FIRE_TOKEN` en el environment `fabrica` |

## 12.3 Instalación local (desarrollo)

```bash
corepack enable && pnpm install --frozen-lockfile
pnpm dlx supabase start && pnpm dlx supabase db reset        # migraciones + seed + pgTAP
pnpm -r test && pnpm typecheck && pnpm lint
pnpm dlx supabase functions serve --env-file supabase/.env.local
node scripts/tv-sim.ts <aviso.json>                          # un JSON con los campos del aviso, sin `k` (RF-38)
pnpm --filter dashboard dev
```

## 12.4 Despliegue

- **Supabase:** `supabase-deploy.yml` (RF-39) aplica migraciones y funciones a `iapro-dev` al llegar a `dev` y a
  prd al llegar a `main` (cuando exista; mientras, ese paso avisa y no hace nada). En un
  PR solo valida. `supabase secrets set --env-file` lo corre Sergio una vez por ambiente.
- **n8n:** §9.4.
- **Dashboard:** Vercel despliega `dev` como preview y `main` como producción.
- **Pine:** se pega a mano en TradingView; la versión y el hash del archivo quedan en `alertas_tv.pine_hash`.

## 12.5 Costos por fase

| Fase | TradingView | Supabase | Railway (n8n) | Claude | Otros | Total/mes |
|---|---|---|---|---|---|---|
| Tanda 1 (semanas 1–3) | 0 (se compra tras la Puerta 1) | 0 | 0 (n8n no hace falta aún) | 0 | 0 | **US$0** |
| Semanas 4–8 (papel manual + Tanda 2) | 12,95–59,95 | 0 | 5–10 | < 1 | Pushover 4,99 una vez | **US$18–75** |
| Semanas 9–12 | ídem | 25 | 5–10 (+ prd) | < 1 | 0 | **US$43–100** |
| Meses 4–6 (capital) | ídem | 25 | 10–20 | < 1 | 0 | **US$48–105** |

## 12.6 Independencia de la fábrica y portabilidad (RNF-11)

**Qué es fábrica y qué es producto.** Es fábrica todo lo que lista `.fabrica/manifiesto.json` (agentes, hooks, skills
de la fábrica, plantillas, workflows `fabrica-*`, `gate.yml`, `auto-merge.yml`, `scripts/fabrica`, `scripts/brain`) más
`factory.config.json`, las 4 skills de proyecto (`.claude/skills/{reglas-proyecto,plataforma-datos,plataforma-automatizacion,stack-app}`),
`.fabrica/` (datos de tareas) y `docs/brain/` (reglas y decisiones del repo). **Todo lo demás es producto.**

**Reglas:**
1. El producto no importa, requiere ni lee nada de la fábrica en tiempo de ejecución ni de build; `pnpm build`,
   `pnpm test` y `supabase db push` funcionan en un clon al que se le borraron todas las carpetas de la fábrica.
2. Ningún archivo del producto nombra a VProperty, Airtable, Make ni dominios de otra empresa (RT-13).
3. Toda configuración del producto es una variable de entorno (`.env.example` documentado) o una fila de `activos`,
   `estrategias`, `parametros`; nada de otra empresa queda escrito en el código.
4. `scripts/producto/empaquetar.mjs` genera `dist/asistente-trading-<versión>.zip` con solo el producto (usa el
   manifiesto de la fábrica como lista de exclusión más `.fabrica/`, `docs/brain/`, `factory.config.json`), e incluye
   `docs/INSTALL.md`.
5. `docs/INSTALL.md` describe la instalación en otra empresa o servidor: cuentas (§12.2, sin las de la fábrica),
   `supabase db push` + `functions deploy` + `secrets set`, n8n con `infra/n8n/` y `scripts/n8n/aplicar.mjs`, Vercel o
   cualquier host de Next.js, Pine pegado en TradingView con el `k` propio, y la semilla de `activos`.
6. Prueba de portabilidad (criterio de la integración de la Tanda 2): desplegar el paquete en un proyecto Supabase vacío
   y una instancia n8n limpia; `RD-humo` responde, `tv-sim` produce una señal, IF-02 la muestra.
7. La fábrica se actualiza en este repo copiando los archivos de su manifiesto desde `smorales-ia/if-ejecutiva` y
   regenerando el manifiesto (RO-150 de la fábrica); el producto no se entera.

---

# 13. Índice de Reglas de Negocio

| ID | Regla (resumen) | Dónde se enuncia |
|---|---|---|
| RN-01 | Capital 5.000 USD (mínimo 3.000) | §5.1 |
| RN-02 | Riesgo 1 % con escalera por drawdown y topes de frecuencia | §5.1 · §5.7 (RN-39) |
| RN-03 | Tamaño en pasos reales; salto fuera de 0,7–1,1 % | §5.1 · §5.7 (RN-38) |
| RN-04 | 3 posiciones, 1 por clúster, riesgo abierto ≤ 3 %, margen y nocional | §5.1 · §5.7 (RN-35, RN-36) |
| RN-05 | Diario principal; regla numérica para que el 4h gane | §5.1 |
| RN-06 | Entrada buy-stop en el extremo del tramo ± 0,1 ATR, válida una vela | §5.1 |
| RN-07 | Stop inicial: extremo del tramo o 1,5 ATR; topes por activo | §5.1 |
| RN-08 | Objetivo 2R (E3: SMA20 ≥ 1,0R) | §5.1 |
| RN-09 | Gestión como variante declarada; BE con costos y swap | §5.1 |
| RN-10 | Salidas por tiempo: día 15 sin +1R, día 25 | §5.1 · §5.6 |
| RN-11 | Cierre contra EMA50 (E1, E2, E5) | §5.1 · §5.6 |
| RN-12 | Fin de semana: sin llenados viernes en índices, oro y plata (la señal del viernes, al lunes); ≤ 2 % | §5.1 · §5.7 (RN-37) |
| RN-13 | Veto macro 24 h; se prueba con y sin | §5.1 · §5.7 (RN-34) |
| RN-14 | Dirección: largos y cortos; BTC solo largos | §5.1 |
| RN-15 | Costos por instrumento (valor alto del rango) | §5.1 |
| RN-16 | Financiación nocional × tasa / 365 × días; triple día | §5.1 |
| RN-17 | Tasas revisadas el primer sábado del mes, como versión nueva | §5.1 |
| RN-18 | Indicadores con semilla Pine; ddof = 0 | §5.1 |
| RN-19 | Velas alineadas al cierre de sesión del símbolo | §5.1 |
| RN-20 | E1 · Pullback en tendencia | §5.2 |
| RN-21 | E2 · Ruptura con expansión de rango | §5.2 |
| RN-22 | E3 · Reversión en rango | §5.2 |
| RN-23 | Lo que ninguna estrategia hace | §5.2 |
| RN-24 | Períodos de diseño, prueba y no vistos | §5.3 |
| RN-25 | Pre-registro con hash; fuera de muestra una sola vez | §5.3 |
| RN-26 | Matriz de corridas | §5.4 |
| RN-27 | Métricas por corrida | §5.4 |
| RN-28 | Criterios in-sample agrupados | §5.5 |
| RN-29 | Criterios fuera de muestra | §5.5 |
| RN-30 | Decisión final activa / descartada; Puerta 1 | §5.5 · §1.3 |
| RN-31 | Robustez pasa / no pasa; prohibido ajustar hasta aprobar | §5.5 |
| RN-32 | Guardián v1: reglas duras | §5.6 · §4.2 Flujo D |
| RN-33 | Guardián Fase 3: una regla a la vez | §5.6 |
| RN-34 | Validación: veto macro | §5.7 |
| RN-35 | Validación: clústeres | §5.7 |
| RN-36 | Validación: riesgo abierto | §5.7 |
| RN-37 | Validación: fin de semana | §5.7 |
| RN-38 | Validación: tamaño ejecutable | §5.7 |
| RN-39 | Validación: escalón y topes de frecuencia | §5.7 |
| RN-40 | Claude nunca decide | §5.7 · §7.8 |
| RN-41 | Protocolo humano: ventana, checklist, anti-persecución, errores | §5.7 |
| RN-42 | E4 · Continuación tras pausa de volatilidad (v1.2.3) | §5.2 |
| RN-43 | E5 · Nuevo máximo o mínimo de 52 semanas (v1.2.5) | §5.2 |
| RN-44 | Puerta abierta pre-registrada · E5 al fuera de muestra (v1.2.6) | §5.5 |
| RN-45 | Sesgo macro solo etiqueta hasta aprobar | §5.7 · §15 D-01 |
| RN-46 | Pausa determinista mensual | §5.7 · §4.3 RF-28 |
| RN-47 | Intentos nuevos después de E5: ≥ 250 operaciones y comparación con fechas al azar (v1.2.11) | §5.5 · §15 D-16 |

---

# 14. Glosario del dominio

| Término | Significado |
|---|---|
| **R** | Riesgo inicial de una operación (distancia entrada–stop × tamaño). Un resultado de +2R gana dos veces lo arriesgado |
| **PF (profit factor)** | Suma de ganancias ÷ suma de pérdidas, neto de costos |
| **DD (drawdown)** | Caída desde el máximo de capital; **DD P95** = percentil 95 del DD en Monte Carlo |
| **t-stat** | Media de R por operación ÷ (desvío ÷ √n); ≥ 2 distingue la ventaja de cero |
| **In-sample / fuera de muestra** | Período de diseño donde se ajusta lo declarado / período de prueba que se mira una sola vez |
| **No vistos** | Activos que no participaron del diseño (DAX, USD/JPY, ETH, plata) |
| **Pre-registro** | Reglas, parámetros, criterios y expectativa congelados con hash y fecha antes de la primera corrida |
| **Fixture** | Conjunto de datos congelado (velas, operaciones) que prueba que dos implementaciones dan lo mismo |
| **Combinación** | Estrategia + activo + timeframe con decisión `activa` o `descartada` |
| **Señal** | La estrategia aprobada cumpliéndose al cierre de vela, más las validaciones de riesgo. No es un score |
| **Orden bracket** | Entrada (stop) con stop de pérdida y objetivo adjuntos en un solo ticket |
| **Buy-stop / sell-stop** | Orden de compra (venta) que se activa cuando el precio supera (cae bajo) un nivel |
| **BE (breakeven)** | Mover el stop al punto de empate (entrada + costos + swap) |
| **Clúster** | Grupo de activos que son la misma apuesta (`risk_on`, `anti_usd`) |
| **Escalera por drawdown** | Reducción del riesgo por operación según el DD vigente |
| **Financiación / swap** | Costo diario de mantener un CFD abierto (nocional × tasa anual / 365) |
| **Pasos** | Unidad mínima de tamaño en el broker (0,01 USD/pt en índices, 0,1 oz en oro) |
| **Latido** | Alerta de TradingView con señal «ninguna» que prueba que la alerta sigue viva |
| **Guardián** | Reglas de salida que se evalúan al cierre sobre posiciones abiertas |
| **Veto macro** | Prohibición de entrar en las 24 h previas a FOMC, CPI, NFP |
| **Ventana** | 21:05–21:40 Chile: el único momento del día en que se coloca o cierra una orden |
| **Tanda** | En la fábrica: un pedido grande en un solo PR con fase «solo specs» y bloques por dependencia |
| **Puerta** | Condición numérica que decide si el proyecto sigue |
| **IF-01 / IF-02** | Consola de Backtest / Dashboard del Radar |

---

# 15. Puntos pendientes de definición (D-xx)

Cada pendiente dice quién decide, qué se propone y qué pasa mientras no se decida. Un D resuelto se marca ✅ con la
fecha y su decisión pasa a la sección que corresponde.

| ID | Pendiente | Propuesta | Mientras no se decida | Decide |
|---|---|---|---|---|
| **D-00** ✅ | Archivar los documentos de origen. Resuelto el 25-nov-2026 (v1.1.0): Sergio aprobó la Spec; los archivos de origen están en `docs/_fuentes/` con su `README.md` | — | — | Sergio |
| **D-01** ✅ | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, `risk_bias`). Resuelto el 25-nov-2026 (v1.1.0): FRED sin clave, `DTWEXBGS` (índice dólar amplio, desde 2006) y `DGS10` (bono 10 años); descarga automática verificada ese día. `usd_bias = signo(índice − EMA50)`, `rates_bias = signo(US10Y − US10Y hace 20 sesiones)`, `risk_bias = S&P > EMA50` (§7.1, RF-03) | — | — | Sergio |
| **D-02** | OANDA vinculada a TradingView: ¿dimensiona en unidades o en lotes de 0,01? | Confirmar en demo antes del papel (se pregunta en la Puerta 1); decide EUR/USD (entra solo en unidades o con capital ≥ 5.000 y stop ≤ 1,2 %) y la granularidad del oro | `instruments.yaml` con 0,01 lote para EUR/USD y `eurusd.activo_v1 = false` | Sergio (demo) |
| **D-03** | Desfase entre la vela cash del backtest (16:00 NY) y la vela CFD de OANDA en TradingView (17:00 NY) | Medir en demo 10 sesiones: diferencia de cierre y de señal; si > 10 % de señales cambian, re-muestrear índices a la hora de OANDA desde 1h de Dukascopy (DAX ya viene así) | El backtest usa cash; el papel (semanas 4–7) mide la coincidencia | Sergio (demo) + Claude |
| **D-04** ✅ | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): **no se compra hasta pasar la Puerta 1**, aunque se pierda el precio de noviembre; entonces Premium anual si ≤ US$290, si no Essential anual, confirmando webhooks por plan (§7.2) | — | — | Sergio |
| **D-05** ✅ | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): **Vercel Hobby**, con la cuenta de GitHub de Sergio (DE-11) | — | — | Sergio |
| **D-06** | Fuente del dólar observado | API del Banco Central de Chile (serie `F073.TCO.PRE.Z.D`, requiere usuario gratuito) o CSV del SII | `dolar_observado` se ingresa a mano al cerrar | Sergio |
| **D-07** | Tasas de financiación reales de OANDA por instrumento, admin fee de metales, triple viernes, cortos que reciben | Leer en demo; actualizar `instruments.yaml` y `activos` con `tasa_revisada_el` | Valores de RN-16 (pesimistas) | Sergio (demo) |
| **D-08** | Capital del primer tramo real: 3.000 o 5.000 USD | 5.000 (RN-01); con 3.000 se repite la corrida base | 5.000 en el backtest | Sergio (mes 4) |
| **D-09** | Nombre público del producto y del dominio de correo (`radar.<dominio>`) | «Radar de Oportunidades»; dominio a definir para Resend | Sin dominio no hay email: Pushover y el dashboard cubren el papel | Sergio |
| **D-10** ✅ | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí desde el inicio. **Revertido el 8-dic-2026 (v1.2.1): no**, solo dev → prd, para no pagar un segundo Supabase ni otra herramienta (DE-06) | — | — | Sergio |
| **D-11** ✅ | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1.0): Stooq bloquea la descarga automática (pide verificación de navegador), así que **Yahoo** es la fuente principal de `^GSPC`, `^NDX` y `^GDAXI`, y la plata sale de Dukascopy (§7.1, RF-03) | — | — | Sergio |
| **D-12** ✅ | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo? Resuelto el 24-dic-2026 (v1.2.11): **la construye la fábrica directo** desde §8.1 y §8.3, sin v0, como IF-01 (DE-07) | — | — | Sergio |
| **D-13** ✅ | BTC 4h en el radar. Resuelto el 24-dic-2026 (v1.2.11): la Tanda 2 la construye como a las demás y se vigila **solo en papel**, con la entrada en la siguiente ventana operable. No pasa a capital real hasta que Sergio elija el exchange (RT-11) y el papel muestre que cumple RN-05, que el backtest no midió; tuvo 1 operación fuera de muestra (§3.6). Precisado el 25-dic-2026 (v1.2.12): el papel se sigue en el gráfico `BINANCE:BTCUSDT`, el mismo dato del backtest (no elige exchange para operar), y la señal de 4h vale hasta el fin de la próxima ventana de Sergio (21:40 de Chile), con la regla anti-persecución de RN-41 | — | — | Sergio |
| **D-14** ✅ | Costo real del bróker e instrumento sin financiación. Resuelto el 24-dic-2026 (v1.2.11): el costo **se mide en demo**, 10 sesiones (es la medición de D-02, D-03 y D-07, que siguen abiertos) y se lleva a `instruments.yaml` en el cambio mensual de parámetros (§1.5, regla 9); **no se abre otro bróker**: el oro opera unas 3 veces al año y la financiación le cuesta cerca de 0,06R por operación (cuatro quintos del costo promedio fuera de muestra, 0,079R), unos 0,2R al año. Un costo real menor no vuelve a correr ni a juzgar nada del pasado (RN-31). El oro sin apalancamiento se vuelve a mirar solo si el oro pasa la Puerta 2 | — | — | Sergio |
| **D-15** ✅ | Universo ampliado de E5: DAX, USD/JPY, Ethereum y plata. Resuelto el 24-dic-2026 (v1.2.11): los cuatro entran **solo en papel y solo en diario** (RN-05), todos o ninguno, como **tarea propia posterior** a que la Tanda 2 tenga la detección funcionando (no se agrega a la tanda en curso); pasan juntos a capital real si su resultado agrupado en papel tiene ≥ 15 señales cerradas y expectativa ≥ 0R. Clústeres (RN-04): DAX y Ethereum en `risk_on`; plata con el oro; USD/JPY cuenta en el tope de dirección USD. **El tope de 3 posiciones y 1 por clúster no cambia** (§1.5, regla 5). RN-24 ya gastó todo su histórico (en diario, 103 operaciones): no queda dato sin mirar y no se elige entre ellos por su resultado (RN-31) | — | — | Sergio |
| **D-16** ✅ | E6 · cambio de mes en índices. Resuelto el 24-dic-2026 (v1.2.11): **no se corre ahora.** Entre 2019 y 2026 los índices subieron, así que una estrategia que solo compra aprobaría RN-29 por la subida del mercado y no por su ventaja; sería el tercer intento nuevo tras E4 y E5; y pide tres activos y una mecánica de entrada nuevos mientras se construye el radar. Se reabre después de la Puerta 2 y bajo RN-47 | — | — | Sergio |

---

# 16. Cómo construye la fábrica este proyecto

## 16.1 `factory.config.json` propuesto

```json
{
  "_leeme": "Lo propio del Radar de Oportunidades para la Software Factory (ADR-028 de if-ejecutiva). Se cambia solo con el OK de Sergio.",
  "version": 1,
  "proyecto": {
    "nombre": "Radar",
    "producto": "Radar de Oportunidades: IF-01 Consola de Backtest, IF-02 Dashboard del Radar",
    "idioma": "es",
    "responsable": "Sergio",
    "mencion_github": "smorales-ia"
  },
  "repo": {
    "github": "smorales-ia/asistente_trading",
    "rama_integracion": "dev",
    "ramas_promocion": ["main"],
    "rama_produccion": "main",
    "ramas_protegidas": ["main", "master", "dev"],
    "prefijos_tarea": ["fabrica", "claude"],
    "ramas_bibliotecario": { "registro": "fabrica/bitacora", "reglas": "fabrica/aprendizajes" }
  },
  "commits": {
    "tipos": ["feat", "fix", "refactor", "docs", "test", "chore", "perf", "style"],
    "scope_por_defecto": "radar"
  },
  "interfaces": [
    { "id": "IF-01", "nombre": "Consola de Backtest", "scope": "backtest", "capitulo_spec": 3 },
    { "id": "IF-02", "nombre": "Dashboard del Radar", "scope": "radar", "capitulo_spec": 4 }
  ],
  "plataformas": {
    "datos": { "nombre": "Supabase", "hosts_api": ["supabase.co", "supabase.com"], "base_produccion": "iapro_prd_pendiente", "base_pruebas": "vhqszrayahmkgaeofhvr" },
    "automatizacion": { "nombre": "n8n", "hosts_api": ["radar-n8n-prd.pendiente.invalid"] },
    "app": { "nombre": "Next.js", "hosting": "Vercel", "autenticacion": "Supabase Auth" },
    "secretos": { "nombre": "Doppler" },
    "errores": { "nombre": "Sentry", "ambientes": ["production"] }
  },
  "etiquetas": {
    "disparo": "fabrica", "pausa": "fabrica-pausa", "revision": "revision-sergio", "en_integracion": "en-dev",
    "riesgo": ["riesgo:bajo", "riesgo:medio", "riesgo:alto"],
    "origen_sentry": "origen:sentry", "origen_bibliotecario": "origen:bibliotecario", "origen_pedido": "origen:pedido",
    "parte_diario": "parte-diario", "actualizar_rama": "actualizar-rama", "conflicto": "conflicto-dev",
    "cuenta_pro": "fabrica-cuenta-pro"
  },
  "frenos": { "tope_pr": 3, "tope_revision": 6, "max_vueltas": 3, "max_retomas": 2, "limite_lineas_riesgo": 400 },
  "motores": { "_leeme": "igual que if-ejecutiva (ADR-060, ADR-092)" },
  "riesgo": {
    "reglas_proyecto": [
      { "nivel": "alto", "patron": "supabase/migrations/**", "motivo": "esquema, RLS y RPC: al llegar a dev y main se aplican en iapro-dev y prd", "excepto_tests": false },
      { "nivel": "alto", "patron": "supabase/functions/ingest/**", "motivo": "entrada del webhook de TradingView", "excepto_tests": false },
      { "nivel": "alto", "patron": "n8n/workflows/prd/**", "motivo": "workflows de n8n-prd: al llegar a main se aplican en producción", "excepto_tests": false },
      { "nivel": "alto", "patron": "infra/n8n/prd/**", "motivo": "versión y configuración de n8n-prd", "excepto_tests": false },
      { "nivel": "alto", "patron": "packages/backtest/config/**", "motivo": "parámetros y criterios pre-registrados: cambiarlos invalida el pre-registro", "excepto_tests": false },
      { "nivel": "alto", "patron": "pine/**", "motivo": "lo que dispara la alerta en vivo", "excepto_tests": false },
      { "nivel": "medio", "patron": "packages/radar-core/src/motor/**", "motivo": "motor de simulación compartido con el radar", "excepto_tests": true },
      { "nivel": "medio", "patron": "packages/radar-core/src/estrategias/**", "motivo": "reglas de las estrategias", "excepto_tests": true },
      { "nivel": "medio", "patron": "supabase/functions/**", "motivo": "lógica del radar en vivo", "excepto_tests": true },
      { "nivel": "medio", "patron": "n8n/workflows/pruebas/**", "motivo": "si cambia la firma de un webhook o un nodo Code sin test", "excepto_tests": true }
    ]
  },
  "gate": {
    "completo": ["typecheck", "lint", "test", "test:hooks", "deno:check", "brain:check", "spec:check", "portabilidad:check", "build"],
    "liviano": ["test:hooks", "brain:check", "spec:check"]
  },
  "rutas": {
    "spec": "docs/_md/Radar_Especificacion_Proyecto_v*.md",
    "spec_mapa": "docs/brain/spec-mapa.md",
    "indice": "docs/brain/INDICE.md",
    "reglas_proyecto": "docs/brain/reglas/",
    "decisiones": "docs/brain/decisiones/",
    "plantillas_produccion": ["n8n/workflows/prd/**"],
    "alias_fuentes": [
      { "patron": "\\bEspecificaci[oó]n del Radar v(\\d+(?:\\.\\d+)+)", "raiz": "Radar_Especificacion_Proyecto" }
    ]
  }
}
```

`base_pruebas` es el ref de `iapro-dev` (la base que ve la fábrica). Sin qa (v1.2.1, DE-06): `ramas_promocion` lleva solo
`main` y Sentry vigila solo `production` (`dev` queda fuera porque ahí se rompe a propósito). `base_produccion` y el host de n8n-prd son
**marcadores** (`iapro_prd_pendiente`, `radar-n8n-prd.pendiente.invalid`) hasta que existan: la guardia de la fábrica exige
un valor y lo usa para bloquear comandos que nombren producción. `tope_pr` 3 y `tope_revision` 6: una persona revisa.
`alias_fuentes` no admite una lista vacía (lo exige `config.mjs` de la fábrica): apunta a esta misma Spec.

## 16.2 Las 4 skills de proyecto (nombre fijo; las escribe este repo)

| Skill | Contenido para este proyecto |
|---|---|
| `reglas-proyecto` | Producto (IF-01, IF-02), Sergio decide, scopes `backtest`/`radar`, una RF por tarea salvo las tres tandas de §16.4, Regla D, mensaje canónico, idioma, decisiones que ninguna tarea cambia (§1.5), zonas de la Spec (§3 IF-01, §4 IF-02, §5 reglas, §6 datos, §13 índice RN, §15 pendientes), trampas de IDs (los `D-xx` son pendientes de §15; `RN-xx` son reglas de trading, no de UI) |
| `plataforma-datos` | Supabase es el cerebro: RLS, RPC `security definer`, triggers, pg_cron, Vault; nunca `UPDATE` directo a `senales`, `posiciones`, `parametros`; tests con mocks del cliente y pgTAP; nunca el proyecto prd desde tests; `supabase/migrations/**` riesgo alto; qué mira cada agente |
| `plataforma-automatizacion` | n8n solo transporta y avisa (§9); firma HMAC en todo webhook; dos instancias; `pruebas/` bajo, `prd/` alto; nunca el webhook de TradingView en n8n; Resend y Pushover solo desde n8n; secretos nunca en JSON |
| `stack-app` | §2.2 y §8.1: Next 16 App Router, Tailwind v4 `@theme`, base-ui sin Radix, paleta del Radar, Regla D, pantalla vs servidor (Server Components + RPC), Supabase Auth, Vercel, Sentry, vitest co-ubicado, `deno check` para `radar-core`, gate |

## 16.3 Orden de puesta en marcha (Fase 0, antes de la Tanda 1)

Actualizado en la v1.1.0 (25-nov-2026). Sergio aprobó todo junto en un cuestionario único (`docs/_planes/ASESORIA_PROYECTO-CASI-SOLO-20261125.md` §6).

1. **PR de arranque** (lo hace Claude en el PC): la fábrica **1.1.0** instalada desde `smorales-ia/fabrica` con
   `scripts/fabrica/instalar.mjs` (las versiones siguientes llegan solas con `fabrica-actualizar.yml`); esta Spec 1.1.0 y
   su mapa; D-00 aplicado; la **llave** de la Tanda 1 (`.fabrica/llave.json`, ADR-107 de la fábrica) con permisos
   `arranque-sin-etiqueta`, `sin-pausa-specs` y `pr-listo` (sin `auto-merge-si-verde`: el merge de la tanda es de
   Sergio) y el texto del issue en `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md`.
2. **GitHub** (lo hace Claude con la autorización de Sergio del 25-nov-2026): environments `dev`, `qa`, `produccion` y
   `fabrica`, rama `qa`, ruleset «proteger dev-qa-main», «Allow auto-merge» y permisos de Actions. Los secretos los pega
   Sergio (Claude nunca escribe claves).
3. **Visita 1 de Sergio** (guiada, una vez): secretos de Supabase en los environments `dev` y `qa`; token de servicio de
   Doppler para el ambiente de nube; ambiente de nube `radar` y rutinas «Fábrica» y «Reanudador» (§16.5); URL y token
   del disparo en el environment `fabrica`; cuenta de Vercel; los 3 merges del PR de arranque (`dev` → `qa` → `main`).
   (Hecho el 26-nov-2026. Desde la v1.2.1 no hay `qa`: la rama, su environment y `iapro-qa` se retiran, DE-06.)
4. Con la llave en `main` y en `dev`, `fabrica-issues.yml` crea solo el issue «Tanda: Backtest» y la fábrica parte.

## 16.4 Texto de los issues de tanda (listos para pegar)

**Tanda 1**

```
Título: Tanda: Backtest del Radar de Oportunidades (IF-01)

Requisitos: RF-01, RF-02, RF-03, RF-04, RF-05, RF-06, RF-07, RF-08, RF-09, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18
Orden sugerido: la tabla de bloques de la Spec §3.4 (cimientos → datos → motor → estrategias → matriz → Supabase → IF-01 → Actions → integración).
Notas: IF-01 sin prototipo v0: se construye desde la Spec §3.2 y §8 (DE-07). Los tests nunca usan la red:
fixtures en packages/. La fábrica no corre la matriz completa: eso es backtest-corrida.yml o el PC (DE-12).

## Respuestas
```

**Tanda 2** (solo tras la Puerta 1)

```
Título: Tanda: Radar de Oportunidades en vivo (IF-02)

Requisitos: RF-20, RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-37, RF-38, RF-39
Orden sugerido: la tabla de bloques de la Spec §4.5.
Notas: usa packages/radar-core y la tabla combinaciones de la Tanda 1; no reescribe indicadores ni motor. La estrategia aprobada es
E5 (RN-43; Puerta 1 del 24-dic-2026, Spec §3.6): activas oro 1d, EUR/USD 1d (condicionada por D-02) y BTC 4h (solo en papel, D-13).
Los fixtures van en packages/radar-core/fixtures/e5/ (RF-14: se generan en Actions o en el PC, nunca en la nube de la fábrica, RT-12).
Interfaz IF-02: la construye la fábrica directo desde la Spec §8.1 y §8.3, sin v0 (D-12).

## Respuestas
```

**Tanda 3** (ajustes del radar; solo con la Tanda 2 ya en `dev`)

```
Título: Tanda: Ajustes del Radar tras las respuestas de la fase specs (IF-02)

Requisitos: RF-20, RF-21, RF-23, RF-24, RF-26, RF-27, RF-28, RF-29, RF-30, RF-31, RF-32, RF-33, RF-34, RF-36, RF-37
Orden sugerido: la tabla de bloques de la Spec §4.7.
Notas: la Tanda 2 ya está en dev. RF-28 se construye completa (RN-46 y Spec §4.6, bloque 5). De las demás RF se construye solo la
diferencia entre el código de dev y lo que dicen la Spec §4.6 y las secciones corregidas en la v1.2.12: la spec de cada RF compara
primero el código con esas respuestas y lo que ya cumple no se toca. Las preguntas ya están respondidas en §4.6. Las migraciones
0001 a 0022 no se editan: los cambios de esquema van desde la 0023. No cambia reglas de trading, parámetros ni criterios.

## Respuestas
```

## 16.5 Rutinas en la nube

Igual que en `if-ejecutiva` (su `docs/brain/rutinas-fabrica.md`): rutina «Fábrica» (disparo por API; texto con
`smorales-ia/asistente_trading` como repo permitido) y «Reanudador» (cada hora, `52 * * * *` UTC), modelo
`claude-opus-5-5`, ambiente de nube propio `radar` con red limitada (`api.doppler.com`, `cli.doppler.com`, `github.com`,
`*.githubusercontent.com`, `*.supabase.co`, `*.up.railway.app`, `deno.land`, `jsr.io`, `registry.npmjs.org`) y script
de arranque que instala Doppler, hace `corepack enable` y `pnpm install --frozen-lockfile`; **sin conectores**. Los
secretos del disparo van al environment `fabrica` del repo. El cambio de cuenta usa el botón `fabrica-cuenta`
(ADR-092 de la fábrica).

## 16.6 Lo que la fábrica no decide

Decisiones de producto (una regla de trading, un umbral, un texto de aviso, un activo) son de Sergio: la spec de una
tarea las marca `BLOQUEADO: decisión de producto — <pregunta>` y la tanda las junta en el PR borrador. Lo técnico se
resuelve leyendo esta Spec, el brain y el código.

---

# 17. Cronograma con puertas

| Cuándo | Qué | Puerta |
|---|---|---|
| **Fase 0** (25–26 nov 2026) | Spec aprobada (v1.1.0); fábrica 1.1.0 y llave de la Tanda 1; GitHub configurado; Visita 1 de Sergio (§16.3) | Puerta 0 |
| **Tanda 1** (1 a 3 días, según la cuota de Claude) | La fábrica construye §3 por bloques, sin pausa tras las specs (llave); Sergio mergea el PR (= firma del pre-registro); la matriz corre sola en Actions y abre el issue «Puerta 1» (RF-18) | **Puerta 1** al cierre: ≥ 1 estrategia activa en ≥ 3 de 5 activos; si no, cierre |
| **Semanas 4–7** | Tras la Puerta 1: TradingView (D-04), demo OANDA (D-02, D-03, D-07), D-12; papel manual con alertas nativas y journal en IF-01/Supabase; **Tanda 2** en la fábrica (bloques 1–7); n8n-pruebas | — |
| **Semana 8** | Bloques 8–10 de la Tanda 2; promoción a `main`; Supabase Pro; n8n-prd | **Puerta 2** |
| **Semanas 9–12** | Papel con el radar completo; set de evaluación del redactor; informe mensual; contador (DJ 1929, F22) | — |
| **Meses 4–6** | Capital 3.000–5.000 USD con escalera; Fase 3 del guardián en backtest (RN-33) | **Puerta 3** (mes 5) |
| **Mes 7+** | Escalar 25–50 % por trimestre si se cumple; reglas de Fase 3 que aprobaron; Telegram; BTC spot si aprobó solo | — |

---

# Cierre y trazabilidad documental

- Esta Spec reemplaza como fuente normativa a `plan-backtest-v2.md`, `stack-backtest.md`, `stack-radar.md`,
  `radar-oportunidades-blueprint-v2.1.html`, `revision-expertos.html`, `decisiones-del-equipo.html` y
  `asi-funciona-el-radar.html`. Esos archivos conservan el **por qué** de cada regla y pasan a `docs/_fuentes/` (D-00).
- Al cambiar esta Spec: versión en la cabecera y en el historial, `git mv` al nuevo número, `pnpm spec:mapa` y todas las
  referencias en el mismo commit. Prohibida una especificación paralela.
- Decisiones de arquitectura u operación posteriores: un ADR en `docs/brain/decisiones/`, que apunta a la sección de
  esta Spec que cambia.
