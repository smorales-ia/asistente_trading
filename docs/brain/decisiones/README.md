# Decisiones (ADR)

Una decisión por archivo, ~15 líneas: fecha, quién decidió, estado, dónde está normada, contexto, decisión y
consecuencias. Las decisiones de **producto** se normalizan en la Spec (§2.3 DE-xx, §15 D-xx); el ADR solo deja
constancia y apunta a la sección. Las de arquitectura u operación viven aquí.

## Decisiones de este repo

Un ADR nuevo toma el número siguiente a la última fila de esta tabla. Los números de este repo son solo suyos: las
decisiones de la fábrica se llaman DF-nnn y viven en su propio cerebro (abajo).

| ADR | Decisión | Fecha |
|---|---|---|
| [001](ADR-001-fabrica-supabase-dev-qa-prd.md) | La fábrica se instala en este repo; Supabase es la plataforma de datos y el cerebro; ambientes dev → qa → prd (prd se crea al pasar a producción); los ambientes los reemplazó ADR-004 | 17-nov-2026 |
| [002](ADR-002-backtest-en-typescript.md) | El backtest se escribe en TypeScript: una sola implementación (`radar-core`) para backtest y radar (DE-02) | 17-nov-2026 |
| [003](ADR-003-despertador-supabase-n8n.md) | El despertador de Supabase (`RD-despertador`) corre en el n8n de pruebas de la fábrica hasta que exista el del Radar: dos veces al día, consulta real con la clave publicable (desde el 8-dic-2026, solo `iapro-dev`) | 28-nov-2026 |
| [004](ADR-004-dos-ambientes-dev-prd-sin-qa.md) | Dos ambientes, dev y prd: el Radar no tiene qa (`iapro-qa` queda sin uso; reemplaza los ambientes de ADR-001) | 8-dic-2026 |
| [005](ADR-005-corrida-reanudable.md) | La corrida que se corta sigue desde donde quedó: cada bloque se guarda apenas termina y no se vuelve a correr (RO-01) | 18-dic-2026 |
| [006](ADR-006-muestra-insuficiente-no-es-rechazo.md) | Una estrategia que no llegó al mínimo de operaciones no queda «descartada»: queda NO COMPROBABLE, y lo que se revisa son sus reglas | 22-dic-2026 |
| [007](ADR-007-el-tope-de-stop-duplica-a-rn-03.md) | El tope de stop de RN-07 descarta operaciones que RN-03 declara ejecutables con riesgo de 1 % (propuesta: espera decisión de Sergio) | 22-dic-2026 |
| [008](ADR-008-la-revision-no-tiene-salida.md) | La revisión por drawdown de 10 % no tiene salida posible y apaga la corrida para siempre: es el filtro más grande del backtest; el backtest la reanuda al 0,5 %, en vivo no cambia nada | 22-dic-2026 |
| [009](ADR-009-e2-y-e3-no-generan-senales-suficientes.md) | E2 y E3 no están filtradas: casi no nacen (337 y 102 señales en catorce años contra 8.554 de E1), así que no pueden llegar a las 300 operaciones ni quitando todos los filtros (propuesta: espera decisión de Sergio) | 23-dic-2026 |
| [010](ADR-010-e4-continuacion-tras-pausa-de-volatilidad.md) | E4 · Continuación tras pausa de volatilidad (RN-42): una estrategia nueva con tres condiciones, con su hipótesis escrita antes de la primera corrida y parámetros que no se reajustan según el resultado | 23-dic-2026 |
| [011](ADR-011-upsert-de-backtests-por-codigo.md) | El upsert de `backtests` resuelve por `codigo` y no por el índice de seis columnas: la tabla tiene dos reglas únicas que no coinciden, y un cambio de parámetros hacía chocar el INSERT con la que el `on_conflict` no cubría (409) | 23-dic-2026 |
| [012](ADR-012-e5-nuevo-maximo-de-52-semanas.md) | E5 · Nuevo máximo o mínimo de 52 semanas (RN-43): tras quedar las cuatro descartadas en el diseño, una estrategia de una sola condición con hipótesis de anclaje al máximo anual (literatura anterior al período de diseño), parámetros que no se reajustan, y la regla de que no hay tercer intento sin revisar los criterios | 24-dic-2026 |
| [013](ADR-013-puerta-abierta-e5-y-refirma-declarada.md) | Puerta abierta de E5 al fuera de muestra (RN-44) con la regla escrita antes de abrir 2019–2026, y re-firma declarada del pre-registro (RN-25 v1.2.6, RPC `refirmar_preregistro`): la firma única de la Tanda 1 impedía que cualquier estrategia posterior llegara al bloque prueba | 24-dic-2026 |
| [014](ADR-014-fuera-de-muestra-agrupado-y-rejuicio-de-e5.md) | RN-29 se juzga sobre una corrida agrupada por estrategia (el bloque prueba no la tenía: juzgó a E5 combinación por combinación con el mínimo de 50 operaciones, 50 entre las cuatro) y re-juicio único de las mismas operaciones de E5 con `rejuzga_fuera_de_muestra` declarado | 24-dic-2026 |
| [015](ADR-015-puerta-abierta-e2-comparada-con-e5.md) | RN-44 pasa a una lista declarada y E2 entra al fuera de muestra tal cual, con todas sus combinaciones, para compararla con E5 (decisión de Sergio, riesgo de dos intentos escrito antes de mirar); re-firma con `rejuzga_fuera_de_muestra` porque el vigente ya corrió su fuera de muestra | 24-dic-2026 |
| [016](ADR-016-despues-de-la-puerta-1.md) | Tras la Puerta 1 con E5: va la Tanda 2 (con D-02 y D-13 condicionando EUR/USD y BTC 4h); el costo real se mide en demo y no re-juzga el pasado; el universo ampliado entra solo en papel, todos o ninguno, sin subir el tope de posiciones; E6 de cambio de mes no se corre ahora y todo intento nuevo exige 250 operaciones y ganarle al azar (RN-47); D-12 a D-16 resueltos el 24-dic-2026. No toca el pre-registro (Spec v1.2.15 §3.6 · §5.5 · §15 · §16.4) | 24-dic-2026 |
| [017](ADR-017-respuestas-de-la-tanda-2-despues-de-partir.md) | Las respuestas a la fase «solo specs» de la Tanda 2 llegaron con la construcción ya en marcha: la tanda no se reempieza; las respuestas quedan en la Spec §4.6 y mandan sobre los supuestos; los bloques 5 y 9 se reparan con el procedimiento de la fábrica (RF-39 por el PR 142) y lo que cambia un supuesto entra después como ajustes | 25-dic-2026 |
| [018](ADR-018-umbral-de-la-pausa-acotado-y-caida-en-vivo.md) | El umbral de la pausa de RN-46 se acota al rango **3 %–8 % del capital** (por debajo lo dispara el ruido de dos o tres pérdidas seguidas; por encima la escalera de RN-02 ya frenó la cuenta) y queda fijado cómo se mide la caída en vivo: misma función y capital base que la corrida de diseño, desde la primera operación cerrada de la combinación, sin reiniciar con cada versión mensual de parámetros, y estados `sin_datos` e `insuficiente` en vez de «0,0 %». Queda pendiente si la vara se escala por la raíz de las operaciones (RN-46 en §5.7 y el marco en §4.6, v1.2.14). No toca el pre-registro | 29-dic-2026 |
| [019](ADR-019-registro-del-aviso-diario-en-jobs-runs.md) | `estado_sistema()` (RF-35) recuerda en `jobs_runs` qué problema ya avisó hoy, porque `notificaciones` no tiene columna de creación y sus filas las inserta n8n después; queda `volatile` y solo para el service role, y el día de una notificación `fallida` se lee de `proximo_intento`. No crea ni altera ninguna tabla | 2-ene-2027 |

## Las decisiones de la fábrica (DF-nnn)

No se copian aquí. Viajan con la fábrica en `.fabrica/brain/decisiones/` ([índice](../../../.fabrica/brain/README.md)),
se citan `DF-nnn` y se actualizan solas con cada versión (`fabrica-actualizar.yml`). Hasta el 25-nov-2026 este repo
guardaba 46 resúmenes heredados de `if-ejecutiva` con números ADR-0xx; se borraron al instalar la fábrica 1.1.0 y cada
cita pasó a su DF con el mismo número (asesoría «dos cerebros», `docs/_planes/ASESORIA_DOS-CEREBROS-20261119.md` §5).
