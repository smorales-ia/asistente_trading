# ADR-017 · Las respuestas de la Tanda 2 llegaron después de partir la construcción: no se reempieza

- **Estado:** aceptada — decisión de Sergio del 25-dic-2026: «Sí» a escribir las respuestas del equipo en la Spec y a
  abrir el PR con los dos cambios de workflows, sin frenar la tanda
- **Contexto:** issue 132 · PR 141 (borrador de la tanda) · PR 142 (workflows de RF-39) · §4.6 · RN-34 · RN-46 · D-13
  (Spec v1.2.13) · skill `fabrica` §Tanda, §Desbloqueo y §Autoreparación

## Contexto

La fase «solo specs» de la Tanda 2 terminó el 24-dic-2026 con 21 specs y la de integración: dos bloqueadas (RF-28,
por una contradicción entre RF-28 y RN-46; RF-39, por el candado de `.github/`) y 96 preguntas que no bloqueaban, cada
una con su supuesto escrito. La tanda quedó detenida a la espera de la señal de Sergio: pegar las respuestas en el issue
y quitar la etiqueta de revisión del PR borrador.

La etiqueta se quitó a las 23:30 (hora de Chile) sin respuestas en el issue, mientras el equipo todavía las preparaba.
La fábrica leyó la señal como está diseñada y a las 23:53 empezó la construcción con los supuestos de las specs; los
bloques 5 (RF-28) y 9 (RF-39) quedaron PARCIAL desde la spec. Las respuestas estuvieron listas minutos después. Una
tanda en construcción no vuelve a leer el issue (`estado.mjs respuestas` vale solo tras la fase specs), así que la vía
normal ya no servía.

De las 96 respuestas, unas 76 confirman el supuesto con que se construye y unas 20 lo cambian.

## Decisión

1. **La tanda no se frena ni se reempieza.** Sigue desde donde va (regla de Sergio para todo proceso largo). Frenarla
   obligaba a rehacer las 22 specs y a perder lo construido.
2. **Las respuestas quedan en la Spec §4.6**, una por pregunta, y mandan sobre el supuesto de la spec de la tarea. Las
   secciones que cambian de letra se corrigieron en la misma versión (v1.2.12).
3. **Bloque 9 (RF-39):** los dos cambios de `.github/workflows/` van en el PR 142, hecho por una sesión con el OK de
   Sergio. Con ese PR en `dev`, el bloque se repara con el procedimiento de la fábrica (`estado.mjs reabrir 132 9` o
   `reparar`, FA-187).
4. **Bloque 5 (RF-28):** con RN-46 y RF-28 ya sin contradicción, el bloque se reabre igual (`estado.mjs reabrir 132 5`).
5. **Lo que cambia un supuesto entra después**, como ajustes de una RF cada uno, cuando el PR de la tanda esté en
   `dev`. La lista está abajo. Hasta entonces el código de la tanda puede diferir de §4.6 en esos puntos, y manda §4.6.
6. **Si el bloque 2 se bloquea** (es base; las specs de RF-21 y RF-23 no calzan en el formato del aviso), se destraba
   con §Desbloqueo de la skill `fabrica`, usando el contrato del aviso de §4.6 como respuesta.

## Lo que cambia un supuesto (ajustes posteriores)

- **Esquema:** `check` de `notas_journal`; `clase`, `stop_tope_pct`, `paso_unidad` y la unidad del costo en `activos`;
  `instrumento_vivo` y `broker` por migración; versión 1 de `parametros` por migración; `emergencia` en `parametros`.
- **Cierre de posiciones:** `mover_stop()` y su botón; motivo `no_llenada`; sexto dato de `cerrar_posicion`.
- **Detección:** `t` en milisegundos y `alert_name` armado por `detectar`; latido con todo aviso; vigencia de la señal
  de BTC 4h; el paso a `notificada` dentro de `marcar_notificacion`.
- **Guardián y avisos:** precio de BE y financiación estimada; aviso según la variante de gestión; título «MOVER STOP»
  y los otros textos de RF-29 P1; unidad del paso en el 🟢; horario del watchdog; gracias de healthchecks.
- **Pine:** la paridad se mide en dos partes.
- **Pantallas:** incoherencias del redactor en ámbar; gráfico por `activos.broker`; textos de RF-33 P4 y RF-36 P3;
  columnas del CSV; «el mismo mes» en hora de Chile; motivo obligatorio siempre; y los choques entre specs de INT-1 P6.

## Alternativa descartada

Frenar la tanda (quitar la etiqueta de disparo del issue), cerrar el PR 141 sin fusionar, pegar las respuestas y
relanzar. Deja las specs coherentes desde el inicio, pero rehace la fase specs completa y son cuatro pasos manuales de
Sergio. Se descartó porque la mayoría de las respuestas confirma lo que ya se construye.

## Consecuencias

- La Spec va por delante del código en la lista de arriba hasta que entren los ajustes; el PR de la tanda debe decirlo
  en sus pendientes.
- Lección de operación: la señal «ya respondí» y las respuestas van en ese orden. Una sesión que ofrece preparar las
  respuestas debe decir, en el mismo mensaje, que la etiqueta se quita después de pegarlas, no antes.

## Actualización (25-dic-2026, con la tanda cerrada)

La tanda cerró con 8 bloques listos y los bloques 5 y 9 PARCIAL. Los puntos 3 y 4 de la decisión decían «se reabre» y
la fábrica no lo permite: `estado.mjs reabrir` rechaza un bloque que quedó PARCIAL por una spec BLOQUEADA (skill
`fabrica` §Desbloqueo), porque esa spec no tiene criterios que construir. Los dos bloques se resuelven fuera de la
tanda y se **anotan** (`estado.mjs reparar`, FA-187):

- **Bloque 9 (RF-39):** los dos workflows entraron con el PR 142. La prueba del contrato
  (`scripts/producto/supabase-deploy.check.mjs`) y el paso 2 de `docs/brain/supabase.md` van en un PR aparte a `dev`.
  Con ese PR en `dev` se anota «arreglado: <los dos PR>».
- **Bloque 5 (RF-28):** se construye sobre `dev`, con el PR de la tanda ya fusionado, usando RN-46 y §4.6.

**Decisión de Sergio (25-dic-2026, Spec v1.2.13):** RF-28 y los ajustes de la lista de arriba no entran como tareas
sueltas sino en una tercera tanda de la fábrica («Tanda: Ajustes del Radar», Spec §4.7 y §16.4), en un solo PR. En el
estado de la tanda 132 el bloque 9 queda anotado «arreglado» (PR 142 y PR 146) y el bloque 5, «pasa a la Tanda 3».

Lección: un comando de la fábrica que se escribe en una decisión se ensaya antes en una copia de trabajo.
