# Construcción · tarea 132 · bloque 8/10 (RF-32 a RF-36) · vuelta 3
Estado: LISTA

Bloque «IF-02: señales, posiciones, journal, sistema, parámetros». Sin commit (lo hace el director).

## Archivos
Vuelta 3: las cinco primeras filas. Las demás son de las vueltas 1 y 2 y no cambian.

| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| apps/dashboard/components/radar/tarjeta-senal.tsx | M | Vuelta 3 · pendientes 1 y 2: los dos `<form>` sin `action`, con `onSubmit` (`preventDefault` + `alEjecutar?.(new FormData(e.currentTarget))` / `alIgnorar?.(…)`); en `TarjetaSenal`, `setUltima(…)` en el evento y `startTransition(() => accion(datos))`; el toast va dentro de la función de `useActionState` (con `try/catch` y `MENSAJE_ERROR`); sin `useEffect`. Firma de las props sin cambio |
| apps/dashboard/components/radar/formulario-cierre.tsx | M | Vuelta 3 · pendientes 2 y 3: toast dentro de la función de `useActionState` (patrón de `boton-reintentar.tsx`), sin `useEffect`; la vista con `onSubmit` y sin `action`; `accion = (datos) => startTransition(() => despachar(datos))` |
| apps/dashboard/components/radar/formulario-parametros.tsx | M | Vuelta 3 · pendiente 3: la vista con `onSubmit` y sin `action`; `accion = (datos) => startTransition(() => despachar(datos))`. El `useEffect` del toast y del reinicio de motivo/emergencia queda (el pendiente no lo pide aquí, y el formulario no se desmonta al publicar) |
| apps/dashboard/components/radar/grafico-tradingview.tsx | M | Vuelta 3 · pendiente 4: `inline-flex min-h-11 items-center hover:underline` en el `<a>`; texto, href y rel iguales |
| apps/dashboard/app/radar/metricas/page.tsx | M | Vuelta 3 · pendiente 5: el `<li>` con `border-l-4 border-semaforo-ambar pl-2 text-neutral-900`; el ámbar queda en el borde y en el icono (`text-semaforo-ambar`) |
| supabase/tests/0013_radar_decidir_senal.test.sql | M | Vuelta 2 · pendiente RF-36 C2: el escenario «sin portafolio» apaga la vigente antes de su insert y la devuelve después de su delete (índice `parametros_una_vigente` de 0022) |
| supabase/migrations/0020_radar_riesgo_abierto.sql | A | RF-33: vistas `riesgo_abierto` y `riesgo_abierto_total` (`security_invoker`, solo SELECT a authenticated). Número 0020: el correlativo libre (la spec decía 0021, S11) |
| supabase/tests/0020_radar_riesgo_abierto.test.sql | A | RF-33 C1–C6 (42 pruebas) |
| supabase/migrations/0021_radar_sistema.sql | A | RF-35: `semaforo_alertas_tv(p_ahora)` (security invoker, regla S2) y `reintentar_notificacion(uuid)` (security definer, `es_dueno()`, llama `avisar_n8n`) |
| supabase/tests/0021_radar_sistema.test.sql | A | RF-35 C1–C5 (42 pruebas) |
| supabase/migrations/0022_radar_parametros.sql | A | RF-36: columna `emergencia`, índice único parcial de `vigente`, `nueva_version_parametros()` |
| supabase/tests/0022_radar_parametros.test.sql | A | RF-36 C1–C9 (34 pruebas) |
| apps/dashboard/app/radar/layout.tsx | A | RF-32: sesión (`exigirSesion`), canónico sin configuración y el menú |
| apps/dashboard/components/radar/navegacion-radar.tsx | A | RF-32: menú de las seis pantallas |
| apps/dashboard/app/radar/page.tsx | A | RF-32: `cargarSenales` + `configuracionPublica` → `SenalesEnVivo`; canónico si falla |
| apps/dashboard/app/radar/acciones.ts | A | RF-32: `decidirSenal` → `rpc('decidir_senal')` y `revalidatePath('/radar')` |
| apps/dashboard/components/radar/senales-en-vivo.tsx | A | RF-32: lista en vivo (Realtime privado), historial de hoy, canónico si el canal cae |
| apps/dashboard/lib/radar/senales.ts | A | RF-32: tipos, `inicioDelDiaEnChile`, `cargarSenales`, `aplicarCambio`, `suscribirSenales`, `resumenValidaciones` |
| apps/dashboard/lib/supabase/navegador.ts | A | RF-32: `crearClienteNavegador` con `createBrowserClient` |
| apps/dashboard/lib/supabase/servidor.ts | M | RF-32: `configuracionPublica()` (misma `configuracion()` de siempre) |
| apps/dashboard/lib/formato.ts | M | RF-32 y RF-35: `decimalesDe`, `decimalesPrecio`, `precio`, `horaDeNuevaYork`, `fechaSola` |
| apps/dashboard/lib/radar/posiciones.ts | A | RF-33: `leerPosiciones()`, tipos de las vistas, `TEXTO_REGLA` |
| apps/dashboard/app/radar/posiciones/page.tsx | A | RF-33: sesión, lectura, vista o canónico |
| apps/dashboard/app/radar/posiciones/acciones.ts | A | RF-33: `cerrarPosicion` → `rpc('cerrar_posicion')` con los seis argumentos |
| apps/dashboard/components/radar/tabla-posiciones.tsx | A | RF-33: barra, apalancamiento, margen y tabla; «Cerré» (`<details>`) y gráfico por fila |
| apps/dashboard/lib/radar/journal.ts | A | RF-34: filtro, etiquetas, `fechaDeChile`, `decimalChile`, `csvContador` |
| apps/dashboard/app/radar/journal/page.tsx | A | RF-34: tabla filtrable por GET, enlaces a CSV y métricas |
| apps/dashboard/app/radar/journal/contador.csv/route.ts | A | RF-34: CSV del contador (BOM, `;`, coma, `\r\n`, `no-store`) |
| apps/dashboard/lib/radar/metricas.ts | A | RF-34: `COLUMNAS_METRICAS`, `mesValido`, `mesElegido`, `etiquetaMes`, `etiquetaCombinacion` |
| apps/dashboard/lib/radar/sistema.ts | A | RF-35: `leerSistema(ahora?)` con las cinco lecturas y los rangos del día en Chile |
| apps/dashboard/components/radar/semaforo-alerta.tsx | A | RF-35: badge de alerta y de job (icono + texto + token) |
| apps/dashboard/components/radar/vista-sistema.tsx | A | RF-35: las cinco secciones, sin estado |
| apps/dashboard/components/radar/boton-reintentar.tsx | A | RF-35: `VistaBotonReintentar` + `BotonReintentar` (Regla D, toast) |
| apps/dashboard/app/radar/sistema/acciones.ts | A | RF-35: `reintentarNotificacion(id)` → `rpc('reintentar_notificacion')` |
| apps/dashboard/app/radar/sistema/page.tsx | A | RF-35: sesión, `leerSistema()`, vista o canónico |
| apps/dashboard/lib/radar/parametros.ts | A | RF-36: `cargarParametrosVigentes`, `leerBorrador`, `diffParametros` |
| apps/dashboard/app/radar/parametros/page.tsx | A | RF-36: sesión, vigente, vista o canónico |
| apps/dashboard/app/radar/parametros/acciones.ts | A | RF-36: `publicarVersion` → `rpc('nueva_version_parametros')` |
| apps/dashboard/components/radar/parametros-vista.tsx | A | RF-36: vigente + formulario |
| apps/dashboard/components/ui/textarea.tsx | A | RF-36: `Textarea` nativo con el estilo de `Input` |
| scripts/n8n/plantillas.ts | M | Solo tipo: `evaluacion?: … \| null \| undefined` en `EntradaCerrar` (ver Desvíos) |

