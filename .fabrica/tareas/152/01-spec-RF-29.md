# Spec · tarea 152 · RF-29 · Ajustes de la cola `notificaciones` y de las plantillas tras §4.6

Estado: LISTA

- **Interfaz:** transversal (Supabase y n8n de IF-02, Flujos B, D y E) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 3/7 (guardián, notificaciones y n8n; con RF-24, RF-31 y RF-37)

## 1. Objetivo
RF-29 ya está en `dev` (Tanda 2). Aquí entra solo lo que las respuestas de Spec §4.6 cambian. La señal pasa de `nueva` a
`notificada` dentro de `marcar_notificacion` cuando su primer aviso queda enviado. Los mensajes que lee Sergio cambian así:
el activo va corto («ORO»), el aviso de BE se titula «MOVER STOP», el 🔴 dice «El aviso de señal» o «El aviso de cierre»,
la financiación del 🟠 dice «estimada», el 🟢 muestra la unidad del paso y el correo semanal dice «caída». La base decide
el estado y n8n solo transporta (Spec §1.5 regla 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-29** (fila de la definición), con ⚠ en el mapa: dos filas, la de §4.3 y la de la guía de §4.7. No se
  contradicen. §4.7 dice qué revisar y, según §4.6, manda §4.6.
- **Spec §4.7**, fila RF-29 de la guía: «paso a `notificada` dentro de `marcar_notificacion`; textos de RF-29 P1;
  financiación «estimada» en el 🟠; unidad del paso en el 🟢». Reglas de la tanda: solo la diferencia con `dev`, las
  migraciones 0001–0022 no se editan y los cambios de esquema van desde la 0023 con su pgTAP.
- **Spec §4.6** (manda):
  - RF-29 · P1: el BE se titula «MOVER STOP», no «CERRAR»; el 🔴 dice «El aviso de señal» o «El aviso de cierre», no la
    palabra interna; el activo va corto («ORO»), sin paréntesis; «caída» en vez de «drawdown»; las horas, en hora de Chile.
  - RF-29 · P2: el 🟠 muestra la financiación estimada que guarda el guardián (RF-24 P3), con la palabra «estimada». Sin
    dato, ese tramo se omite.
  - RF-29 · P3: `paso_unidad` va en `activos` y el 🟢 muestra la unidad.
  - RF-29 · P4: si la fila ya no está pendiente, `RD-notificar` termina sin enviar, y sus llamadas a Resend y Pushover
    cortan antes de 60 s.
  - RF-29 · P5 → RF-35. RF-29 · P6 → RF-31.
  - INT-1 · P4: dentro de `marcar_notificacion`, cuando el primer aviso de la señal queda enviado, la señal pasa de
    `nueva` a `notificada` en la misma transacción.
  - INT-1 · P7: el paso a `notificada` va en RF-29.
  - RF-20 · P1: ese paso se escribe solo por RPC, nunca con `UPDATE` directo.
  - «Activos»: RF-20 suma `paso_unidad` a `activos`.
  - RF-24 · P3 y P4: el aviso trae el precio exacto de BE y el guardián guarda la financiación estimada que usó.
  - RF-31 · P2: los textos se arman en `RD-notificar` con las plantillas de RF-29, y RF-31 copia las plantillas
    compiladas a un nodo, con su prueba de identidad.
- **Spec §6.3**: `senales.estado {nueva, notificada, …}`, sin `UPDATE` directo, estados por RPC. `notificaciones` y
  `evaluaciones_guardian` (`datos jsonb`, `regla`, `accion`). **Spec §8.3**: formato literal de los mensajes (🟢 SEÑAL ·
  ORO · largo) y tarjeta de Señales. **Spec §9.2 y §9.3**: `RD-notificar`, el bloque copiado en el JSON y `prd/`
  derivado con `derivar-prd.mjs`. **RNF-03** (marca repetida sin efecto) · **RNF-07** (UTC en la base, hora de Chile al
  mostrar).
- **ADR-017**: las respuestas de §4.6 entran en la Tanda 3. Nombra «el paso a `notificada` dentro de
  `marcar_notificacion`» y «la unidad del paso en el 🟢».
- Skills: `plataforma-datos` (RPC `security definer` con `search_path = ''`, sin `UPDATE` directo a `senales`, pgTAP por
  RPC, migración nueva y nunca editar una aplicada), `plataforma-automatizacion` (n8n no decide; bloque copiado idéntico al
  módulo; `prd/` derivado, nunca editado a mano), `stack-app` (Vitest co-ubicado, `deno check`), `reglas-proyecto`
  (§Mensajes: español con tildes, sin exclamaciones, sin palabras internas).
- **Premisa medida (FA-48), código de `dev`:**
  - `supabase/migrations/0017_radar_notificaciones.sql`: `marcar_notificacion` deja la notificación `enviada` y no toca
    `senales`. Nadie pasa una señal a `notificada`: con Grep, `'notificada'` solo aparece en listas de estados, en
    0012, 0013 y `supabase/functions/detectar/procesar.ts:73`. `tomar_notificacion` arma `datos.activo` con `nombre` y
    `paso`, sin `unidad`.
  - `scripts/n8n/plantillas.ts`:
    - `plantillaSenal` y `plantillaCerrar` usan `activo.nombre.toUpperCase()`, que da «ORO (XAU/USD)».
    - `plantillaCerrar` titula siempre «🟠 CERRAR» y escribe «financiación 0,17R», sin «estimada».
    - `plantillaSistema` escribe «El aviso senal» o «El aviso cerrar».
    - `plantillaSemana` escribe «drawdown».
    - `plantillaSenal` ya acepta `activo.unidad` y `renderizar` ya la pasa, pero la base no la manda.
  - El tramo `<rd-plantillas>` de `n8n/workflows/pruebas/RD-notificar.json` es la transpilación de `plantillas.ts`
    (`scripts/n8n/workflows.test.mjs` › «RF-31 · C18 · el tramo rd-plantillas…»). `prd/RD-notificar.json` sale de
    `scripts/n8n/derivar-prd.mjs`.
  - También usan las plantillas `apps/dashboard/components/radar/tarjeta-senal.tsx` (la tarjeta de Señales usa
    `plantillaSenal`) y dos tests que fijan «ORO (XAU/USD)»: `tarjeta-senal.test.tsx:46,61,143` y
    `supabase/functions/_integracion/flujo-senal.test.ts:269,288`.
  - Dos pgTAP quedan desactualizados con el cambio: `supabase/tests/0017_radar_notificaciones.test.sql:208-212` exige
    `datos.activo` igual a `{nombre, paso}`, y `supabase/tests/integracion_radar.test.sql:135-142` exige «la señal sigue
    nueva» después de marcar el email como enviado.
  - **Ya cumple, no se toca:**
    - RF-29 P4: `armarEnvio(null)` devuelve `null`, y los nodos «Enviar por Resend» y «Enviar por Pushover» tienen
      `timeout` 30000.
    - «Horas en hora de Chile»: las plantillas no muestran horas, y las fechas van en `America/Santiago` (`diaMes`, test
      «del 2 mar»).
    - P5: ya existe `reintentar_notificacion` (`integracion_radar.test.sql:406`).
    - P6: ya existe `scripts/producto/gate-paso-n8n.check.mjs`.
- **Specs hermanas:** las demás RF de esta tanda aún no tienen spec escrita (la fase specs corre en paralelo). Grep
  `→ #152` en las specs de las tareas: sin resultados. La spec de RF-29 de la Tanda 2
  (`.fabrica/tareas/132/01-spec-RF-29.md`) es la base: sus C1–C25 siguen valiendo, salvo los literales que cambian aquí.
- Pedido: sin adjuntos. El issue trae «Respuestas»: remite a §4.6, aplicada arriba. Para RF-29 no trae nada propio.

## 3. Alcance
**SÍ**
- Migración nueva (S1) que redefine con `create or replace`, con la misma firma, `security definer`,
  `set search_path = ''` y los mismos permisos:
  - `public.marcar_notificacion(uuid, text, text)`. Igual que en 0017, más un paso: cuando la notificación pasa de
    `pendiente` a `enviada`, es `tipo = 'senal'` y su `payload ->> 'senal_id'` es un uuid de una señal en estado `nueva`,
    esa señal pasa a `notificada` en la misma llamada. No cambia ninguna otra columna de la señal. Con `fallida`, con una
    marca repetida, con otro `tipo`, sin `senal_id` válido o con la señal en otro estado, `senales` no cambia y la
    notificación sigue la regla de 0017.
  - `public.tomar_notificacion(uuid)`. Igual que en 0017, pero `datos.activo` de una fila `senal` trae además
    `unidad` = `activos.paso_unidad`, o `null` si no hay dato.
- El pgTAP de la migración, y en los dos pgTAP existentes solo las aserciones que el cambio deja desactualizadas:
  `datos.activo` de C4 en 0017 y el paso (5) de C10 en `integracion_radar`.
- En `scripts/n8n/plantillas.ts`:
  - Activo corto en 🟢 y 🟠: el texto de `activos.nombre` antes del primer « (», sin espacios en los bordes, en
    mayúsculas.
  - 🟠 con `accion = 'mover_stop_be'`: la primera línea dice «🟠 MOVER STOP · <ACTIVO> · día N». Si la evaluación trae
    `stop_nuevo` (S3), la acción dice el precio.
  - 🟠: «financiación estimada <x>R» en vez de «financiación <x>R». Sin el dato, el tramo se omite (como hoy).
  - 🔴 `notificacion_fallida`: «El aviso de señal», «El aviso de cierre», «El aviso semanal» o «El aviso del informe
    mensual», según `tipo_original` (S4).
  - Correo semanal: «caída» en vez de «drawdown».
  - Su test, con los literales nuevos.
- La copia transpilada de `plantillas.ts` en el tramo `<rd-plantillas>` de `n8n/workflows/pruebas/RD-notificar.json`, y
  `n8n/workflows/prd/RD-notificar.json` regenerado con `node scripts/n8n/derivar-prd.mjs`. Parte de la versión vigente en
  `origin/dev` (`node scripts/fabrica/base-vigente.mjs vigente n8n/workflows/prd/RD-notificar.json`). Solo cambia el
  texto del nodo Code «Armar envío», entre `<rd-plantillas>` y `</rd-plantillas>`. No se quita ningún enlace, variable
  `{{ … }}` ni `$env.*`.
- En los tests que fijan el nombre largo, el literal «ORO (XAU/USD)» pasa a «ORO»:
  `supabase/functions/_integracion/flujo-senal.test.ts` y `apps/dashboard/components/radar/tarjeta-senal.test.tsx`.
  Así la tarjeta de Señales muestra «🟢 SEÑAL · ORO · largo», como en §8.3.

**NO**
- Editar las migraciones `0001`–`0022` (§4.7).
- Llenar `activos.paso_unidad`: la columna, su carga y `pnpm backtest subir` son de RF-20, bloque 1 de esta tanda (§4.6
  «Activos»). La spec de RF-20 aún no existe: si al construir la columna no está, ver S2.
- Calcular o guardar en `evaluaciones_guardian` la financiación estimada o el precio de BE (RF-24, mismo bloque · §4.6
  RF-24 P3). Aquí solo se muestran.
- Un aviso de trailing (RF-24 P4) con texto propio: sin `accion` nueva en la base, la plantilla no la inventa (P2).
- Cambiar `avisar_n8n`, el trigger, `reintentar_notificaciones`, `confirmar_notificacion`, la espera 1/5/15, los 3
  intentos, la firma HMAC o el contrato `{"notificacion_id"}` (ya cumplen).
- Pasar a `notificada` las señales `nueva` que ya existen en `iapro-dev` (sin relleno retroactivo).
- Tocar `scripts/n8n/notificar.mjs`, los demás `RD-*.json`, `supabase/functions/ingest-pushover/**`, la pantalla
  `tarjeta-senal.tsx` (la unidad en la tarjeta, ver P3), `reintentar_notificacion` (RF-35) o el gate (`gate-paso.mjs`,
  RF-31).
- El texto «Vence: próximo cierre» del 🟢 (literal de §8.3; ver P4).
- Dependencias nuevas, `package.json`, `.github/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0025_radar_notificaciones_ajustes.sql` | crear | `create or replace` de `marcar_notificacion` (paso a `notificada`) y `tomar_notificacion` (`unidad`). El número sale de S1 |
| `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` | crear | pgTAP de C1–C5 |
| `supabase/tests/0017_radar_notificaciones.test.sql` | modificar | solo la aserción de `datos.activo` de C4 (líneas 208-212), ahora con `"unidad": null` |
| `supabase/tests/integracion_radar.test.sql` | modificar | solo el paso (5) de C10 (líneas 135-142): la señal queda `notificada` |
| `scripts/n8n/plantillas.ts` | modificar | activo corto, «MOVER STOP», «financiación estimada», 🔴 sin palabra interna, «caída» |
| `scripts/n8n/plantillas.test.ts` | modificar | C7–C12 y los literales de C14, C15 y C16 de la Tanda 2 que cambian |
| `n8n/workflows/pruebas/RD-notificar.json` | modificar | tramo `<rd-plantillas>` del nodo «Armar envío» = transpilación nueva de `plantillas.ts` |
| `n8n/workflows/prd/RD-notificar.json` | modificar | regenerado con `node scripts/n8n/derivar-prd.mjs`, nunca a mano. Parte de la vigente en `origin/dev` |
| `supabase/functions/_integracion/flujo-senal.test.ts` | modificar | líneas 269 y 288: «ORO (XAU/USD)» → «ORO» |
| `apps/dashboard/components/radar/tarjeta-senal.test.tsx` | modificar | líneas 46, 61 y 143: «ORO (XAU/USD)» → «ORO» |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
- CE1: el diff solo trae archivos de §4 y de la carpeta de la tarea.
- CE2: ninguna línea agregada trae un secreto.
- CE3: `brain:check` sin errores.
- CE4: `n8n/workflows/prd/RD-notificar.json` parte de la vigente en `dev` y no borra enlaces ni variables.

**Del cambio.** Datos inventados:
- Activo `xauusd`, con `nombre = 'Oro (XAU/USD)'`, `paso = 0.1` y `paso_unidad = 'oz'`.
- Señal `00000000-0000-4000-8000-000000002501`.
- Notificaciones `…2511` (email) y `…2512` (pushover).
- Los pgTAP corren con `pnpm supabase test db` en la base local, dentro de `begin … rollback` (pg_net no envía nada).
- En la nube de la fábrica no hay Docker, así que C1–C5 quedan NO VERIFICABLE en la sesión: los mide el job `pgtap` del
  CI en el PR (`docs/brain/supabase.md`).
- No hay pantalla nueva ni botón: no aplican la Regla D ni el mensaje canónico.

*Base de datos (pgTAP · `supabase/tests/0025_radar_notificaciones_ajustes.test.sql`)*
- **C1** · Dado la señal `…2501` en estado `nueva` (`entrada = 4088.5`, `stop = 4021`, `objetivo = 4223.5`, `pasos = 6`,
  `vence_en` mañana) y dos notificaciones `tipo = 'senal'` `pendiente` (email `…2511` y pushover `…2512`) con
  `payload = {"senal_id": "…2501"}` · Cuando `service_role` llama `marcar_notificacion('…2511', 'enviada', null)` y después
  `marcar_notificacion('…2512', 'enviada', null)` · Entonces:
  - la primera devuelve `'enviada'`, la notificación `…2511` queda `enviada` y la señal `…2501` queda
    `estado = 'notificada'`, con `entrada`, `stop`, `objetivo`, `pasos`, `vence_en`, `explicacion` y `prompt_id` iguales a
    los de antes;
  - la segunda devuelve `'enviada'` y la señal sigue `notificada`, sin error;
  - una tercera llamada `marcar_notificacion('…2511', 'enviada', null)` devuelve `'enviada'` y no cambia nada.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C1 · el primer aviso enviado pasa la señal a notificada»
- **C2** · Dado otra señal `nueva` con su notificación `senal` `pendiente` e `intentos = 1` · Cuando `service_role` la marca
  `fallida` con `'resend 500'` · Entonces la notificación sigue `pendiente` (regla de 0017) y la señal sigue `nueva`. Con
  `intentos = 3`, la marca `fallida` deja la notificación `fallida`, nace su 🔴 y la señal sigue `nueva`.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C2 · un aviso fallido no notifica la señal»
- **C3** · Dado cinco señales en `ejecutada`, `ignorada`, `rechazada`, `vencida` y `cancelada`, cada una con su
  notificación `senal` `pendiente`, más una notificación `cerrar` `pendiente` y una `senal` con
  `payload = {"senal_id": "no-es-uuid"}` · Cuando `service_role` marca cada una `enviada` · Entonces cada llamada
  devuelve `'enviada'` sin lanzar, cada notificación queda `enviada` y el estado de las cinco señales no cambia.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C3 · solo nueva pasa a notificada»
- **C4** · Dado `xauusd` con `paso_unidad = 'oz'`, `ndx` con `paso_unidad` nulo y una notificación `senal` `pendiente`
  por cada uno · Cuando `service_role` llama `tomar_notificacion` · Entonces `datos -> 'activo'` es
  `{"nombre": "Oro (XAU/USD)", "paso": 0.1, "unidad": "oz"}` para la primera y trae `"unidad": null` para la segunda. Las
  claves de primer nivel siguen siendo `id`, `tipo`, `prioridad`, `canal`, `intentos`, `payload` y `datos`.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C4 · tomar_notificacion trae la unidad del paso»
- **C5** · Dado la base con todas las migraciones · Cuando se consulta el catálogo y se llama como `authenticated` ·
  Entonces:
  - `marcar_notificacion(uuid, text, text)` y `tomar_notificacion(uuid)` tienen `prosecdef = true` y `proconfig` con
    `search_path=""`;
  - `has_function_privilege` da `false` para `anon` y `authenticated` y `true` para `service_role` en las dos;
  - un `authenticated` que llama `marcar_notificacion` recibe `42501`.

  Además `pnpm supabase test db` termina con código 0 en toda la carpeta `supabase/tests/`: incluye la aserción nueva de
  0017 C4 (`datos.activo` con `"unidad": null`) y el paso (5) de `integracion_radar` C10, que ahora exige
  `s.estado = 'notificada'`.
  · **Verifica:** `supabase/tests/0025_radar_notificaciones_ajustes.test.sql` › «C5 · seguridad y permisos sin cambio», y
  `grep -c "s.estado = 'notificada'" supabase/tests/integracion_radar.test.sql` imprime 1 o más.
- **C6** · Dado la migración nueva · Cuando se corren estos comandos · Entonces:
  - `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|railway\.app" supabase/migrations/0025_radar_notificaciones_ajustes.sql`
    imprime `0`;
  - `grep -ciE "^\s*update\s+public\.senales" supabase/migrations/0025_radar_notificaciones_ajustes.sql` imprime `1` (el
    único `UPDATE` a `senales` está dentro de la RPC);
  - `node scripts/producto/supabase-validar.mjs` termina con código 0;
  - `git diff --name-only origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'` imprime una sola línea, la
    migración nueva.
  · **Verifica:** esos cuatro comandos, con esa salida (es texto SQL, no pgTAP).

*Plantillas (Vitest · `scripts/n8n/plantillas.test.ts`).* En el texto los decimales van con coma; en el código, con punto.
- **C7** · Dado `plantillaSenal` con la señal de 132 C13 (`entrada = 4088.5`, `stop = 4021`, `objetivo = 4223.5`,
  `pasos = 6`, `riesgo_real_pct = 0.95`, 8 validaciones `ok`) y `activo = {nombre: 'Oro (XAU/USD)', paso: 0.1, unidad: 'oz'}`
  · Cuando se llama · Entonces `texto` es exactamente:
  ```
  🟢 SEÑAL · ORO · largo
  Entrada 4.088,5 (buy-stop) · Stop 4.021,0 · Objetivo 4.223,5
  Tamaño 6 pasos (0,6 oz) · riesgo 0,95 % · Vence: próximo cierre
  Validaciones: 8 de 8 ✓
  ```
  Con otros nombres, la primera línea cambia así:

  | `nombre` | Primera línea |
  |---|---|
  | `'Bitcoin (spot, solo largos)'` | `🟢 SEÑAL · BITCOIN · largo` |
  | `'EUR/USD'` | `🟢 SEÑAL · EUR/USD · largo` |
  | `'Nasdaq 100'` | `🟢 SEÑAL · NASDAQ 100 · largo` |

  Con `unidad: null`, la línea 3 dice `Tamaño 6 pasos (0,6) · …`. Y `renderizar` con
  `datos.activo = {nombre: 'Oro (XAU/USD)', paso: 0.1, unidad: 'oz'}` (la forma de C4) da el mismo `texto`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C7 · 🟢 con el activo corto y la unidad del paso»
- **C8** · Dado `plantillaCerrar` con activo `nombre = 'Oro (XAU/USD)'`, `lado = 'largo'`,
  `abierta_en = '2026-10-29T23:00:00Z'`, `dias = 15`, `regla = 't15'`, `accion = 'cerrar'`, `r_flotante = 0.4` y
  `financiacion_r = 0.17` · Cuando se llama · Entonces `texto` es exactamente:
  ```
  🟠 CERRAR · ORO · día 15
  Posición largo del 29 oct · Regla: 15 días sin tocar +1R
  Flotante +0,4R · financiación estimada 0,17R · Acción: cerrar a mercado en tu ventana
  ```
  Sin `financiacion_r`, la línea 3 es `Flotante +0,4R · Acción: cerrar a mercado en tu ventana`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C8 · 🟠 con el activo corto y la financiación estimada»
- **C9** · Dado `plantillaCerrar` con `accion = 'mover_stop_be'`, `regla = 'be'`, `dias = 12`, `r_flotante = 1`,
  `financiacion_r = 0.05`, `stop_nuevo = 4100.25` y el mismo activo · Cuando se llama · Entonces `texto` es exactamente:
  ```
  🟠 MOVER STOP · ORO · día 12
  Posición largo del 29 oct · Regla: BE según la variante aprobada
  Flotante +1,0R · financiación estimada 0,05R · Acción: mover el stop a BE (4.100,25) en tu ventana
  ```
  Sin `stop_nuevo`, la acción es `Acción: mover el stop a BE en tu ventana`. Y `renderizar` de una fila `cerrar` con
  `payload.accion = 'mover_stop_be'` y `datos.evaluacion = {r_flotante: 1, financiacion_r: 0.05, stop_nuevo: 4100.25}`
  da el mismo `texto`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C9 · el aviso de BE se titula MOVER STOP»
- **C10** · Dado `plantillaSistema` con `payload = {motivo: 'notificacion_fallida', tipo_original: <t>}` y
  `datos = {posiciones_abiertas: 1}` · Cuando se llama con cada `<t>` · Entonces la línea 1 es `🔴 SISTEMA · aviso no enviado`
  y la línea 2 es la de la tabla:

  | `<t>` | Línea 2 |
  |---|---|
  | `senal` | `El aviso de señal no salió después de 3 intentos · Revisa el dashboard del radar` |
  | `cerrar` | `El aviso de cierre no salió después de 3 intentos · Revisa el dashboard del radar` |
  | `semana` | `El aviso semanal no salió después de 3 intentos · Revisa el dashboard del radar` |
  | `informe` | `El aviso del informe mensual no salió después de 3 intentos · Revisa el dashboard del radar` |

  En ninguno de los cuatro, `texto` calza con `/aviso (senal|cerrar|semana|informe)\b/`. El caso de `RD-watchdog`
  (`{problema: 'notificacion_fallida', sujeto: 'sujeto-de-prueba'}`, sin `tipo_original`) sigue conteniendo
  `sujeto-de-prueba`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C10 · el 🔴 nombra el aviso sin la palabra interna»
- **C11** · Dado `plantillaSemana` con el `payload` de 132 C16 (`escalon_riesgo_pct = 1`, `drawdown_pct = 3.2`, …) ·
  Cuando se llama · Entonces la línea 2 es `Escalón de riesgo 1,00 % · caída 3,2 %` y las demás líneas siguen iguales.
  Sin `drawdown_pct`, la línea 2 termina en `· caída sin dato`. En los dos casos, `texto` no contiene `drawdown`.
  · **Verifica:** `scripts/n8n/plantillas.test.ts` › «C11 · la semana dice caída»
- **C12** · Dado `plantillas.ts` cambiado · Cuando se corren estos comandos · Entonces terminan con código 0:
  - `pnpm exec vitest run scripts/n8n`, que incluye los casos de la Tanda 2 «RF-29 · C13» a «RF-29 · C17» con sus literales
    nuevos y «RF-31 · C18 · el tramo rd-plantillas del JSON es la transpilación de plantillas.ts»;
  - `node scripts/n8n/derivar-prd.mjs --check`;
  - `pnpm exec deno check scripts/n8n/plantillas.ts`.

  Además `grep -c "MOVER STOP" n8n/workflows/pruebas/RD-notificar.json n8n/workflows/prd/RD-notificar.json` imprime 1 o
  más en cada archivo, y `grep -nE "Date\.now|Math\.random|fetch\(" scripts/n8n/plantillas.ts` no imprime nada.
  · **Verifica:** esos comandos, con esa salida.

*Quienes usan las plantillas*
- **C13** · Dado los tests que fijaban «ORO (XAU/USD)» · Cuando se corren
  `pnpm exec vitest run supabase/functions/_integracion/flujo-senal.test.ts` y
  `pnpm --filter dashboard exec vitest run components/radar/tarjeta-senal.test.tsx app/radar/integracion.test.tsx` ·
  Entonces terminan con código 0, «C4 · la señal de detectar arma el 🟢 de §8.3» espera `🟢 SEÑAL · ORO · largo` y
  «C5 · el 🟠 del guardián arma el texto de §8.3» espera `🟠 CERRAR · ORO · día 15`. Y
  `grep -c "ORO (XAU/USD)" supabase/functions/_integracion/flujo-senal.test.ts apps/dashboard/components/radar/tarjeta-senal.test.tsx`
  imprime `0` en los dos.
  · **Verifica:** esos comandos, con esa salida.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo suben dos archivos:
  - `supabase/migrations/0025_radar_notificaciones_ajustes.sql` (`riesgo.reglas_proyecto` y skill `plataforma-datos`). Además,
    una RPC que cambia una transición de `senales` es al menos `medio`.
  - `n8n/workflows/prd/RD-notificar.json` (`n8n/workflows/prd/**`, alto).

  `n8n/workflows/pruebas/**` es medio (cambia un nodo Code). `supabase/functions/_integracion/*.test.ts`, `scripts/n8n/**`
  y el test del dashboard son bajos. La tanda ya sale alta y nunca entra con auto-merge.
- **Escritura irreversible:**
  - Al mergear a `dev`, `supabase-deploy.yml` aplica la migración en `iapro-dev`. Desde ahí, cada primer aviso enviado
    pasa su señal de `nueva` a `notificada`. `decidir_senal` y `vencer_senales` ya aceptan `notificada` (0013), así que
    «Ejecuté», «Ignoré» y el vencimiento siguen igual. Las señales `nueva` anteriores no se tocan.
  - El JSON de `prd/` llega a n8n-prd solo por Actions al llegar a `main`, y solo con `N8N_PRD_APLICAR_HABILITADO=true`.
    La copia del repo puede estar atrasada respecto del workflow real de producción: antes de aplicarla hay que
    compararla con el valor vigente en producción (aviso de CE4, va a «Pendientes» del PR).
  - Ningún test llama a n8n, Resend, Pushover ni a un proyecto remoto (RT-08).
- **Seguridad:** sin cambios de permisos (C5). El nuevo `UPDATE` a `senales` vive dentro de una RPC `security definer`
  que solo ejecuta `service_role` (RF-20 P1).
- **S1** · Número `0025`: los bloques 1 y 2 van antes y sus migraciones usan desde la `0023` (§4.7), pero sus specs aún
  no existen. Al construir, el constructor usa el siguiente número libre (correlativo: `supabase-validar.mjs`). Si no es
  `0025`, renombra la migración y su pgTAP con el mismo sufijo `_radar_notificaciones_ajustes`, corrige las rutas en C4–C6
  y lo anota. Fuente: `scripts/producto/supabase-validar.mjs:42`; precedente: `.fabrica/tareas/132/01-spec-RF-29.md` S1.
- **S2** · `activos.paso_unidad` es texto y lo crea RF-20 en el bloque 1 (§4.6 «Activos»; RF-29 P3). El bloque 3 se
  construye después y la columna ya existe. Si no existe, C4 falla y se avisa como choque entre specs para INT-1. Fuente:
  Spec §4.6, §4.7 (orden de bloques).
- **S3** · Datos del guardián que lee el 🟠 en `evaluaciones_guardian.datos`:
  - `financiacion_r`: la financiación estimada en R. Es la clave que ya lee la plantilla. §8.3 la muestra en R
    («financiación 0,17R»).
  - `stop_nuevo`: el precio exacto de BE, o el stop que propone el guardián.

  Los dos los escribe RF-24 en este mismo bloque (§4.6 RF-24 P3 y P4). Si la spec de RF-24 elige otras claves, se ajusta
  la plantilla en el mismo bloque o en INT-1 (§4.7: «arregla los choques entre specs»). Ver P1.
- **S4** · Textos del 🔴 que §4.6 no trae literales: «El aviso semanal» y «El aviso del informe mensual» (`tipo_original`
  `semana` e `informe`). Siguen la forma «El aviso de …» de RF-29 P1, con los nombres de §4.2 Flujo A («RADAR · Semana»)
  y de RF-28 («Informe mensual»). Con otro `tipo_original` o sin él, queda «El aviso» o el `sujeto` (como hoy). Fuente:
  Spec §4.6 RF-29 P1.
- **S5** · El activo corto es el texto de `activos.nombre` antes del primer « (». Con los nombres de `supabase/seed.sql:13-20`
  da «ORO», «BITCOIN», «EUR/USD» y «NASDAQ 100». No se agrega una columna nueva, porque §4.6 no la pide. Fuente: Spec §4.6
  RF-29 P1 («ORO», sin paréntesis) y §8.3.
- **S6** · El precio de `stop_nuevo` se escribe con la regla de precios de 132 S9: `.` de miles, `,` de decimales y
  d = mín(5, máx(1, decimales del número)). Fuente: `.fabrica/tareas/132/01-spec-RF-29.md` S9; Spec §8.3.

## 7. Preguntas abiertas
- P1 · ¿La spec de RF-24 de esta tanda guarda la financiación estimada en `evaluaciones_guardian.datos.financiacion_r`
  (en R) y el precio de BE en `datos.stop_nuevo`? · **Bloquea:** no · **Se resuelve con:** la spec de RF-24 de #152
  (bloque 3) o INT-1 (§4.7).
- P2 · Con la variante trailing (RF-24 P4), ¿el 🟠 también se titula «MOVER STOP»? Hoy la base solo acepta `accion` en
  `cerrar`, `mover_stop_be` o `ninguna` (`0016_radar_guardian.sql:106`) · **Bloquea:** no · **Se resuelve con:** la spec
  de RF-24 de #152 y una respuesta de Sergio.
- P3 · La tarjeta de Señales (`tarjeta-senal.tsx:45`) llama a `plantillaSenal` sin `unidad` y muestra «(0,6)». §8.3 pide
  «pasos (y unidades)» en la tarjeta · **Bloquea:** no · **Se resuelve con:** la spec de RF-32 de #152 (bloque 6) o INT-1.
- P4 · En BTC 4h la señal vence al fin de la próxima ventana (RF-23 P4), pero el 🟢 dice siempre «Vence: próximo
  cierre» (literal de §8.3). ¿Se queda así? · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio y Spec §8.3.
- P5 · ¿Confirmas «El aviso semanal» y «El aviso del informe mensual» (S4)? · **Bloquea:** no · **Se resuelve con:**
  respuesta de Sergio.

## 8. Fuera de la Spec
- Pasar a `notificada` las señales `nueva` que ya existen en `iapro-dev` (la Spec pide el paso al enviar el aviso, no un
  relleno).
- No aplican en esta RF la Regla D ni el mensaje canónico de la UI: no hay botón ni pantalla nueva.
