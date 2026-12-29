# Tanda #152 · Tanda: C · Ajustes del Radar tras las respuestas de la fase specs (IF-02)

<!-- Lo escribe scripts/fabrica/estado.mjs en cada paso de la tanda (DF-041): no se edita a mano. -->

- **Fase:** specs · **Etapa:** pruebas
- **Bloques:** 7 · listos 0 · parciales 0 · bloqueados 0 · por hacer 7
- **Detenida:** terminó la fase «solo specs». La construcción empieza cuando Sergio responde las preguntas de abajo.
- **Cómo responder:** edita el texto del issue y agrega al final una sección `## Respuestas` con una línea por pregunta («RF-53 · P2: solo horas»; la factory no lee comentarios); después quita la etiqueta «revision-sergio» de este PR. Cada respuesta manda sobre lo que la spec suponía: la factory rehace todas las specs con ellas antes de construir.

## Bloques
| k | Bloque | RF | Base | Etapa | Resultado | Vueltas | Causa |
|---|---|---|---|---|---|---|---|
| 1 | esquema y RPC | RF-20, RF-26 | sí | spec | — | 0 | — |
| 2 | ingesta y detección | RF-21, RF-23 | sí | spec | — | 0 | — |
| 3 | guardián, notificaciones y n8n | RF-24, RF-29, RF-31, RF-37 | no | spec | — | 0 | — |
| 4 | informe mensual y regla de pausa | RF-28 | no | spec | — | 0 | — |
| 5 | Pine y paridad | RF-30 | no | spec | — | 0 | — |
| 6 | redactor y pantallas | RF-27, RF-32, RF-33, RF-34, RF-36 | no | spec | — | 0 | — |
| 7 | integración | INT-1 | no | spec | — | 0 | — |

## Specs de la fase «solo specs»
| RF | Bloque | Spec | Causa |
|---|---|---|---|
| RF-20 | 1 | lista | — |
| RF-26 | 1 | lista | — |
| RF-21 | 2 | lista | — |
| RF-23 | 2 | lista | — |
| RF-24 | 3 | lista | — |
| RF-29 | 3 | lista | — |
| RF-31 | 3 | lista | — |
| RF-37 | 3 | lista | — |
| RF-28 | 4 | lista | — |
| RF-30 | 5 | lista | — |
| RF-27 | 6 | lista | — |
| RF-32 | 6 | lista | — |
| RF-33 | 6 | lista | — |
| RF-34 | 6 | lista | — |
| RF-36 | 6 | lista | — |
| INT-1 | 7 | lista | — |