## Criterios → test que lo cubre
**Vuelta 3:** `pnpm exec vitest run` en `apps/dashboard` da **48 archivos y 140 de 140 casos en verde**; `pnpm typecheck`
verde; `pnpm lint` sale 0; `pnpm build` del dashboard verde (las 16 rutas). Los criterios que tocan los pendientes siguen en
verde: RF-32 C8 y C10 (`tarjeta-senal.test.tsx`), RF-32 C12 y RF-33 C19/C20 (`grafico-tradingview.test.tsx`), RF-33 C17/C18
(`formulario-cierre.test.tsx`), RF-34 C14 (`app/radar/metricas/page.test.tsx`) y RF-36 C17/C18 (`formulario-parametros.test.tsx`).
El mapeo de abajo es el de la vuelta 1 y no cambia.

- RF-32 C1, C2 → app/radar/layout.test.tsx · C3, C14, C15 → lib/radar/senales.test.ts · C4, C21 → app/radar/page.test.tsx
  · C5–C11 y C9 (tarjeta) → components/radar/tarjeta-senal.test.tsx · C9 (historial), C13, C16 → senales-en-vivo.test.tsx
  · C12 → grafico-tradingview.test.tsx · C17, C18 → app/radar/acciones.test.ts · C19 → lib/formato.test.ts
  · C20 → lib/supabase/navegador.test.ts y servidor.test.ts · C21 (diff de package.json, lockfile y next.config): ver Desvíos.
