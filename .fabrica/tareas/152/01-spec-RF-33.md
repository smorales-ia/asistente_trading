# Spec · tarea 152 · RF-33 · Posiciones: «Mover stop», «No se llenó», textos de P4 y financiación estimada

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar, `/radar/posiciones`) · **Tipo:** feat · **Scope:** radar · **Issue:** #152 · **Bloque:** 6/7 (redactor y pantallas; con RF-27, RF-32, RF-34 y RF-36)

## 1. Objetivo
RF-33 ya está en `dev` (Tanda 2). Aquí entra solo lo que las respuestas de Spec §4.6 cambian en la pantalla Posiciones.
Sergio va a ver:
- un botón «Mover stop» por posición, que llama a la RPC `mover_stop()` de RF-26 y avisa si el stop no se movió porque
  iba en contra;
- el motivo «No se llenó» en «Cerré», sin pedir precio ni swap;
- la regla BE del guardián con el texto «Mover el stop a breakeven (BE)»;
- la financiación estimada que guarda el guardián.

La pantalla solo muestra y captura: la base decide si el stop se mueve (Spec §1.5 reglas 8 y 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-33** (fila de la definición): abiertas con riesgo abierto, apalancamiento efectivo, margen, días y
  última evaluación del guardián; «Cerré» y «Mover stop» por RPC. Listo cuando: el riesgo abierto suma con el stop
  actual (BE aporta 0). El mapa marca ⚠ por dos definiciones (§4.3 línea 385 y §4.7 línea 681). Leídas las dos, no
  chocan: §4.7 solo dice qué revisar contra §4.6, y §4.6 manda (encabezado de §4.6 y ADR-017).
- **Spec §4.7**, fila RF-33: «botón «Mover stop»; «Cerré» con «No se llenó»; textos de RF-33 P4; financiación
  estimada». Reglas de la tanda: se construye solo la diferencia con `dev`; lo que ya cumple no se toca y sus pruebas
  siguen pasando; las migraciones 0001–0022 no se editan.
- **Spec §4.6** (manda):
  - RF-33 · P1: «Mover stop» se construye; la RPC `mover_stop()` va en RF-26 y el botón en RF-33. Solo a favor: en
    compra el stop solo sube y en venta solo baja. En contra se rechaza y queda la marca de desviación con su motivo.
  - RF-33 · P2: la pantalla muestra la financiación estimada que guarda el guardián (RF-24 P3), con la palabra
    «estimada». Si no hay dato, «—». El swap real se ingresa al cerrar.
  - RF-33 · P4: los textos de la spec de la Tanda 2 quedan, con un cambio: «BE según la variante aprobada» pasa a «Mover
    el stop a breakeven (BE)». Se suma el motivo de cierre «No se llenó».
  - RF-26 · «no estaba preguntado»: si la orden no se llenó antes de vencer, se cierra con el motivo `no_llenada` («No se
    llenó»). La señal queda `cancelada` y la posición, sin resultado. «RF-33 lo ofrece en «Cerré»».
  - RF-26 · P4: el swap va positivo si se pagó; la pantalla lo explica al lado del campo.
  - «Lector» (vale para RF-33 P3): ninguna pantalla distingue rol. Los botones se muestran y la base rechaza al lector con
    el mensaje canónico.
  - INT-1 · P6: RF-32 y RF-33 crearon `grafico-tradingview.tsx` con firmas distintas. Lo arregla RF-32 (ver NO).
- **Spec §8.3**, fila Posiciones: columnas con «financiación acumulada en R» y «última regla del guardián»; datos
  `posiciones`, `riesgo_abierto` y `evaluaciones_guardian`; acciones «Cerré» (precio, motivo, swap, captura; con el
  motivo «No se llenó» para la orden que nunca se activó) y «Mover stop» (solo a favor).
- **Spec §6.3** (`posiciones.motivo_cierre` con `no_llenada`; `desviacion` y `motivo_desviacion`) y **§6.4**
  (`mover_stop(posicion_id, nuevo_stop)` → `posiciones`; `cerrar_posicion(…)` con el sexto dato opcional).
- **Spec §8.1** y skill `reglas-proyecto`: Regla D, mensaje canónico, cero lógica de negocio en la UI. Skill
  `stack-app`: Server Component por defecto, `"use client"` solo con estado, sin Radix ni `asChild`, Vitest co-ubicado.
  Skill `plataforma-datos`: lectura con la clave `publishable` bajo RLS y escrituras solo por RPC.
- **ADR-017**: las respuestas de §4.6 entran en la Tanda 3. Ninguna RO de `docs/brain/reglas/` aplica.
- **Premisa medida (FA-48)**, código de `dev`:
  - **Ya cumple, no se toca:**
    - el riesgo abierto con el stop actual, la barra, el apalancamiento y el margen (vistas de
      `supabase/migrations/0020_radar_riesgo_abierto.sql`, pgTAP `0020_radar_riesgo_abierto.test.sql`);
    - «Cerré» con Regla D, toast y mensaje canónico (`components/radar/formulario-cierre.tsx`,
      `app/radar/posiciones/acciones.ts`, tests C14–C18 de la Tanda 2);
    - la ayuda del swap «Positivo si pagaste el swap; negativo si te lo abonaron.» (`formulario-cierre.tsx:87`, RF-26 P4);
    - los demás textos de la Tanda 2 que P4 confirma: reglas del guardián salvo `be`, motivos de cierre, «No tienes
      posiciones abiertas.», «Registrar cierre» y «Registramos el cierre de la posición.»;
    - ninguna pantalla distingue rol: `page.tsx` no lee `usuarios.rol` («Lector»).
  - **Diferencias con §4.6:**
    - «Mover stop» no existe: ni botón, ni Server Action, ni `rpc('mover_stop'` en `apps/dashboard` (Grep).
    - `MOTIVOS_CIERRE` (`formulario-cierre.tsx:20-30`) tiene 9 motivos, sin `no_llenada`. Los campos `precio` y
      `swap_usd` son `required` (`formulario-cierre.tsx:62,86`), y `cerrarPosicion` devuelve el canónico sin precio o sin
      swap (`acciones.ts:37`), así que hoy «No se llenó» no se podría enviar sin inventar un precio.
    - `TEXTO_REGLA.be` dice «BE según la variante aprobada» (`lib/radar/posiciones.ts:60`).
    - La columna «Financiación (R)» siempre muestra «—» (`tabla-posiciones.tsx:20,98`). La vista `riesgo_abierto` no
      trae la financiación (`0020…:44-47` solo saca `r_flotante` de `datos`). `evaluaciones_guardian` se puede leer con
      `es_lector()` (`0012_radar_esquema.sql:226`, UNIQUE `(posicion_id, dia)` en la línea 161).
- **Specs hermanas** (esta tanda):
  - `01-spec-RF-26.md` deja a RF-33 «Botón «Mover stop», opción «No se llenó» en «Cerré», texto del swap junto al campo,
    Regla D y mensaje canónico» (su NO, línea 99). Su contrato: `mover_stop(posicion_id uuid, nuevo_stop numeric)`
    devuelve la fila de la posición; en contra no lanza error y devuelve `stop_actual` distinto de `nuevo_stop` (sus S3,
    C6 y C7); dato inválido `22023`, posición cerrada `P0001`, lector `42501` (C8 y C9).
    `cerrar_posicion(<id>, null, 'no_llenada', null, null, null)` cierra sin resultado (C10) e ignora precio, swap y
    dólar si vienen (C11).
  - `01-spec-RF-24.md` deja a RF-33 «La financiación estimada y el texto «Mover el stop a breakeven (BE)» en
    `/radar/posiciones`» (su NO, líneas 113-114). Guarda `financiacion_r` en `evaluaciones_guardian.datos` en toda
    evaluación, `null` sin costos (sus C7 y C9). Con trailing deja `regla = 'be'` y `accion = 'mover_stop_trail'` (su S3).
  - `01-spec-RF-32.md` (mismo bloque) cambia `tabla-posiciones.tsx` y `lib/radar/posiciones.ts` para pasar `broker` al
    gráfico, y deja a RF-33 «Mover stop», «No se llenó» y la financiación estimada (su NO, líneas 129-130).
  - Grep `→ #152` en las demás specs: solo las líneas de RF-24 y RF-26 de arriba nombran a RF-33. Todo eso está en §3 SÍ.
- Pedido: sin adjuntos. El issue trae «Respuestas», que remiten a §4.6 (aplicada arriba). Para RF-33 no trae nada propio.

## 3. Alcance
**SÍ**
- **«Mover stop» por fila (RF-33 P1):**
  - en la fila de acciones de cada posición, un `<details>` con `<summary>` «Mover stop», antes del de «Cerré»;
  - adentro, un formulario con el id de la posición (oculto), el campo «Nuevo stop» y la ayuda «Solo a favor: en una
    compra el stop solo sube y en una venta solo baja.» (S2);
  - lo envía una Server Action `moverStop` que llama `rpc('mover_stop', { posicion_id, nuevo_stop })`;
  - si la fila devuelta trae `stop_actual` igual a `nuevo_stop`: revalida `/radar/posiciones` y avisa por toast «Movimos
    el stop.» (S2);
  - si trae otro `stop_actual` (en contra, RF-26 S3): revalida, y avisa por toast y por un `Alert` destructivo con «El
    stop solo se mueve a favor. No lo movimos y quedó registrada la desviación.» (S2, S3);
  - ante un error de la RPC, una excepción o un dato que no es número, el mensaje canónico, sin llamar a la RPC si el
    dato es malo;
  - Regla D: en vuelo, botón y campo deshabilitados, `Loader2` y «Guardando…».
- **«No se llenó» en «Cerré» (RF-33 P4, RF-26 «no estaba preguntado»):**
  - `MOTIVOS_CIERRE` suma `{ valor: 'no_llenada', rotulo: 'No se llenó' }` al final;
  - con ese motivo elegido, los campos «Precio de cierre» y «Swap (USD)» quedan deshabilitados y sin `required` (S4);
  - `cerrarPosicion` con `motivo = 'no_llenada'` acepta precio y swap vacíos o ausentes y los manda como `null`. Un texto
    que no es número sigue rechazado sin llamar a la RPC;
  - con los otros nueve motivos, «Cerré» se comporta como hoy.
- **Texto de la regla BE (RF-33 P4):** `TEXTO_REGLA.be` = «Mover el stop a breakeven (BE)».
- **Financiación estimada (RF-33 P2):**
  - `leerPosiciones()` lee también `evaluaciones_guardian` de las posiciones abiertas y pone en cada fila
    `financiacion_r`, que es `datos.financiacion_r` de la evaluación con `dia = ultimo_dia`, la misma que la vista usa
    para «Última regla del guardián» (S1);
  - si no hay evaluación o el dato no es un número finito, `financiacion_r` es `null`;
  - sin posiciones, no consulta `evaluaciones_guardian`;
  - un error en esa lectura da `{ ok: false }`, como las otras dos;
  - la columna se titula «Financiación estimada (R)» y muestra «<n>R» (p. ej. «0,17R») o «—» (S5).
- Los tests de la Tanda 2 que fijan lo que cambia se ajustan solo en esos literales (ver §4):
  - el encabezado «Financiación (R)»;
  - la lista de los `<summary>` (C21);
  - la lista de motivos (C17);
  - el doble del cliente de `leerPosiciones` (C7).

**NO**
- Reescribir lo que ya cumple (§2, «Ya cumple»): las vistas, la barra, «Cerré» con los otros motivos, la ayuda del swap y
  los toasts (§4.7).
- Crear o cambiar migraciones, vistas o RPC. Tampoco agregar `financiacion_r` a `riesgo_abierto`: §8.3 ya nombra
  `evaluaciones_guardian` como dato de la pantalla.
- La RPC `mover_stop()`, la rama `no_llenada` de `cerrar_posicion()` y el `check` de `motivo_cierre` (→ #152 · RF-26,
  bloque 1 · Spec §4.6 RF-33 P1 y RF-26 «no estaba preguntado»).
- Calcular o guardar la financiación estimada en `evaluaciones_guardian` (→ #152 · RF-24, bloque 3 · Spec §4.6 RF-24 P3).
- El gráfico según `activos.broker` en Posiciones y la firma nueva de `GraficoTradingView` (→ #152 · RF-32, bloque 6 ·
  Spec §4.6 INT-1 P1 y P6).
- Mostrar `desviacion` o `motivo_desviacion` en la tabla, mostrar el stop propuesto del guardián o precargar el campo
  «Nuevo stop» con él: §4.6 no lo pide.
- Un texto propio para la propuesta de trailing (`accion = 'mover_stop_trail'`): §4.6 no lo trae (P2).
- Distinguir el rol `lector` en pantalla (§4.6 «Lector»).
- Cambiar el formato de precios de la tabla (`precioLibre`): la respuesta de «un solo formato» es de RF-32 P3, para
  Señales y el correo.
- Dejar `no_llenada` fuera de métricas o del CSV (RF-28 y RF-34 de #152), `page.tsx`, `components/ui/`, dependencias
  nuevas, `package.json`, `.github/**` y `docs/_md/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/lib/radar/posiciones.ts` | modificar | `TEXTO_REGLA.be`; lectura de `evaluaciones_guardian` y `financiacion_r` por fila |
| `apps/dashboard/lib/radar/posiciones.test.ts` | modificar | C1, C2; el doble de la Tanda 2 (C7) responde `evaluaciones_guardian` |
| `apps/dashboard/components/radar/tabla-posiciones.tsx` | modificar | encabezado y celda de la financiación estimada; `<details>` «Mover stop» por fila |
| `apps/dashboard/app/radar/posiciones/page.test.tsx` | modificar | C3, C4, C5; literales de C9 y C21 de la Tanda 2 |
| `apps/dashboard/components/radar/formulario-mover-stop.tsx` | crear | `"use client"`: `VistaFormularioMoverStop` (sin estado) y `FormularioMoverStop` (`useActionState`, toast) |
| `apps/dashboard/components/radar/formulario-mover-stop.test.tsx` | crear | C6, C7 |
| `apps/dashboard/app/radar/posiciones/acciones.ts` | modificar | Server Action `moverStop`; `cerrarPosicion` acepta `no_llenada` sin precio ni swap |
| `apps/dashboard/app/radar/posiciones/acciones.test.ts` | modificar | C8, C9, C10, C13 |
| `apps/dashboard/components/radar/formulario-cierre.tsx` | modificar | motivo `no_llenada`; precio y swap deshabilitados con ese motivo |
| `apps/dashboard/components/radar/formulario-cierre.test.tsx` | modificar | C11, C12; lista de motivos de C17 de la Tanda 2 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 152`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de `.fabrica/tareas/152/` · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Datos inventados:
- Las filas A (`posicion_id = '11111111-1111-4111-8111-111111111111'`, largo, `ultima_regla = 't15'`,
  `ultimo_dia = '2026-03-17'`), B (`'22222222-2222-4222-8222-222222222222'`, corto, sin evaluación) y C
  (`'33333333-3333-4333-8333-333333333333'`, largo, `reducida`) son las de `app/radar/posiciones/page.test.tsx` de la
  Tanda 2, con `financiacion_r` agregado donde se dice.
- Sin red (`fetch` falla). El cliente de Supabase, `next/cache`, `next/headers` y `next/navigation` van simulados (RT-08).
- `<texto>` es el HTML sin etiquetas y con los espacios juntados (la función `dec` de los tests actuales).
- Los casos nuevos se nombran «Tanda 3 · RF-33 · Cn · …», para no confundirlos con los C1–C21 de la Tanda 2.

*Lectura* (`apps/dashboard/lib/radar/posiciones.test.ts`)
- **C1** · Dado el doble del cliente con estas respuestas:
  - `riesgo_abierto`: `[{ posicion_id: 'a', ultimo_dia: '2026-03-17' }, { posicion_id: 'b', ultimo_dia: null }, { posicion_id: 'c', ultimo_dia: '2026-03-17' }]`;
  - `riesgo_abierto_total`: la fila de la Tanda 2;
  - `evaluaciones_guardian`: `[{ posicion_id: 'a', dia: '2026-03-16', datos: { financiacion_r: 0.1 } }, { posicion_id: 'a', dia: '2026-03-17', datos: { financiacion_r: 0.17 } }, { posicion_id: 'c', dia: '2026-03-17', datos: { financiacion_r: '0.2' } }]`.

  · Cuando corre `leerPosiciones()` · Entonces:
  - devuelve `ok: true`, y las filas traen `financiacion_r` `0.17` (a), `null` (b) y `null` (c, porque el dato no es un
    número), además de lo que traían;
  - hubo un `from('evaluaciones_guardian')` con un `select` cuyo texto contiene `posicion_id`, `dia` y `datos`, filtrado
    con `.in('posicion_id', ['a', 'b', 'c'])`;
  - el cliente no recibió `rpc`, `insert`, `update`, `upsert` ni `delete`.
  · **Verifica:** `lib/radar/posiciones.test.ts` › «Tanda 3 · RF-33 · C1 · cada fila trae la financiación estimada de su última evaluación»
- **C2** · Dado el doble de C1 · Cuando `riesgo_abierto` responde `[]`, y aparte cuando la lectura de
  `evaluaciones_guardian` devuelve `{ data: null, error: { message: 'relation "x" does not exist' } }` · Entonces:
  - con `[]`, devuelve `ok: true` con `posiciones: []` y no hubo ningún `from('evaluaciones_guardian')`;
  - con el error, devuelve exactamente `{ ok: false }`.

  El caso de la Tanda 2 «C7 · lee las dos vistas y no escribe» sigue pasando, con su doble respondiendo también
  `evaluaciones_guardian` y con cada fila esperada con `financiacion_r: null`. «C8 · un error de lectura da ok false sin
  detalle» pasa sin cambios.
  · **Verifica:** `lib/radar/posiciones.test.ts` › «Tanda 3 · RF-33 · C2 · sin posiciones no lee evaluaciones; un error da ok false»

*Tabla* (`apps/dashboard/app/radar/posiciones/page.test.tsx`, página pintada con `leerPosiciones` simulado)
- **C3** · Dado `leerPosiciones()` con A (`financiacion_r: 0.17`), B (`financiacion_r: null`) y C (`financiacion_r: -0.05`)
  y el total de la Tanda 2 · Cuando se pinta la página · Entonces:
  - los encabezados son, en orden, «Activo», «Lado», «Entrada», «Stop actual», «Objetivo», «Pasos», «Días», «R
    flotante», «Financiación estimada (R)» y «Última regla del guardián»;
  - ningún `<th>` dice «Financiación (R)»;
  - la celda «Financiación estimada (R)» dice `0,17R` en A, `—` en B y `-0,05R` en C.

  El caso «C9 · barra de riesgo, apalancamiento, margen y encabezados» de la Tanda 2 pasa con su constante
  `ENCABEZADOS` cambiada solo en ese texto.
  · **Verifica:** `page.test.tsx` › «Tanda 3 · RF-33 · C3 · financiación estimada en R, o — sin dato»
- **C4** · Dado A con `ultima_regla = 'be'`, `ultima_accion = 'mover_stop_be'` y `ultimo_dia = '2026-03-17'` · Cuando se
  pinta la página · Entonces:
  - la celda «Última regla del guardián» de A dice `Mover el stop a breakeven (BE) · 17-03-2026`;
  - `TEXTO_REGLA.be` es `'Mover el stop a breakeven (BE)'`;
  - `grep -rn "BE según la variante aprobada" apps/dashboard/lib apps/dashboard/components apps/dashboard/app` no
    imprime nada.

  El texto de `t15` sigue siendo `15 días sin tocar +1R` (caso C10 de la Tanda 2, sin cambios).
  · **Verifica:** `page.test.tsx` › «Tanda 3 · RF-33 · C4 · la regla BE dice Mover el stop a breakeven (BE)» y ese `grep`
- **C5** · Dado A, B y C · Cuando se pinta la página · Entonces:
  - los `<summary>` son, en orden, `Mover stop`, `Cerré`, `Mover stop`, `Cerré`, `Mover stop`, `Cerré`;
  - cada `<details>` de «Mover stop» trae un `input type="hidden" name="posicion_id"` con el id de su fila, y un
    `input name="nuevo_stop"`;
  - sin posiciones (C11 de la Tanda 2) no hay ningún `<summary`.

  El caso «C21 · un Cerré y un gráfico por fila; sin escrituras ni Radix» de la Tanda 2 pasa con estos dos cambios:
  - espera esa lista de seis `<summary>`;
  - su lista de archivos suma `components/radar/formulario-mover-stop.tsx`, con las mismas reglas: sin `@radix-ui`,
    `asChild`, color hex, `.from('posiciones')`, `.update(` y similares, ni `es_dueno`. `.rpc(` sigue solo en
    `acciones.ts`.
  · **Verifica:** `page.test.tsx` › «Tanda 3 · RF-33 · C5 · Mover stop y Cerré en cada fila»

*Formulario «Mover stop»* (`apps/dashboard/components/radar/formulario-mover-stop.test.tsx`)
- **C6** · Dado `VistaFormularioMoverStop({ posicionId: A, pendiente, estado })` pintado con `renderToStaticMarkup` ·
  Cuando `pendiente = true` · Entonces:
  - el botón de envío tiene `disabled`, un `<svg` con `data-icon="inline-start"` y `animate-spin`, y el texto
    `Guardando…`;
  - el `input name="nuevo_stop"` tiene `disabled`.

  Cuando `pendiente = false` y `estado = { estado: 'inicial' }` · Entonces:
  - el botón dice `Mover stop` y no tiene `disabled`;
  - hay un `input type="hidden" name="posicion_id"` con `value` = el id de A;
  - el `input name="nuevo_stop"` tiene `type="number"`, `step="any"` y `required`, con el rótulo `Nuevo stop`;
  - `<texto>` contiene `Solo a favor: en una compra el stop solo sube y en una venta solo baja.`;
  - no hay `role="alert"`.

  Con `estado = { estado: 'error', mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos segundos.' }`
  hay un `role="alert"` con ese texto. Con `estado = { estado: 'rechazado', mensaje: 'El stop solo se mueve a favor. No
  lo movimos y quedó registrada la desviación.' }` hay un `role="alert"` con ese texto.
  · **Verifica:** `formulario-mover-stop.test.tsx` › «Tanda 3 · RF-33 · C6 · Regla D, campo y avisos de Mover stop»
- **C7** · Dado el archivo `formulario-mover-stop.tsx` · Cuando se lee su texto · Entonces:
  - empieza con `'use client'`;
  - contiene `useActionState`, `toast.success(`, `Movimos el stop.` y `toast.error(`;
  - importa `moverStop` de `app/radar/posiciones/acciones`;
  - no contiene `.rpc(`, `stop_actual >` ni `stop_actual <`, porque la pantalla no decide si el stop va a favor.
  · **Verifica:** `formulario-mover-stop.test.tsx` › «Tanda 3 · RF-33 · C7 · useActionState, toast y sin regla de negocio»

*Server Actions* (`apps/dashboard/app/radar/posiciones/acciones.test.ts`, con el doble de la Tanda 2)
- **C8** · Dado `rpc` → `{ data: { id: A, stop_actual: 1985, desviacion: false }, error: null }` y un `FormData` con
  `posicion_id = A` y `nuevo_stop = '1985'` · Cuando se llama `moverStop({ estado: 'inicial' }, formData)` · Entonces:
  - `rpc` se llamó una vez, con `'mover_stop'` y `{ posicion_id: A, nuevo_stop: 1985 }`;
  - `revalidatePath` se llamó con `'/radar/posiciones'`;
  - devuelve `{ estado: 'ok' }`.

  Con `nuevo_stop = '1,5'` y `rpc` → `{ data: { stop_actual: 1.5 }, error: null }`, el argumento es `nuevo_stop: 1.5` y
  devuelve `{ estado: 'ok' }`.
  · **Verifica:** `acciones.test.ts` › «Tanda 3 · RF-33 · C8 · Mover stop a favor llama a mover_stop»
- **C9** · Dado `rpc` → `{ data: { id: A, stop_actual: 1970, desviacion: true, motivo_desviacion: 'stop_en_contra' },
  error: null }` y `nuevo_stop = '1960'` · Cuando se llama `moverStop` · Entonces:
  - devuelve `{ estado: 'rechazado', mensaje: 'El stop solo se mueve a favor. No lo movimos y quedó registrada la
    desviación.' }`;
  - `revalidatePath` se llamó con `'/radar/posiciones'`;
  - la respuesta no contiene `stop_en_contra`.
  · **Verifica:** `acciones.test.ts` › «Tanda 3 · RF-33 · C9 · en contra avisa que no se movió»
- **C10** · Dado el `FormData` de C8 · Cuando pasa cada uno de estos casos:
  - `rpc` devuelve `{ data: null, error: { message: 'permission denied: no_es_dueno' } }` (lector);
  - `rpc` devuelve `{ data: null, error: { code: '22023', message: 'nuevo_stop inválido' } }`;
  - `rpc` devuelve `{ data: null, error: null }`;
  - `rpc` lanza;
  - `crearClienteServidor` lanza;

  · Entonces devuelve `{ estado: 'error', mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos
  segundos.' }`, sin `permission`, `no_es_dueno` ni `22023`, y `revalidatePath` no se llamó. Con `nuevo_stop` `''` o
  `'abc'`, o `posicion_id = 'no-es-uuid'`, devuelve lo mismo y `rpc` no se llamó.
  · **Verifica:** `acciones.test.ts` › «Tanda 3 · RF-33 · C10 · Mover stop con error da el mensaje canónico»

*«Cerré» con «No se llenó»*
- **C11** · Dado `VistaFormularioCierre` con `pendiente = false` · Cuando se pinta · Entonces el `<select name="motivo">`
  trae, en este orden, los diez valores `stop`, `tp`, `be`, `trail`, `t15`, `t25`, `ema50`, `gap`, `manual` y
  `no_llenada`, con los rótulos de la Tanda 2 y `No se llenó` para el último. El caso «C17 · Regla D y campos de Cerré» de
  la Tanda 2 pasa con su lista de motivos cambiada solo en esa opción nueva.
  · **Verifica:** `components/radar/formulario-cierre.test.tsx` › «Tanda 3 · RF-33 · C11 · Cerré ofrece No se llenó»
- **C12** · Dado `VistaFormularioCierre({ posicionId: A, pendiente: false, estado: { estado: 'inicial' }, motivo: 'no_llenada' })`
  · Cuando se pinta · Entonces:
  - los `input` `precio` y `swap_usd` tienen `disabled` y no tienen `required`;
  - `captura_url`, `dolar_observado` y el botón «Registrar cierre» no tienen `disabled`.

  Con `motivo: 'gap'`, y también sin la prop `motivo`, `precio` y `swap_usd` tienen `required` y no tienen `disabled`.
  Además, `formulario-cierre.tsx` contiene `useState` y pasa `motivo={` a `VistaFormularioCierre`: el motivo elegido en el
  `<select>` llega a la vista.
  · **Verifica:** `components/radar/formulario-cierre.test.tsx` › «Tanda 3 · RF-33 · C12 · con No se llenó no pide precio ni swap»
- **C13** · Dado `rpc` → `{ data: null, error: null }` · Cuando se llama `cerrarPosicion` con estos `FormData`:
  - `posicion_id = A`, `motivo = 'no_llenada'`, `precio = ''`, `swap_usd = ''`, `captura_url = ''` y
    `dolar_observado = ''`;
  - `posicion_id = A` y `motivo = 'no_llenada'`, sin `precio` ni `swap_usd` (campos deshabilitados que no viajan);

  · Entonces las dos llaman `rpc('cerrar_posicion', { posicion_id: A, precio: null, motivo: 'no_llenada', swap_usd: null,
  captura_url: null, dolar_observado: null })`, revalidan `/radar/posiciones` y devuelven `{ estado: 'ok' }`. Además:
  - con `motivo = 'no_llenada'` y `precio = 'abc'`, devuelve el mensaje canónico y `rpc` no se llamó;
  - con `motivo = 'gap'` y `precio = ''`, también, como hoy;
  - los casos «C14», «C15» y «C16» de la Tanda 2 pasan sin cambios.
  · **Verifica:** `acciones.test.ts` › «Tanda 3 · RF-33 · C13 · No se llenó cierra sin precio ni swap»

*Lo que ya cumplía sigue igual*
- **C14** · Dado el cambio completo · Cuando se corren estos comandos (antes, `test -d node_modules || pnpm install
  --frozen-lockfile`) · Entonces terminan con código 0:
  - `pnpm --filter dashboard exec vitest run app/radar components/radar lib/radar`;
  - `pnpm --filter dashboard typecheck`.

  La primera incluye los casos de la Tanda 2 de Posiciones, con solo los ajustes de literal que dicen C2, C3, C5 y C11,
  y los de `app/radar/integracion.test.tsx`, que este bloque no cambia.
  · **Verifica:** esos dos comandos, con código de salida 0.

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado de RF-33 sola: bajo por el script.** Son archivos de pantalla, lib de lectura, una Server
  Action y tests, y ninguno está en la tabla alta o media de `scripts/fabrica/riesgo.mjs`.
  - El revisor-riesgo puede subirlo a **medio** por juicio: «Mover stop» y «No se llenó» llaman RPC que cambian
    `posiciones` y, con `no_llenada`, el estado de la señal (skill `plataforma-datos`).
  - Lo subiría a alto tocar una migración, `package.json` o `proxy.ts`, y nada de eso está en §4.
  - La tanda completa sale **alta** por las migraciones y `n8n/workflows/prd/**` de otros bloques, y nunca entra con
    auto-merge.
- **Escrituras irreversibles:** ninguna desde los tests (Vitest con mocks, RT-08).
  - En uso real, «Mover stop» llama `mover_stop()`: a favor mueve el stop, y en contra deja `desviacion = true`, que no
    tiene RPC para borrarse.
  - «No se llenó» cierra la posición y pasa la señal a `cancelada`, sin RPC para reabrir (`01-spec-RF-26.md` §6). Por
    eso cada acción vive en un `<details>` que hay que abrir, con su propio botón.
  - Sin escrituras a n8n.
- **Seguridad:** la Server Action nunca devuelve el texto de Postgres (C10). El rechazo en contra se detecta por el dato
  que devuelve la base, no por una regla de la pantalla (C7).
- **Riesgo de integración (mismo bloque):**
  - RF-32 cambia los mismos `tabla-posiciones.tsx`, `lib/radar/posiciones.ts` y `lib/radar/posiciones.test.ts` (lectura
    de `activos` y `broker`). Los dos cambios conviven: cada fila trae `broker` y `financiacion_r`. El doble del cliente
    responde `riesgo_abierto`, `riesgo_abierto_total`, `activos` y `evaluaciones_guardian`.
  - El caso C7 de la Tanda 2 lo ajustan las dos specs. Quien construya segundo suma su campo sin quitar el del otro.
  - «Mover stop» y «No se llenó» necesitan la `0024` de RF-26 (bloque 1) en la base. Los tests usan un doble y no lo
    notan. Si la migración faltara, la RPC fallaría y la pantalla mostraría el canónico.
- **S1** · La financiación que se muestra es la de la evaluación con `dia = ultimo_dia`, la misma de la que salen «Última
  regla del guardián» y «R flotante» en la vista (`0020…:58-64`: la de mayor `dia`). Hay a lo más una por día (UNIQUE
  `(posicion_id, dia)`). La lectura no suma ni calcula: solo empareja por `posicion_id` y `dia`. Fuente: Spec §8.3
  (datos `evaluaciones_guardian`), §4.6 RF-33 P2; `01-spec-RF-24.md` C7.
- **S2** · Textos que §4.6 no trae literales:
  - la ayuda «Solo a favor: en una compra el stop solo sube y en una venta solo baja.» (de §4.6 RF-33 P1);
  - el toast «Movimos el stop.», con la forma de «Registramos el cierre de la posición.»;
  - el aviso en contra «El stop solo se mueve a favor. No lo movimos y quedó registrada la desviación.»;
  - el rótulo «Nuevo stop».

  Cada uno se cambia en una línea. Fuente: Spec §4.6 RF-33 P1, Spec §8.1 (tuteo, sin exclamaciones). Ver P1.
- **S3** · El rechazo en contra se reconoce porque `stop_actual` vuelve distinto de `nuevo_stop`: es el contrato de
  `01-spec-RF-26.md` S3, porque un `raise` borraría la marca de desviación. Se muestra con `Alert` destructivo y toast de
  error: el stop no se movió y Sergio debe notarlo (Regla D: «Alert destructive»). Si la base devuelve `null` sin
  error, es el mensaje canónico.
- **S4** · Con «No se llenó» no hay precio ni swap reales: RF-26 los deja en `null` y los ignora si llegan (su C11). Por
  eso la pantalla deshabilita esos dos campos y la Server Action no los exige. Es validación de formulario y no una
  regla de negocio: si la orden se llenó o no, lo decide Sergio, y el cierre lo hace la RPC. Fuente: Spec §4.6 RF-26 «no
  estaba preguntado»; `01-spec-RF-26.md` S5.
- **S5** · La palabra «estimada» va en el encabezado de la columna, «Financiación estimada (R)», y la celda se escribe
  como el R flotante pero sin «+»: `numero()` de `lib/formato.ts` (hasta 2 decimales) más «R». Fuente: Spec §4.6 RF-33
  P2 («con la palabra «estimada»»), §8.3 («financiación acumulada en R», ejemplo «financiación 0,17R»). Ver P1.
- **S6** · «Mover stop» se muestra en toda posición de la tabla (`abierta`, `breakeven` y `reducida`), porque
  `mover_stop()` acepta las tres (`01-spec-RF-26.md` §3 SÍ). También al lector, como pide §4.6 «Lector». La base lo
  rechaza y él ve el canónico (C10).

## 7. Preguntas abiertas
- P1 · ¿Confirmas los textos de S2 (ayuda, toast, aviso en contra y rótulo «Nuevo stop») y el encabezado «Financiación
  estimada (R)» de S5? Cada uno se cambia en una línea · **Bloquea:** no · **Se resuelve con:** respuesta de Sergio en el
  issue.
- P2 · Con la variante trailing, RF-24 guarda `regla = 'be'` y `accion = 'mover_stop_trail'` (`01-spec-RF-24.md` S3 y
  P1). La tabla mostrará entonces «Mover el stop a breakeven (BE)» para una propuesta de trailing. ¿Basta así, o la
  propuesta de trailing lleva su propio texto? · **Bloquea:** no (solo importa si una combinación activa opera con
  trailing, y la P1 de RF-24 sigue abierta) · **Se resuelve con:** Spec §4.6 RF-24 P4 y RF-33 P4, `01-spec-RF-24.md` P1,
  INT-1.

## 8. Fuera de la Spec
- Mostrar en la tabla la marca de desviación de una posición o el stop propuesto por el guardián: §4.6 RF-33 P1 guarda
  la marca en la posición, pero §8.3 no la pone entre las columnas.
- Pendiente del PR (Spec §4.7 «Fuera», sin construir): al medir RF-33 no apareció ninguna diferencia con §4.6 en RF-22,
  RF-25, RF-35, RF-38 ni RF-39 que toque esta pantalla.