## Preguntas para Sergio
- **RF-20** · P1 · ¿La migración debe cargar también `clase`, `stop_tope_pct`, `paso_unidad`, `spread_costo` y su unidad de los 9 activos, para que `iapro-dev` no quede con esas columnas vacías hasta la próxima `subir`? · **Bloquea:** no · **Se resuelve con:** Spec §4.6 «Activos» («`pnpm backtest subir` las copia»): esta spec no las carga por migración; RF-23 e INT-1 lo tienen en cuenta.
- **RF-20** · P2 · Si `iapro-dev` ya tiene filas en `parametros` al desplegar, ¿se deja sin versión 1 o se agrega como versión nueva no vigente? · **Bloquea:** no · **Se resuelve con:** S5 (se deja como está; la vigente de `dev` sigue mandando) · Spec §6.3 `parametros` (una vigente).
- **RF-26** · P1 · ¿El motivo de la desviación por mover el stop en contra se guarda como el código fijo `stop_en_contra` (S2), o Sergio quiere escribir su propio motivo (sería un tercer dato de `mover_stop`, que §6.4 no tiene)? · **Bloquea:** no · **Se resuelve con:** Spec §6.4 fila `mover_stop` y §4.6 RF-33 · P1.
- **RF-26** · P2 · Los números de migración del bloque 1: esta spec supone que RF-20 usa solo la `0023` (S1). Si la spec de RF-20 usa más de un número, la de RF-26 corre al siguiente y el director o INT-1 lo ajustan antes de construir · **Bloquea:** no · **Se resuelve con:** la spec de RF-20 de esta tanda, su §4.
- **RF-24** · P1 · La propuesta de trailing se guarda con `regla = 'be'` y `accion = 'mover_stop_trail'`, porque §6.3 no trae `trail` en `evaluaciones_guardian.regla` (S3). ¿Basta así, o se suma `trail` a esa lista? Si se suma, cambian la Spec y el `check` de la tabla, y los textos de RF-29 y RF-33 la nombrarían aparte · **Bloquea:** no · **Se resuelve con:** Spec §6.3, RN-32 y §4.6 RF-24 P4.
- **RF-24** · P2 · En BTC 4h, ¿el trailing tampoco se evalúa mientras el Pine de 4h no mande el ATR diario, como la EMA50 en P6? Esta spec lo deja sin evaluar (S4). Solo importa si la combinación activa de BTC 4h tiene la variante `trailing_2atr_tras_1r` · **Bloquea:** no · **Se resuelve con:** Spec §4.6 RF-24 P6 y `combinaciones.variante_gestion` de BTC 4h en `iapro-dev`.
- **RF-24** · P3 · El mensaje 🟠 debe mostrar el stop propuesto (P3). ¿La spec de RF-29 de esta tanda lo trae en su SÍ, con su texto? Esta RF deja el dato en `datos.stop_propuesto` (C14), y el texto es de las plantillas (§4.6 RF-29 P1) · **Bloquea:** no · **Se resuelve con:** `01-spec-RF-29.md` de esta tarea, y si falta, INT-1.
- **RF-29** · P1 · ¿La spec de RF-24 de esta tanda guarda la financiación estimada en `evaluaciones_guardian.datos.financiacion_r` (en R) y el precio de BE en `datos.stop_nuevo`? · **Bloquea:** no · **Se resuelve con:** la spec de RF-24 de #152 (bloque 3) o INT-1 (§4.7).
- **RF-29** · P2 · Con la variante trailing (RF-24 P4), ¿el 🟠 también se titula «MOVER STOP»? Hoy la base solo acepta `accion` en `cerrar`, `mover_stop_be` o `ninguna` (`0016_radar_guardian.sql:106`) · **Bloquea:** no · **Se resuelve con:** la spec de RF-24 de #152 y una respuesta de Sergio.
- **RF-29** · P3 · La tarjeta de Señales (`tarjeta-senal.tsx:45`) llama a `plantillaSenal` sin `unidad` y muestra «(0,6)». §8.3 pide «pasos (y unidades)» en la tarjeta · **Bloquea:** no · **Se resuelve con:** la spec de RF-32 de #152 (bloque 6) o INT-1.
- **RF-29** · P4 · En BTC 4h la señal vence al fin de la próxima ventana (RF-23 P4), pero el 🟢 dice siempre «Vence: próximo cierre» (literal de §8.3). ¿Se queda así? · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio y Spec §8.3.
- **RF-29** · P5 · ¿Confirmas «El aviso semanal» y «El aviso del informe mensual» (S4)? · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio.
- **RF-31** · P1 · `estado_sistema()` no existe en `dev`. §4.6 (RF-31 P1, RF-35 P3, INT-1 P7) se la da a RF-35, que §4.7 deja fuera de esta tanda. Pero la guía de §4.7 pide a «RF-31, RF-37» «un problema una sola vez al día», y eso solo lo puede cumplir esa RPC. Esta spec la deja en los pendientes del PR (regla de §4.7), así que `RD-watchdog` queda sin con qué trabajar. ¿La construye una tarea aparte, o RF-31 en esta tanda con un pedido nuevo? · **Bloquea:** no (el resto de RF-31 no depende de ella) · **Se resuelve con:** respuesta de Sergio; Spec §4.6 RF-35 P3, §4.7 «Fuera», §9.2.
- **RF-31** · P2 · La línea «Sin narrativa este mes.» (§4.6 RF-31 P6) queda en RF-28 por la guía de §4.7 («el informe sin narrativa si Claude falla»). Hoy `plantillaInforme` dice «La narrativa de este mes no está disponible · Las métricas están en el dashboard del radar» (`scripts/n8n/plantillas.ts:276`). La spec de RF-28 tiene que incluirla en su SÍ; si no, la cierra INT-1 · **Bloquea:** no · **Se resuelve con:** spec de RF-28 de #152 (bloque 4) o INT-1 (§4.7).
- **RF-28** · P1 · ¿Confirmas los textos del informe y de `motivo_pausa` de C6, C8, C22 y C23? · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio (precedente: §4.6 RF-29 P1 aceptó los textos propuestos).
- **RF-28** · P2 · RN-46 dice que la curva se reinicia «cuando Sergio acepta una pausa y la combinación vuelve con otra regla», pero la Spec no dice dónde queda esa aceptación: aquí la curva va por `combinacion_id` y no se reinicia · **Bloquea:** no · **Se resuelve con:** Spec §5.7 RN-46 y el pedido aparte de §4.6 RF-28 («que detectar las frene sola»).
- **RF-28** · P3 · «En esos dos estados y cuando falta la fila de diseño no hay propuesta» se aplica también a la rama PF (C9). Es inalcanzable en la práctica (§4.6 29-dic) · **Bloquea:** no · **Se resuelve con:** Spec §5.7 RN-46.
- **RF-28** · P4 · Sacar las velas con señal puede hacer que una cifra contrafactual cuente un objetivo tras un stop no visto: la «cota inferior» no es estricta en ese caso · **Bloquea:** no · **Se resuelve con:** Spec §4.6 RF-28 P4 al construir.
- **RF-30** · P1 · Esta spec compara `hi` y `lo` del Pine contra el tramo calculado sobre las velas de TradingView, y lo juzga a 1e-6 (S1). La otra lectura de §4.6 P3 es comparar `hi`/`lo` contra la serie del backtest y solo informar la diferencia. ¿Te sirve así? · **Bloquea:** no · **Se resuelve con:** Spec §4.6 RF-30 P3 y P5
- **RF-32** · P1 · ¿Confirmas el título «Incoherencias» de la sección ámbar (S4) y los rótulos «Consola de Backtest» y «Dashboard del Radar» del enlace entre consolas (S5)? Cada uno se cambia en una línea · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio en el issue.
- **RF-32** · P2 · Choque con RF-29 (§6, riesgo de integración): el bloque 3 cambia a «ORO» el literal del test de la tarjeta sin cambiar la tarjeta. ¿Lo arregla el bloque 3 o lo deja a este bloque? · **Bloquea:** no · **Se resuelve con:** el director al componer el bloque 3, o la spec INT-1 de #152 (§4.7 «arregla los choques entre specs»).
- **RF-33** · P1 · ¿Confirmas los textos de S2 (ayuda, toast, aviso en contra y rótulo «Nuevo stop») y el encabezado «Financiación estimada (R)» de S5? Cada uno se cambia en una línea · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio en el issue.
- **RF-33** · P2 · Con la variante trailing, RF-24 guarda `regla = 'be'` y `accion = 'mover_stop_trail'` (`01-spec-RF-24.md` S3 y P1). La tabla mostrará entonces «Mover el stop a breakeven (BE)» para una propuesta de trailing. ¿Basta así, o la propuesta de trailing lleva su propio texto? · **Bloquea:** no (solo importa si una combinación activa opera con trailing, y la P1 de RF-24 sigue abierta) · **Se resuelve con:** Spec §4.6 RF-24 P4 y RF-33 P4, `01-spec-RF-24.md` P1, INT-1.
- **RF-34** · P1 · ¿Confirmas los títulos «Caída acumulada», «Umbral de caída», «Empates sin resolver» y «Propuesta de pausa» de la tabla de Métricas (S5), el activo como `xauusd` en el CSV (S2) y el CLP con 2 decimales (S3)? Cada uno se cambia en una línea · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio en el issue (precedente: §4.6 RF-29 P1 aceptó los textos propuestos).
- **RF-36** · P1 · ¿Quieres un texto propio cuando falta el motivo (por ejemplo «Escribe el motivo de esta versión.») en vez del aviso del navegador que da `required`? · **Bloquea:** no · **Se resuelve con:** Spec §4.6 RF-36 · P3 y P6 (fijan dos textos y que el motivo es obligatorio, no un texto para el motivo vacío); mientras, S2.
- **INT-1** · P1 · Con la variante trailing, el guardián guarda `regla = 'be'` y `accion = 'mover_stop_trail'` (`01-spec-RF-24.md` S3). Hoy la plantilla le pondría «🟠 CERRAR» y «Acción: mover_stop_trail en tu ventana» (`plantillas.ts:186-188`), y la pantalla «Mover el stop a breakeven (BE)». ¿Qué título y acción lleva ese aviso (por ejemplo «🟠 MOVER STOP … Acción: mover el stop a <precio> en tu ventana»)? Junta `01-spec-RF-24.md` P1, `01-spec-RF-29.md` P2 y `01-spec-RF-33.md` P2 · **Bloquea:** no (solo pasa si una combinación activa opera con trailing) · **Se resuelve con:** Spec §4.6 RF-24 · P4, RF-29 · P1 y respuesta de Sergio.
- **INT-1** · P2 · Con todos los bloques en un mismo diff contra `origin/dev`, estos criterios de las specs hermanas fallan aunque cada bloque esté bien, porque otro bloque toca lo que ellos piden intacto: RF-21 C4 (`supabase/config.toml`, lo tocan RF-24, RF-27, RF-31 e INT-1), RF-23 C12 (`flujo-senal.test.ts`, RF-29 cambia dos `expect`), RF-24 C15 (`pine`, RF-30; y el pgTAP `0016`, RF-20), RF-26 C14 y RF-30 C12 (`packages/radar-core`, RF-23, RF-24, RF-28 y RF-31), RF-29 C6 (una sola migración nueva), RF-31 C9 (`infra/`, RF-37) y RF-31 C10 (`informe.mjs` y `RD-informe.json`, RF-28). Además RF-29 cambia el literal de `tarjeta-senal.test.tsx` en el bloque 3 y la tarjeta cambia recién en el bloque 6 (`01-spec-RF-32.md` P2). ¿Los mide el auditor contra el commit de su bloque, como ya dice RF-21 C4, o el director los reescribe antes de construir? · **Bloquea:** no para INT-1, pero sin eso la auditoría de la tanda sale FALLA · **Se resuelve con:** esas specs y Spec §4.7.
- **INT-1** · P3 · El informe mensual (RF-28) no fija el singular «1 operación cerrada» que sí usa Métricas (`01-spec-RF-34.md` C4). C13 compara solo con 3 operaciones. ¿Se usa el singular también en el correo? · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio (P1 de `01-spec-RF-28.md` y de `01-spec-RF-34.md`).