- RF-33 C1–C6 → supabase/tests/0020_radar_riesgo_abierto.test.sql (pgTAP) · C7, C8 → lib/radar/posiciones.test.ts
  · C9–C13, C21 → app/radar/posiciones/page.test.tsx · C14–C16 → app/radar/posiciones/acciones.test.ts
  · C17, C18 → formulario-cierre.test.tsx · C19, C20 → grafico-tradingview.test.tsx
- RF-34 C1–C6 → app/radar/journal/page.test.tsx · C7, C8 → lib/radar/journal.test.ts · C9, C10 → contador.csv/route.test.ts
  · C11 → lib/radar/metricas.test.ts · C12–C16 → app/radar/metricas/page.test.tsx · C17: los dos `grep` salen con código 1
  (sin salida); el `git diff --stat` no queda vacío (ver Desvíos).
- RF-35 C1–C5 → supabase/tests/0021_radar_sistema.test.sql (pgTAP) · C6, C7 → lib/radar/sistema.test.ts · C8 → lib/formato.test.ts
  · C9–C11 → vista-sistema.test.tsx (y `grep -c "use client"` da 0 y 0) · C12 → boton-reintentar.test.tsx
  · C13 → app/radar/sistema/acciones.test.ts · C14, C15 → app/radar/sistema/page.test.tsx
  · C16: `grep -cE …` da `0`, `supabase-validar.mjs` sale 0 («22 migración(es)…») y el `git diff --stat` de 0001–0011 sale vacío
  · C17: el vitest de esas carpetas y `pnpm typecheck` salen 0.
- RF-36 C1–C9 → supabase/tests/0022_radar_parametros.test.sql (pgTAP) · C10–C13 → lib/radar/parametros.test.ts
  · C14–C16 → app/radar/parametros/page.test.tsx · C17, C18 → formulario-parametros.test.tsx · C19, C20 → parametros/acciones.test.ts
  · C21: el `grep -nE` sale vacío (código 1) · C22: los tres `grep` dan 1, 1 y 1, y el `git diff --diff-filter=MD` de
  `supabase/migrations/` sale vacío.
- **pgTAP:** NO VERIFICABLE con `pnpm supabase test db` en la nube (sin Docker); lo mide el job `pgtap` del CI. En la vuelta 2
  se adelantó en un Postgres 16 desechable con stubs (0013 65/65, 0022 34/34). La vuelta 3 no toca SQL.
- CE: `node scripts/fabrica/base-vigente.mjs revisar --spec …/01-spec.md` imprime solo los avisos de los JSON de n8n de otro
  bloque (plantilla nueva sin versión anterior y «copia de un valor de producción»), ningún borrado fuera de alcance. Un
  segundo intento para leer solo el código de salida lo negó el candado (el comando con `>/dev/null`); no lo reintenté (FA-141).

## Pendientes del aprobador (vuelta 2 → vuelta 3)
1. **[rev-codigo] Regla D de «Ejecuté»/«Ignoré» con doble envío (`tarjeta-senal.tsx`)** → atendido como lo pidió el aprobador:
   formularios con `onSubmit` + `preventDefault` y sin `action`; `setUltima` en el evento y `startTransition(() => accion(datos))`.
   Así `ultima` y `pendiente` se pintan juntos desde el primer clic y los dos botones quedan `disabled`. El envío ya no reinicia
   el formulario: «Precio real» y «Motivo» se conservan tras un error. Verificación: `grep -n 'action=' …/tarjeta-senal.tsx`
   sin salida; `grep -n 'startTransition'` → líneas 9 (import), 219 y 223; vitest, typecheck y build en verde. No lo medí en
   Chromium (sin navegador en esta vuelta).
2. **[rev-ux] Toast de éxito que no salía (`formulario-cierre.tsx`, y lo mismo en `tarjeta-senal.tsx`)** → el toast pasó a la
   función de `useActionState` (`try { r = await …; toast.success/error } catch { toast.error(MENSAJE_ERROR); return error }`),
   como `boton-reintentar.tsx`; los `useEffect` se borraron. `grep -n 'useEffect'` en los dos archivos: sin salida. RF-32 C10 y
   RF-33 C18 en verde (`useActionState`, `toast.success(`, `toast.error(` y los textos siguen en el fuente).
3. **[rev-ux] Reinicio del formulario al terminar la acción (`formulario-cierre.tsx`, `formulario-parametros.tsx`)** → ambas
   vistas con `onSubmit` y sin `action`; los contenedores pasan `accion = (datos) => startTransition(() => despachar(datos))`.
   El FormData se arma en el evento, antes de que los campos queden `disabled`. `grep -n 'action='` en los dos: sin salida.
   RF-33 C17/C18 y RF-36 C17/C18 en verde.
4. **[rev-ui] Enlace «Gráfico de TradingView» de ~16 px (`grafico-tradingview.tsx:66`)** → `inline-flex min-h-11 items-center
   hover:underline`; `grep -n 'min-h-11'` muestra la línea del `<a>`. RF-32 C12 y RF-33 C19/C20 en verde.
5. **[rev-ui] Contraste del ámbar en «Propuestas de pausa» (`metricas/page.tsx:154`)** → el `<li>` lleva `border-l-4
   border-semaforo-ambar pl-2 text-neutral-900` y el icono `TriangleAlert` `text-semaforo-ambar`; el texto queda en neutro.
   `grep -n 'text-neutral-900'` muestra el `<li>` (línea 154). RF-34 C14 en verde (sigue la clase con `semaforo-ambar`, el
   icono lucide y el texto).

## Desvíos
- **Vuelta 3:** ninguno nuevo. `formulario-parametros.tsx` conserva su `useEffect` (toast y reinicio de motivo/emergencia
  tras publicar): el pendiente 3 no lo pide ahí y ese formulario no se desmonta al publicar. Si el aprobador quiere el
  mismo patrón que en cierre, es un cambio de pocas líneas.
- **`supabase/functions/detectar/deno.lock` sin seguimiento:** sigue en la carpeta de trabajo (lo genera `pnpm deno:check`;
  nunca estuvo en un commit). No lo toqué en esta vuelta: el director no debe sumarlo al commit.
- **Vuelta 2 · `supabase/tests/0013_radar_decidir_senal.test.sql` (bloque 1, fuera de la §4 de este bloque):** lo pidió el
  aprobador. Con el índice único parcial `parametros_una_vigente` (0022, RF-36 C2) el escenario «sin portafolio» ya no podía
  tener dos filas vigentes; se apaga la de partida mientras dura y se devuelve después. Va a los pendientes del PR.
- **Números de migración (S11 de RF-33, S1 de RF-35 y RF-36):** RF-33 → `0020`, RF-35 → `0021`, RF-36 → `0022` (las
  specs decían 0021, 0021 y 0022; la última en `dev`+rama era 0019). Va también a los pendientes del PR.
- **`scripts/n8n/plantillas.ts` (fuera de §4):** al importarlo desde el dashboard (RF-32 C6) su tipo `EntradaCerrar`
  rompía `pnpm typecheck` (TS2379 por `exactOptionalPropertyTypes`). Agregué `| undefined` al tipo de `evaluacion`: solo
  tipo; la transpilación del workflow no cambia.
- **`MOTIVOS_CIERRE` vive en `components/radar/formulario-cierre.tsx` y no en `lib/radar/posiciones.ts`** (§4 de RF-33 lo
  ponía ahí): `posiciones.ts` importa `servidor.ts` (`next/headers`) y el formulario es de cliente; con el import, `next build`
  fallaba. `TEXTO_REGLA` sí quedó en `posiciones.ts`.
- **Datos del pgTAP de RF-33:** el contenido de `parametros` lleva además `"clusters": {}` y `"anti_usd_largos": []`, porque
  el trigger `limite_posiciones()` (RF-25) rechaza abrir posiciones sin ellos.
- **Criterios de diff que no pueden quedar vacíos, por otros bloques o por las hermanas:** RF-32 C21 (`package.json` y
  lockfile los cambió el bloque de RF-37, no este) y RF-34 C17 (`lib/formato.ts`, `lib/supabase/servidor.ts` y
  `components/ui/textarea.tsx` los piden RF-32, RF-35 y RF-36 en el mismo bloque).
- **Textos que la Spec no fija y elegí yo:** «Señales», «Posiciones», «Journal», «Sistema» como títulos; «Checklist de 5
  puntos»; «Elige el motivo»; «Estado», «Mes», «Filtrar» y «Ver»; «Borrador (JSON)» y «Vigente»; «Publicaste la versión.»
  si la RPC no devuelve la versión.

## Tests que creo mal (no los toqué: decide el aprobador)
- **Vuelta 3:** ninguno. Los dos de la vuelta 1 quedaron resueltos en la vuelta 2 (C6 de IF-01 por el probador-rojo; el
  escenario de 0013 por mí, a pedido del aprobador).
