# Spec · bloque 8/10 · IF-02: señales, posiciones, journal, sistema, parámetros (tarea 132)

Estado: LISTA
<!-- La compone scripts/fabrica/estado.mjs al empezar el bloque con las specs de la fase specs; no se edita a mano.
     Con varias RF, los criterios se citan con su RF: «RF-32 · C1». -->

- **Bloque:** 8/10 · **RF:** RF-32, RF-33, RF-34, RF-35, RF-36 · **Base:** no

---

<!-- 01-spec-RF-32.md -->
# Spec · tarea 132 · RF-32 · IF-02 · Señales (`/radar`)

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 (IF-02: señales, posiciones, journal, sistema, parámetros)

## 1. Objetivo
Sergio abre `/radar` en la ventana de ejecución (en el computador o en el celular) y ve la señal activa con sus números,
sus validaciones, la explicación y el gráfico. Ahí marca «Ejecuté» (con el precio real) o «Ignoré» (con el motivo). La
decisión la toma la RPC `decidir_senal` en Postgres; la pantalla solo muestra, captura y se actualiza sola por Realtime.

## 2. Contexto (fuentes)
- **RF-32** (Spec §4.3): señal activa con entrada, stop, objetivo, pasos, riesgo real, validaciones desglosadas, vence en
  y explicación; botones «Ejecuté» (precio) / «Ignoré» (motivo) por RPC; Realtime. Listo cuando: la fila aparece sin
  recargar; los botones quedan deshabilitados en vuelo con «Guardando…»; una señal vencida no muestra botones.
- **Spec §8.3** fila «Señales»:
  - tarjeta grande «🟢 SEÑAL · ORO · largo» con entrada (buy-stop), stop, objetivo, pasos (y unidades), riesgo real y vence;
  - lista de validaciones «8 de 8 ✓», con cada una;
  - explicación (plantilla o Claude) y checklist de 5 puntos (local, de ensayo);
  - widget de TradingView e historial de hoy (rechazadas con motivo);
  - datos: `senales` (Realtime). Acciones: «Ejecuté» (precio real) y «Ignoré» (motivo).
- **Spec §4.4:** ruta base `/radar`; entrada con magic link (`/entrar`); widget gratuito «Advanced Chart» de TradingView
  con símbolo `OANDA:<símbolo>` en Señales, con su atribución. **Spec §7.2** fila «Widget» (lo mismo).
- **Spec §4.2 Flujo C:** Sergio marca «Ejecuté» (precio real) o «Ignoré» (motivo) → RPC `decidir_senal()` (RF-25).
- **Spec §6.3** `senales`: columnas, estados `{nueva, notificada, ejecutada, ignorada, rechazada, vencida, cancelada}`,
  `UPDATE` directo prohibido. **Spec §6.2** `activos` (`nombre`, `paso`, `instrumento_vivo`).
- **Spec §8.1:** Server Components por defecto; nunca Radix ni `asChild`; tokens en `@theme`; Regla D; mensaje canónico;
  paleta y semáforo con texto; español con tildes; 1280 px como objetivo e IF-02 Señales legible a 375 px.
- **RN-41** (Spec §5.7): los 5 puntos de la checklist (activo, dirección, tamaño, stop puesto, objetivo puesto).
- **RNF-07** (UTC en la base; la UI muestra hora de Chile y la del símbolo, NY) · **RNF-10** (semáforo con texto o icono;
  toques ≥ 44 px en IF-02 Señales a 375 px) · **RNF-12** (español).
- **RN-06** (la entrada es una orden stop que vale hasta el próximo cierre): de ahí salen «buy-stop» y «sell-stop».
- **D-12** (Spec §15, supuesto vigente; el issue lo repite): IF-02 se construye directo desde §8.1 y §8.3, sin v0.
  Por eso §8.4 no aplica (`00-recepcion.md` Duda 5).
- Skills `reglas-proyecto` (cero lógica de negocio en la UI, Regla D, mensajes), `stack-app` (innegociables, tests
  co-ubicados con `react-dom/server`, sin dependencias nuevas) y `plataforma-datos` (lectura con la `publishable` bajo RLS,
  Realtime privado con `private: true`, escritura solo por RPC).
- **Specs hermanas de esta tanda** (leídas):
  - `01-spec-RF-20.md`: tablas, RLS de lectura `es_lector()`, `senales` en `supabase_realtime`, política en
    `realtime.messages`; su NO dice «`private: true` lo pone RF-32».
  - `01-spec-RF-25.md`: firma `decidir_senal(senal_id, decision, precio_real, motivo)` y sus errores; su NO deja aquí los
    botones, la Regla D y el mensaje canónico; su §8: «el texto que ve Sergio es siempre el canónico de la pantalla (RF-32)».
  - `01-spec-RF-27.md`: `senales.explicacion` = `linea_1`…`linea_5` + `incoherencias` (S5); al rechazar queda
    `explicacion = null` y `llm_rechazado = true`. Su S3 dice «la spec de RF-32 tiene que traerlo en su SÍ» (plantilla o Claude).
  - `01-spec-RF-29.md`: `plantillaSenal` en `scripts/n8n/plantillas.ts` (C13, formato literal de §8.3) y reglas de formato
    (S9: precios, unidades, «a de b» validaciones, activo en mayúsculas).
  - `01-spec-RF-23.md`: `validaciones` en orden fijo con `resultado` `ok | falla | no_aplica | no_evaluada` (C1, C3, C4);
    `activos.instrumento_vivo` = `sym` (S2).
- **Código medido (FA-48):** no existe nada de `/radar`: ni `apps/dashboard/app/radar/`, ni `components/radar/`, ni
  `lib/radar/`. Hay patrones para reutilizar: `lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion`),
  `app/backtest/layout.tsx` (sesión y menú), `components/backtest/navegacion-backtest.tsx`,
  `app/entrar/formulario-entrar.tsx` y `acciones.ts` (Server Action con `useActionState`, Regla D y toast),
  `lib/formato.ts` (`horaDeChile`, `porcentajeFijo`), `lib/utils.ts` (`MENSAJE_ERROR`, `cn`),
  `components/ui/{alert,button,badge,card,input}.tsx` y los tokens `semaforo-*` y `acento` de `app/globals.css`.
  `@supabase/ssr` 0.12.7 (con `createBrowserClient`) ya es dependencia. Ningún cliente de navegador ni Realtime existe hoy.
- El mapa no marca ⚠ en RF-32, RN-41, RNF-07 ni RNF-10. RN-43 (⚠) no toca esta RF.
- Pedido: sin adjuntos. Sin «Respuestas» en el issue (la sección está vacía).

## 3. Alcance
**SÍ**
- **Layout de `/radar/**`** (Server Component): exige sesión con `exigirSesion` (sin sesión, a `/entrar`). Sin
  configuración del servidor muestra el mensaje canónico. Pone el menú del radar sobre cada pantalla.
- **Menú del radar** con las seis pantallas de §4.3 y §4.4: Señales `/radar`, Posiciones `/radar/posiciones`, Journal
  `/radar/journal`, Métricas `/radar/metricas`, Sistema `/radar/sistema` y Parámetros `/radar/parametros`.
- **Lectura (Server Component)** con el cliente de la sesión (`publishable`, RLS):
  - señales activas = `estado` `nueva` o `notificada`, de la más nueva a la más vieja;
  - historial de hoy = señales en los demás estados creadas desde las 00:00 de hoy en Chile;
  - `activos` (`id`, `nombre`, `paso`, `instrumento_vivo`).
  Si falla la lectura, se muestra el mensaje canónico.
- **Tarjeta de cada señal activa** (S1, S9):
  - cabecera «🟢 SEÑAL · <ACTIVO> · <lado>», con el token verde del semáforo y siempre con texto;
  - entrada con «(buy-stop)» o «(sell-stop)», stop, objetivo, tamaño en pasos y unidades, riesgo real;
  - vence en hora de Chile y hora de Nueva York (RNF-07).
- **Validaciones desglosadas:** el resumen «Validaciones: a de b ✓» (misma regla que RF-29 S9) y una fila por validación,
  con su nombre y su resultado en texto e icono (✓ `ok`, ✗ `falla`, «—» `no_aplica` y `no_evaluada`).
- **Explicación:**
  - si `explicacion` no es nula y `llm_rechazado` es `false`, las 5 líneas de Claude (`linea_1`…`linea_5`, RF-27 S5);
  - si no, el `texto` de `plantillaSenal` de `scripts/n8n/plantillas.ts` (RF-29), importado y no copiado (RF-27 S3).
- **Checklist de 5 puntos** (RN-41): cinco casillas locales, sin guardar nada ni condicionar los botones.
- **Widget «Advanced Chart»** de TradingView con `OANDA:<activos.instrumento_vivo>` y su atribución. Sin
  `instrumento_vivo`, no se pinta.
- **Historial de hoy:** una línea por señal con la hora de Chile, el activo, el lado, el estado y el motivo
  (`motivo_rechazo`), sin botones.
- **Decisión:**
  - un formulario «Ejecuté» con «Precio real» y otro «Ignoré» con «Motivo», ambos obligatorios;
  - una Server Action llama a `rpc('decidir_senal', …)` y no aplica ninguna transición ella misma;
  - éxito → toast y `revalidatePath('/radar')`;
  - error de la RPC, excepción o dato inválido → toast y Alert destructive con el mensaje canónico.
- **Regla D:** en vuelo, los dos botones y los dos campos de la tarjeta quedan `disabled`. El botón pulsado muestra
  `Loader2` con `data-icon="inline-start"` y `animate-spin` y el texto «Guardando…». Al terminar vuelven a su estado.
- **Señal vencida:** una tarjeta con `estado = 'vencida'` no muestra «Ejecuté» ni «Ignoré». Una señal que pasa a
  `vencida` por Realtime sale de las activas.
- **Realtime** con un canal privado (`private: true`) con `postgres_changes` sobre `public.senales`:
  - un INSERT o un UPDATE entra sin recargar: a las activas si su estado es `nueva` o `notificada`; si no, al historial
    cuando es de hoy;
  - se cierra el canal al desmontar;
  - si el canal falla, se muestra el mensaje canónico.
- **Cliente de navegador** con `createBrowserClient` de `@supabase/ssr` y la URL y la clave `publishable`. La página se
  las pasa por props, sacadas de `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` con una función nueva de `servidor.ts` (S6).
- **Toques ≥ 44 px** (RNF-10): botones, campos y casillas de la tarjeta con `h-11` o `min-h-11`.
- **Formato** en `lib/formato.ts`:
  - precio con d decimales, d = mín(5, máx(1, decimales del más largo de entrada, stop y objetivo)) (RF-29 S9);
  - hora de Nueva York «HH:MM».

**NO**
- La RPC `decidir_senal`, sus validaciones (estado, vencimiento, límite de posiciones, clúster) y el cron `vencer_senales`
  (→ #132 · RF-25, bloque 1 · Spec §4.3, §6.4). La pantalla no repite ninguna de esas reglas.
- Las tablas, la RLS, la publicación `supabase_realtime` y la política de `realtime.messages` (→ #132 · RF-20, bloque 1 ·
  Spec §6.3); ninguna migración.
- Generar o guardar la explicación de Claude (→ #132 · RF-27, bloque 7 · Spec §4.3) y escribir o cambiar
  `plantillaSenal` (→ #132 · RF-29, bloque 4 · Spec §8.3). `scripts/n8n/plantillas.ts` solo se importa.
- Las pantallas Posiciones, Journal, Métricas, Sistema y Parámetros, el widget de Posiciones, «Cerré», «Mover stop»,
  la vista `riesgo_abierto` y `nueva_version_parametros` (→ #132 · RF-33, RF-34, RF-35, RF-36 del mismo bloque 8 ·
  Spec §4.3, §8.3; el issue las pide con palabras en `issue.md:14`; sus specs aún no existen). Esta RF solo crea el menú
  con sus enlaces.
- Ocultar los botones según el rol (`lector`): la RPC rechaza al que no es dueño y la pantalla muestra el canónico (P2).
- Ocultar los botones porque `vence_en` ya pasó y el cron aún no corrió: eso lo decide el servidor (RF-25 C8, S4).
- Guardar la checklist, exigirla antes de «Ejecuté», la ventana 21:05–21:40, la anti-persecución
  (`perdida_por_reapertura`) y demás reglas del protocolo humano de RN-41 (§8).
- Mostrar `incoherencias[]` de la explicación (RF-27 NO, §8).
- `notas_journal` y comentarios de Sergio en la señal.
- Variables `NEXT_PUBLIC_*` nuevas, `next.config.ts`, cabeceras CSP, Sentry (→ #132 · RF-37) y dependencias nuevas
  (`package.json`, `pnpm-lock.yaml`).
- Componentes nuevos en `components/ui/` (la casilla es un `<input type="checkbox">` nativo), `app/layout.tsx`, `proxy.ts`,
  `/entrar`, `/backtest/**` y la portada `/`.
- Prototipos v0 (`docs/_sync_v0/`): D-12, sin v0.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/app/radar/layout.tsx` | crear | sesión (`exigirSesion`), canónico sin configuración, `NavegacionRadar` |
| `apps/dashboard/app/radar/layout.test.tsx` | crear | C1, C2 |
| `apps/dashboard/app/radar/page.tsx` | crear | Server Component: `cargarSenales`, `configuracionPublica`, pinta `SenalesEnVivo`; canónico si falla |
| `apps/dashboard/app/radar/page.test.tsx` | crear | C4, C21 |
| `apps/dashboard/app/radar/acciones.ts` | crear | `'use server'` · `decidirSenal(previo, formData)` → `rpc('decidir_senal', …)` y `revalidatePath('/radar')` |
| `apps/dashboard/app/radar/acciones.test.ts` | crear | C17, C18 |
| `apps/dashboard/components/radar/navegacion-radar.tsx` | crear | menú de las seis pantallas del radar (Server Component) |
| `apps/dashboard/components/radar/senales-en-vivo.tsx` | crear | `'use client'` · estado de activas e historial, `suscribirSenales` en un efecto, `VistaSenalesEnVivo` sin estado (tarjetas, historial, fallo de Realtime) |
| `apps/dashboard/components/radar/senales-en-vivo.test.tsx` | crear | C9 (historial), C13, C16 |
| `apps/dashboard/components/radar/tarjeta-senal.tsx` | crear | `'use client'` · `VistaTarjetaSenal` (cabecera, cifras, validaciones, explicación, checklist, gráfico, formularios) y `TarjetaSenal` con `useActionState` y toasts |
| `apps/dashboard/components/radar/tarjeta-senal.test.tsx` | crear | C5, C6, C7, C8, C9 (tarjeta), C10, C11 |
| `apps/dashboard/components/radar/grafico-tradingview.tsx` | crear | `'use client'` · `configuracionGrafico(simbolo)` y `GraficoTradingView` (contenedor, script del widget en un efecto, atribución) |
| `apps/dashboard/components/radar/grafico-tradingview.test.tsx` | crear | C12 |
| `apps/dashboard/lib/radar/senales.ts` | crear | tipos de la señal, `inicioDelDiaEnChile`, `cargarSenales`, `aplicarCambio`, `suscribirSenales`, `resumenValidaciones` |
| `apps/dashboard/lib/radar/senales.test.ts` | crear | C3, C14, C15 |
| `apps/dashboard/lib/supabase/navegador.ts` | crear | `crearClienteNavegador(url, clave)` con `createBrowserClient` |
| `apps/dashboard/lib/supabase/navegador.test.ts` | crear | C20 (navegador) |
| `apps/dashboard/lib/supabase/servidor.ts` | modificar | exportar `configuracionPublica()` (`SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`; lanza si falta una) |
| `apps/dashboard/lib/supabase/servidor.test.ts` | modificar | C20 (servidor); el caso C3 de RF-15 queda igual |
| `apps/dashboard/lib/formato.ts` | modificar | `decimalesPrecio`, `precio`, `horaDeNuevaYork` |
| `apps/dashboard/lib/formato.test.ts` | modificar | C19; los casos existentes quedan igual |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Vitest del dashboard (`pnpm --filter dashboard test`), entorno `node`. Las vistas se pintan con
`renderToStaticMarkup` y el texto se compara con las etiquetas quitadas y los espacios colapsados, como en
`formulario-entrar.test.tsx`. Se simulan con `vi.mock` `lib/supabase/servidor.ts`, `@supabase/ssr`, `next/cache`,
`next/headers` y `next/navigation`. `fetch` queda prohibido (`vi.stubGlobal`, RT-08).

Datos inventados que usan varios criterios:
- `AHORA = 2026-03-04T12:00:00Z`, que en Chile es el 04-03-2026 a las 09:00 (UTC−3).
- Activos:
  - `xauusd`: `nombre = 'Oro (XAU/USD)'`, `paso = 0.1`, `instrumento_vivo = 'XAUUSD'`;
  - `ndx`: `nombre = 'Nasdaq 100'`, `paso = 1`, `instrumento_vivo = null`.
- **Señal A:**
  - `id = '00000000-0000-4000-8000-000000000001'`, `activo_id = 'xauusd'`, `lado = 'largo'`, `estado = 'nueva'`;
  - `entrada = 4088.5`, `stop = 4021`, `objetivo = 4223.5`, `pasos = 6`, `riesgo_real_pct = 0.95`;
  - `vence_en = '2026-03-04T22:00:00Z'`, `creado_en = '2026-03-03T22:01:00Z'`;
  - `validaciones` = 7 elementos `mismo_activo`, `viernes`, `veto_macro`, `direccion`, `escalera`, `tamano` y
    `portafolio`, todos `ok` salvo `veto_macro`, que es `no_aplica`;
  - `explicacion = null`, `llm_rechazado = false`.
- **Señal R:**
  - `id = '00000000-0000-4000-8000-000000000002'`, `activo_id = 'ndx'`, `lado = 'corto'`, `estado = 'rechazada'`;
  - `motivo_rechazo = 'cluster_lleno'`, `creado_en = '2026-03-04T10:00:00Z'` (07:00 en Chile).

*Layout y menú (`app/radar/layout.test.tsx`)*
- **C1** · Dado `crearClienteServidor` simulado · Cuando se pinta el layout de `/radar` con un hijo `<p>hijo</p>` ·
  Entonces:
  - con cliente, `exigirSesion` se llama una vez con ese cliente y el HTML trae el menú y `hijo`;
  - si `crearClienteServidor` lanza, el HTML trae `role="alert"` con «No pudimos completar la acción. Intenta nuevamente
    en unos segundos.», no trae `hijo` y `exigirSesion` no se llama;
  - si `exigirSesion` lanza `NEXT_REDIRECT:/entrar` (doble de `redirect`), el layout propaga ese error.
  · **Verifica:** `apps/dashboard/app/radar/layout.test.tsx` › «C1 · /radar exige sesión»
- **C2** · Dado el layout pintado con sesión · Cuando se leen los enlaces del `<nav aria-label="Dashboard del Radar">` ·
  Entonces son seis, en este orden, con estos `href` y rótulos: `/radar` «Señales», `/radar/posiciones` «Posiciones»,
  `/radar/journal` «Journal», `/radar/metricas` «Métricas», `/radar/sistema` «Sistema» y `/radar/parametros` «Parámetros».
  · **Verifica:** `apps/dashboard/app/radar/layout.test.tsx` › «C2 · menú con las seis pantallas del radar»

*Lectura y página*
- **C3** · Dado un cliente doble que registra cada llamada encadenada (`from`, `select`, `in`, `not`, `gte`, `order`) y
  devuelve la Señal A, la Señal R y los dos activos · Cuando se llama `cargarSenales(cliente, AHORA)` · Entonces:
  - `inicioDelDiaEnChile(AHORA)` devuelve `'2026-03-04T03:00:00.000Z'`;
  - hay una consulta a `senales` con `in('estado', ['nueva', 'notificada'])` y `order('creado_en', { ascending: false })`;
  - hay otra a `senales` con `gte('creado_en', '2026-03-04T03:00:00.000Z')` que excluye `nueva` y `notificada`;
  - hay una consulta a `activos`;
  - el resultado trae `activas` = [Señal A], `historial` = [Señal R] y los activos por `id`;
  - si cualquiera de las tres consultas devuelve `error` no nulo, la función lanza.
  · **Verifica:** `apps/dashboard/lib/radar/senales.test.ts` › «C3 · cargarSenales lee activas, historial de hoy y activos»
- **C4** · Dado `crearClienteServidor` y `cargarSenales` simulados, con `SUPABASE_URL = 'https://ejemplo.invalid'` y
  `SUPABASE_PUBLISHABLE_KEY = 'clave-publica-de-prueba'` · Cuando se pinta `await RadarPage()` · Entonces:
  - con datos (la Señal A activa), el HTML trae «🟢 SEÑAL · ORO (XAU/USD) · largo» y los props de `SenalesEnVivo`
    llevan `url = 'https://ejemplo.invalid'` y `clave = 'clave-publica-de-prueba'`;
  - si `cargarSenales` lanza, trae `role="alert"` con el mensaje canónico literal y no trae «SEÑAL»;
  - si `crearClienteServidor` lanza, el mismo `role="alert"` con el canónico;
  - en ningún caso el HTML trae `SUPABASE` ni `error`.
  · **Verifica:** `apps/dashboard/app/radar/page.test.tsx` › «C4 · /radar lee con la sesión y muestra el canónico si falla»

*Tarjeta (`components/radar/tarjeta-senal.test.tsx`, sobre `VistaTarjetaSenal`)*
- **C5** · Dado la Señal A y su activo, sin envío en vuelo · Cuando se pinta · Entonces el texto contiene:
  - «🟢 SEÑAL · ORO (XAU/USD) · largo»;
  - «Entrada 4.088,5 (buy-stop)», «Stop 4.021,0», «Objetivo 4.223,5», «Tamaño 6 pasos (0,6)» y «Riesgo real 0,95 %»;
  - «Vence 04-03-2026 19:00 hora de Chile · 17:00 hora de Nueva York»;
  - «Validaciones: 7 de 7 ✓»;
  - una fila por validación, en el orden de la señal: «✓ mismo_activo ok», «— veto_macro no aplica» y así las 7.
  El elemento de la cabecera lleva la clase `text-semaforo-verde`.
  Variantes: con `lado = 'corto'`, la cabecera termina en «· corto» y la entrada dice «(sell-stop)»; con la validación
  `portafolio` en `falla`, su fila dice «✗ portafolio falla» y el resumen, «Validaciones: 6 de 7».
  · **Verifica:** `apps/dashboard/components/radar/tarjeta-senal.test.tsx` › «C5 · cabecera, cifras, vence y validaciones»
- **C6** · Dado la Señal A · Cuando se pinta la `<section aria-label="Explicación">` · Entonces:
  - con `explicacion = { linea_1: 'Línea uno de prueba', …, linea_5: 'Línea cinco de prueba', incoherencias: [] }` y
    `llm_rechazado = false`, la sección muestra las cinco líneas y no contiene «(buy-stop)»;
  - con `explicacion = null`, o con esa explicación y `llm_rechazado = true`, muestra las 4 líneas del `texto` que
    devuelve `plantillaSenal` de `scripts/n8n/plantillas.ts` para la Señal A, entre ellas «Entrada 4.088,5 (buy-stop) ·
    Stop 4.021,0 · Objetivo 4.223,5», y no contiene «Línea uno de prueba».
  Además, `tarjeta-senal.tsx` (o el módulo que arme la explicación) importa `plantillaSenal` de `scripts/n8n/plantillas.ts`
  y no contiene el literal «(buy-stop) ·».
  · **Verifica:** `tarjeta-senal.test.tsx` › «C6 · explicación de Claude o plantilla»
- **C7** · Dado la Señal A · Cuando se pinta · Entonces hay exactamente 5 `<input type="checkbox">`, ninguno marcado,
  con los rótulos «Activo», «Dirección», «Tamaño», «Stop puesto» y «Objetivo puesto», en ese orden. Ninguno lleva
  `name` ni pertenece a los formularios de decisión, y los botones «Ejecuté» e «Ignoré» no están `disabled` con las
  casillas sin marcar.
  · **Verifica:** `tarjeta-senal.test.tsx` › «C7 · checklist de 5 puntos local»
- **C8** · Dado la Señal A · Cuando se pinta la vista con `enVuelo` en `null`, `'ejecutada'`, `'ignorada'` y con
  `estado = { estado: 'error', mensaje: <canónico> }` · Entonces:
  - **(a) reposo:** el formulario «Ejecuté» tiene un `<input>` `name="precio_real"`, `type="number"`, `step="any"`,
    `required`, con rótulo «Precio real»; el formulario «Ignoré» tiene un `<input>` `name="motivo"`, `required`, con
    rótulo «Motivo»; cada formulario lleva ocultos `senal_id` = id de la Señal A y `decision` = `ejecutada` o `ignorada`;
    los botones dicen «Ejecuté» e «Ignoré» y ninguno está `disabled`;
  - **(b) en vuelo `'ejecutada'`:** los dos botones y los dos campos están `disabled`; el botón de «Ejecuté» contiene un
    `<svg>` con `data-icon="inline-start"` y `animate-spin` y su texto es «Guardando…» (U+2026); el otro dice «Ignoré»;
  - **(c) en vuelo `'ignorada'`:** lo mismo, con «Guardando…» en el botón de «Ignoré»;
  - **(d) error:** trae `role="alert"` con «No pudimos completar la acción. Intenta nuevamente en unos segundos.».
  · **Verifica:** `tarjeta-senal.test.tsx` › «C8 · Regla D en Ejecuté e Ignoré»
- **C9** · Dado la Señal A con `estado = 'vencida'` · Cuando se pinta `VistaTarjetaSenal` · Entonces el HTML no
  contiene ningún `<button>` con «Ejecuté» ni con «Ignoré» ni los campos `precio_real` y `motivo`, y sí la cabecera.
  Y en `VistaSenalesEnVivo`, una señal `vencida` en el historial no trae botones.
  · **Verifica:** `tarjeta-senal.test.tsx` › «C9 · una señal vencida no muestra botones» y `senales-en-vivo.test.tsx` ›
  «C9 · historial sin botones»
- **C10** · Dado el código de `tarjeta-senal.tsx` · Cuando se lee · Entonces:
  - contiene `useActionState` y al menos un `toast.success(` y un `toast.error(`;
  - los textos de éxito son «Registramos la señal como ejecutada.» y «Registramos la señal como ignorada.» (S5);
  - empieza con `'use client'`.
  · **Verifica:** `tarjeta-senal.test.tsx` › «C10 · resultado por toast»
- **C11** · Dado la Señal A en reposo · Cuando se pinta · Entonces cada `<button>`, cada `<input>` visible de los
  formularios y cada `<label>` de la checklist lleva en `class` `h-11` o `min-h-11` (44 px, RNF-10).
  · **Verifica:** `tarjeta-senal.test.tsx` › «C11 · toques de 44 px»

*Widget (`components/radar/grafico-tradingview.test.tsx`)*
- **C12** · Dado `simbolo = 'XAUUSD'` · Cuando se llama `configuracionGrafico('XAUUSD')` y se pinta
  `<GraficoTradingView simbolo="XAUUSD" />` · Entonces:
  - la configuración tiene `symbol = 'OANDA:XAUUSD'`, `locale = 'es'` y `timezone = 'America/Santiago'`;
  - el HTML trae un enlace `href="https://www.tradingview.com/"` con `rel` que contiene `noopener` y el texto
    «Gráfico de TradingView» (atribución, S7);
  - el archivo carga `https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js`.
  Y `VistaTarjetaSenal` con el activo `ndx` (`instrumento_vivo = null`) no trae ese enlace ni el contenedor del widget.
  · **Verifica:** `apps/dashboard/components/radar/grafico-tradingview.test.tsx` › «C12 · Advanced Chart con OANDA y atribución»

*Lista en vivo, historial y Realtime*
- **C13** · Dado `activas = []` y `historial = [Señal R]` · Cuando se pinta `VistaSenalesEnVivo` · Entonces:
  - el texto contiene «No hay señales activas.» (S5);
  - bajo el título «Historial de hoy» hay una línea «07:00 · NASDAQ 100 · corto · rechazada · cluster_lleno»;
  - con `historial = []`, en su lugar dice «Hoy no hay otras señales.» (S5).
  · **Verifica:** `apps/dashboard/components/radar/senales-en-vivo.test.tsx` › «C13 · historial de hoy con motivo»
- **C14** · Dado `estado = { activas: [Señal A], historial: [] }` e `inicio = '2026-03-04T03:00:00.000Z'` · Cuando se
  aplica `aplicarCambio(estado, evento, inicio)` · Entonces:
  - **(a)** un INSERT de una señal `nueva` de `ndx` con `creado_en` posterior a la de A la pone primera en `activas`,
    sin tocar A;
  - **(b)** un UPDATE de A con `explicacion` con 5 líneas deja A en `activas` con esa `explicacion`;
  - **(c)** un UPDATE de A a `estado = 'vencida'` la saca de `activas`, pero no la pasa a `historial`, porque su
    `creado_en` es anterior a `inicio`;
  - **(d)** un INSERT de la Señal R la agrega a `historial` y no a `activas`;
  - **(e)** el mismo INSERT dos veces deja una sola fila;
  - **(f)** un DELETE no cambia nada.
  La función no muta el estado de entrada.
  · **Verifica:** `apps/dashboard/lib/radar/senales.test.ts` › «C14 · la fila aparece sin recargar»
- **C15** · Dado un cliente doble con `channel`, `on`, `subscribe` y `removeChannel` · Cuando se llama
  `suscribirSenales(cliente, alCambiar, alFallar)` y después la función que devuelve · Entonces:
  - `channel` se llama una vez, con segundo argumento `{ config: { private: true } }`;
  - `on` se llama con `'postgres_changes'` y `{ event: '*', schema: 'public', table: 'senales' }`;
  - el callback de `on` llama a `alCambiar` con el evento recibido;
  - `subscribe` se llama una vez;
  - si el callback de `subscribe` recibe `'CHANNEL_ERROR'` o `'TIMED_OUT'`, se llama `alFallar` (con `'SUBSCRIBED'`, no);
  - la función devuelta llama `removeChannel` con el canal.
  · **Verifica:** `apps/dashboard/lib/radar/senales.test.ts` › «C15 · canal privado de senales»
- **C16** · Dado `VistaSenalesEnVivo` con `activas = [Señal A]` · Cuando se pinta con `falloRealtime = true` · Entonces
  trae `role="alert"` con el mensaje canónico literal y sigue mostrando la tarjeta de A. Con `falloRealtime = false`, no
  trae `role="alert"`. Y `senales-en-vivo.tsx` empieza con `'use client'`, llama a `suscribirSenales` y a
  `crearClienteNavegador`, y usa `aplicarCambio`.
  · **Verifica:** `senales-en-vivo.test.tsx` › «C16 · Realtime caído muestra el canónico»

*Server Action (`app/radar/acciones.test.ts`, con `crearClienteServidor` y `revalidatePath` simulados)*
- **C17** · Dado un cliente doble cuyo `rpc` devuelve `{ data: null, error: null }` · Cuando se llama `decidirSenal`:
  - con `senal_id` = id de A, `decision = 'ejecutada'` y `precio_real = '4090.25'` · Entonces `rpc` se llama una sola vez
    con `('decidir_senal', { senal_id: <id de A>, decision: 'ejecutada', precio_real: 4090.25, motivo: null })`,
    `revalidatePath` se llama con `'/radar'` y el resultado es `{ estado: 'ok', decision: 'ejecutada' }`;
  - con `decision = 'ignorada'` y `motivo = '  Llegué tarde a la ventana  '` · Entonces `rpc` recibe `{ senal_id: <id de A>,
    decision: 'ignorada', precio_real: null, motivo: 'Llegué tarde a la ventana' }` y el resultado es
    `{ estado: 'ok', decision: 'ignorada' }`.
  El cliente doble no tiene `from`, así que cualquier `update`, `insert` o `delete` directo falla la prueba.
  · **Verifica:** `apps/dashboard/app/radar/acciones.test.ts` › «C17 · Ejecuté e Ignoré llaman a decidir_senal»
- **C18** · Dado el mismo cliente doble · Cuando `decidirSenal` recibe cada uno de estos casos ·
  Entonces el resultado es `{ estado: 'error', mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos
  segundos.' }`, sin `senal_vencida`, `limite_posiciones` ni texto de Postgres, y `revalidatePath` no se llama.
  Casos que llaman a la RPC:
  - `rpc` devuelve `{ error: { message: 'senal_vencida' } }`;
  - `rpc` devuelve `{ error: { message: 'limite_posiciones' } }`;
  - `rpc` lanza;
  - `crearClienteServidor` lanza.
  Casos que no llaman a la RPC:
  - `precio_real` vacío, `'abc'` o `'0'` con `ejecutada`;
  - `motivo` vacío o de solo espacios con `ignorada`;
  - `decision = 'cerrada'`;
  - `senal_id = 'no-es-uuid'`.
  · **Verifica:** `acciones.test.ts` › «C18 · cualquier fallo da el mensaje canónico»

*Formato y cliente de navegador*
- **C19** · Dado `lib/formato.ts` · Cuando se llaman las funciones nuevas · Entonces:
  - `decimalesPrecio([4088.5, 4021, 4223.5])` es `1` y `decimalesPrecio([1.105, 1.09, 1.135])` es `3`;
  - `decimalesPrecio([1.123456, 1, 1])` es `5` y `decimalesPrecio([4000, 4100, 4300])` es `1`;
  - `precio(4021, 1)` es «4.021,0» y `precio(1.09, 3)` es «1,090»;
  - `horaDeNuevaYork('2026-03-04T22:00:00Z')` es «17:00» y `horaDeNuevaYork('2026-07-01T21:00:00Z')` es «17:00»;
  - `horaDeNuevaYork(null)` y `precio(null, 2)` son «—»;
  - los casos que ya existían en `formato.test.ts` siguen pasando sin cambios.
  · **Verifica:** `apps/dashboard/lib/formato.test.ts` › «C19 · precios y hora de Nueva York»
- **C20** · Dado `@supabase/ssr` simulado · Cuando se llama `crearClienteNavegador('https://ejemplo.invalid',
  'clave-publica-de-prueba')` · Entonces `createBrowserClient` se llama una vez con esos dos argumentos. Y
  `configuracionPublica()`:
  - con las dos variables definidas devuelve `{ url: 'https://ejemplo.invalid', clave: 'clave-publica-de-prueba' }`;
  - sin `SUPABASE_URL` o sin `SUPABASE_PUBLISHABLE_KEY`, lanza.
  `navegador.ts` y `servidor.ts` no contienen `SUPABASE_SECRET_KEY`, `service_role` ni `NEXT_PUBLIC_`.
  · **Verifica:** `apps/dashboard/lib/supabase/navegador.test.ts` › «C20 · cliente de navegador con la publishable» y
  `apps/dashboard/lib/supabase/servidor.test.ts` › «C20 · configuracionPublica»

*Innegociables (`app/radar/page.test.tsx`, leyendo los archivos)*
- **C21** · Dado los archivos de `apps/dashboard` que crea esta spec (los de §4 que no son test) · Cuando se leen ·
  Entonces:
  - ninguno contiene `@radix-ui`, `asChild`, un hex (`#[0-9A-Fa-f]{3,8}\b`), `SUPABASE_SECRET_KEY` ni `service_role`;
  - ninguno contiene `.update(`, `.insert(`, `.upsert(` ni `.delete(`;
  - `.rpc(` aparece solo en `app/radar/acciones.ts` y solo con `'decidir_senal'`;
  - `app/radar/page.tsx`, `app/radar/layout.tsx` y `components/radar/navegacion-radar.tsx` no contienen `'use client'`.
  Y `git diff --name-only origin/dev...HEAD -- 'apps/dashboard/package.json' 'pnpm-lock.yaml' 'apps/dashboard/next.config.ts' ':(exclude).fabrica'`
  no imprime nada.
  · **Verifica:** `apps/dashboard/app/radar/page.test.tsx` › «C21 · sin Radix, sin escrituras directas, sin secretos», y
  ese comando tras construir.

## 6. Riesgos y supuestos
- **Riesgo · datos:** la pantalla no escribe en la base salvo por `rpc('decidir_senal')`. La transición y la posición las
  crea la RPC de RF-25 en `iapro-dev` cuando Sergio la usa; ningún test toca un proyecto remoto (mocks, RT-08). No toca
  el orquestador.
- **Riesgo · seguridad:**
  - la clave `publishable` viaja al navegador por props; es pública por diseño (skill `plataforma-datos`) y la RLS de
    RF-20 limita la lectura a dueño y lector;
  - la `secret` y el service role no se usan en ningún archivo de esta RF (C20, C21);
  - el script del widget es de TradingView (tercero en el navegador), como pide Spec §4.4.
- **Nivel esperado: bajo** para lo de esta RF: todo está en `apps/dashboard/**` (componentes, `lib`, Server Action, sin
  `app/api/**`), fuera de `proxy.ts` y de `riesgo.reglas_proyecto`. Lo subiría a **medio** pasar de 400 líneas de código
  sin contar tests (`frenos.limite_lineas_riesgo`); es probable con esta RF y sus hermanas del bloque 8. Lo subiría a
  **alto** tocar `package.json`, `pnpm-lock.yaml`, `next.config.ts` o `proxy.ts`. La tanda entera ya es **alta** por
  `supabase/migrations/**`, `pine/**` y `supabase/functions/ingest/**`: la mergea Sergio.
- **Riesgo · dependencia de bloques:**
  - C6 importa `plantillaSenal` de `scripts/n8n/plantillas.ts` (RF-29, bloque 4): si ese bloque queda PARCIAL, C6 no se
    puede construir;
  - el import cruza de `apps/dashboard` a `scripts/n8n`, y el `build` del gate dirá si Next lo empaqueta (Turbopack toma
    como raíz la del monorepo);
  - si no lo empaqueta, es un pendiente para INT-1 o para Sergio, no un permiso para copiar la plantilla.
- **Riesgo · dos implementaciones del formato de precio:** `precio`/`decimalesPrecio` siguen la regla de RF-29 S9, que
  `plantillas.ts` implementa por su lado. INT-1 puede comparar las dos salidas con los mismos números (P3).
- **S1 · Activo en la cabecera:** `activos.nombre` en mayúsculas («ORO (XAU/USD)»), igual que la plantilla 🟢 de RF-29
  (S9, P1 de esa spec). §8.3 muestra «ORO». Fuente: `01-spec-RF-29.md` S9 · `supabase/seed.sql:15`.
- **S2 · Tamaño sin unidad:** «6 pasos (0,6)», sin «oz», porque `activos` no tiene `paso_unidad` (Spec §6.2;
  `01-spec-RF-29.md` P3). Las unidades son `pasos × paso` con los decimales de `paso`. Sin `paso`, solo «6 pasos».
- **S3 · Claves de `validaciones`:** cada elemento trae el nombre de la validación y su `resultado`. Los ejemplos usan
  `nombre` y `resultado`; las claves reales son las del tipo que exporta `packages/radar-core/src/radar/detectar.ts`
  (RF-23, bloque 2, ya construido cuando llega el bloque 8), y los tests se alinean a ese tipo. El nombre se muestra tal
  cual (`mismo_activo`) y el resultado con `_` cambiado por espacio. Fuente: `01-spec-RF-23.md` C1, C3, C4 (P4).
- **S4 · «Vencida» = el estado:** la pantalla oculta los botones solo con `estado = 'vencida'`. Una señal con `vence_en`
  pasado pero sin cron todavía (≤ 15 min) muestra botones; si Sergio la decide, la RPC responde `senal_vencida`
  (RF-25 C8) y la pantalla muestra el canónico. Así no hay una regla de negocio en el componente (skill
  `reglas-proyecto` §Cero lógica de negocio).
- **S5 · Textos que la Spec no trae literales** (P1), tomados de las palabras de §8.3 y de RN-41:
  - toasts de éxito: «Registramos la señal como ejecutada.» y «Registramos la señal como ignorada.»;
  - estados vacíos: «No hay señales activas.» y «Hoy no hay otras señales.»;
  - títulos: «Explicación» e «Historial de hoy»;
  - rótulos de campos: «Precio real» y «Motivo» (§8.3: «Ejecuté (precio real) · Ignoré (motivo)»);
  - casillas: «Activo», «Dirección», «Tamaño», «Stop puesto» y «Objetivo puesto» (RN-41).
  Los botones dicen «Ejecuté» e «Ignoré» y el gerundio es «Guardando…» (literales de RF-32 y §8.3).
- **S6 · Cliente de navegador sin `NEXT_PUBLIC_*`:** la página lee `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (las que
  ya usa el servidor) y se las pasa al componente cliente. Así no se agregan variables en Vercel ni en Doppler. Fuente:
  skill `plataforma-datos` («nada sensible en `NEXT_PUBLIC_*` salvo la URL y la publishable key») y
  `lib/supabase/servidor.ts`.
- **S7 · Atribución del widget:** un enlace a `https://www.tradingview.com/` con «Gráfico de TradingView». §4.4 y §7.2
  piden «con su atribución» sin el texto (P1). Intervalo y estilo del gráfico los elige el constructor; los criterios no
  los fijan.
- **S8 · «Hoy»:** el día calendario de Chile (`America/Santiago`) de la hora del servidor al pintar. Las señales activas
  se muestran aunque sean de ayer: la del viernes vale hasta el lunes (RN-37).
- **S9 · Una tarjeta por señal activa:** §8.3 dice «señal activa» en singular, pero puede haber más de una a la vez
  (una por activo de las combinaciones activas, §4.1). Se pinta una tarjeta por cada una, la más nueva primero.
- **S10 · Layout y menú compartidos:** este SÍ crea `app/radar/layout.tsx` y `components/radar/navegacion-radar.tsx`
  para las seis pantallas del bloque 8. Las specs de RF-33 a RF-36 los usan y no los rehacen. Fuente: Spec §4.4 (ruta
  base y pantallas) y `app/backtest/layout.tsx` (mismo patrón en IF-01).

## 7. Preguntas abiertas
- P1 · ¿Confirmas los textos de S5 y S7 que §8.3 no trae literales? Son los toasts de éxito, los estados vacíos, los
  títulos, los rótulos de los campos y de la checklist y la atribución del widget. Se construyen así y cada uno se cambia
  en una línea · **Bloquea:** no · **Se resuelve con:** Spec §8.3 (agregar los literales) o respuesta de Sergio en el issue.
- P2 · ¿Un usuario `lector` ve los botones «Ejecuté» e «Ignoré»? Hoy se muestran y la RPC lo rechaza con el canónico
  (RF-25 C10) · **Bloquea:** no · **Se resuelve con:** Spec §8.3 o §6.1 (qué ve cada rol en IF-02); INT-1 lo prueba en
  la clase «permisos».
- P3 · ¿Se exporta de `scripts/n8n/plantillas.ts` el formato de precios para que la pantalla no lo repita? · **Bloquea:**
  no · **Se resuelve con:** la spec INT-1 de esta tanda (comparar ambas salidas) o un pedido aparte.
- P4 · ¿Qué nombre legible lleva cada validación en pantalla («mismo_activo», «veto_macro»…)? Hoy se muestra la clave ·
  **Bloquea:** no · **Se resuelve con:** Spec §5.7 (nombres de RN-34..RN-39) y `01-spec-RF-23.md` S3.

## 8. Fuera de la Spec
- La checklist de RN-41 es «local, de ensayo» (§8.3): la Spec no dice que bloquee «Ejecuté» ni que se guarde. Tampoco
  hay en la pantalla un aviso de la ventana 21:05–21:40 ni de la anti-persecución (`perdida_por_reapertura`): RF-32 no lo
  pide y RF-25 lo deja fuera (su §8).
- `incoherencias[]` de la explicación de Claude: RF-27 no la muestra ni avisa (su NO y su §8), y §8.3 no la nombra.
- Mensajes distintos por cada error de la RPC (`senal_vencida`, `limite_posiciones`): la Spec solo da el canónico.
- «Mover stop», «Cerré» y el widget en Posiciones son de RF-33 (§8.3 fila «Posiciones»).

---

<!-- 01-spec-RF-33.md -->
# Spec · tarea 132 · RF-33 · IF-02 · Posiciones (`/radar/posiciones`)

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 (IF-02: señales, posiciones, journal, sistema, parámetros)

## 1. Objetivo
Sergio (rol `dueno`) y el lector ven en `/radar/posiciones` sus posiciones abiertas: precios, días, R flotante y la
última regla del guardián, más una barra de riesgo abierto contra el 3 %, el apalancamiento efectivo y el margen libre.
El riesgo abierto, el nocional y el margen los calcula Postgres en la vista `riesgo_abierto`, con el stop actual (BE aporta
0). La pantalla solo los muestra. Al cerrar en el broker, Sergio registra el cierre con «Cerré», que llama a la RPC
`cerrar_posicion` (RF-26).

## 2. Contexto (fuentes)
- **RF-33** (Spec §4.3): Posiciones (`/radar/posiciones`). Abiertas con riesgo abierto, apalancamiento efectivo, margen,
  días y última evaluación del guardián; «Cerré» por RPC. Listo cuando: «El riesgo abierto suma con el stop actual (BE
  aporta 0)». El mapa no marca ⚠ en RF-33.
- **Spec §8.3**, fila Posiciones:
  - tabla con activo, lado, entrada, stop actual, objetivo, pasos, días, R flotante, financiación acumulada en R y última
    regla del guardián;
  - barra de riesgo abierto / 3 %, apalancamiento efectivo y margen libre;
  - datos: `posiciones`, `riesgo_abierto`, `evaluaciones_guardian`;
  - acciones: «Cerré» (precio, motivo, swap, captura) · «Mover stop» (solo a favor). «Mover stop» no entra (§3 NO, P1).
- **Spec §8.3**, ejemplo 🟠: «Regla: 15 días sin tocar +1R» (texto de la regla `t15`).
- **Spec §4.4**: el widget gratuito «Advanced Chart» de TradingView con el símbolo `OANDA:<símbolo>` va en Señales y en
  Posiciones, con su atribución.
- **RN-04** (Spec §5.1): riesgo abierto con el stop actual, BE aporta 0; riesgo abierto + 1 % ≤ 3 %; margen usado ≤ 30 %
  del capital; nocional total ≤ 3×.
- **Spec §6.3**:
  - `posiciones`: estados `abierta, breakeven, reducida, cerrada`; columnas `entrada_real`, `stop_actual`, `objetivo`,
    `pasos`, `abierta_en`, `resultado_usd`; motivos `{stop, tp, be, trail, t15, t25, ema50, gap, manual}`;
  - `evaluaciones_guardian`: `posicion_id`, `dia`, `datos jsonb`, `regla`, `accion`;
  - fila «Vistas»: `riesgo_abierto` (con el stop actual).
- **Spec §6.2**: `activos` con `valor_por_paso`, `margen_pct` e `instrumento_vivo` (`supabase/migrations/0002_backtest.sql`,
  líneas 22, 26 y 28).
- **Spec §8.1**: Regla D, mensaje canónico, paleta, español con tildes, Server Component por defecto, sin Radix ni `asChild`.
  **RNF-07**: la base en UTC. **RNF-10**: el semáforo con texto.
- **Spec §1.5** reglas 4 y 10: el sistema avisa y nunca opera; la UI solo muestra y captura. **D-06** (Spec §15): mientras
  no se decida la fuente, el dólar observado se ingresa a mano al cerrar.
- **Specs hermanas de esta tanda.** Lo que dejan a RF-33 entra aquí, en §3 SÍ:
  - `01-spec-RF-20.md` §3 NO: la vista `riesgo_abierto` (→ RF-33). RF-20 crea las tablas en `0012`. Las tablas dan solo
    `SELECT` a `authenticated`, con `es_lector()`.
  - `01-spec-RF-24.md` §3 NO: la lectura de `evaluaciones_guardian` en `/radar/posiciones` (→ RF-33). Su C9 fija que
    `datos` trae `dias` y `r_flotante`.
  - `01-spec-RF-26.md` §3 NO: el botón «Cerré», el formulario, la Regla D y el mensaje canónico (→ RF-33). Su firma es
    `cerrar_posicion(posicion_id uuid, precio numeric, motivo text, swap_usd numeric, captura_url text, dolar_observado
    numeric default null)`. Solo cierra el dueño (su C12). El swap es positivo cuando se pagó (su S9 y su P4).
  - `01-spec-RF-29.md` P2: la financiación acumulada en R «se resuelve con la spec de RF-33 o INT-1» (ver S7 y P2).
  - `01-spec-RF-23.md` S4 y S6: capital = `parametros` vigente → `contenido.capital.base_usd` (capital cerrado, como
    `crearEscalera`). Riesgo de cada posición abierta = máx(0, signo × (`entrada_real` − `stop_actual`)) × `pasos` ×
    `valor_por_paso`, en % del capital.
- **Código medido (FA-48):**
  - No existe `apps/dashboard/app/radar/` ni ningún componente o lib del radar. Ninguna migración crea vistas.
  - `apps/dashboard/components/ui/` tiene `alert`, `badge`, `button`, `card`, `input`, `sonner` y `table`. No hay diálogo
    ni `select`, y `@base-ui/react` no está en `apps/dashboard/package.json`.
  - Patrones a reutilizar:
    - `lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion`, `RUTA_ENTRAR`);
    - `lib/utils.ts` (`MENSAJE_ERROR`, `cn`);
    - `lib/formato.ts` (`numero`, `porcentaje`, `SIN_DATO`);
    - la Server Action con `useActionState` y la vista sin estado de `app/entrar/` (`acciones.ts`, `formulario-entrar.tsx`
      y sus tests);
    - las pruebas de página con `renderToStaticMarkup` (`app/backtest/combinaciones/page.test.tsx`).
  - Nocional = `pasos × valor_por_paso × precio` y margen = nocional × `margen_pct` ÷ 100 (`packages/radar-core/src/motor/
    tamano.ts:44-45`, `portafolio.ts:79-81`).
  - `riesgo_abierto_max_pct: 3` está en `packages/backtest/config/params.yaml:37`, bajo `portafolio`.
- **Skills de proyecto:**
  - `plataforma-datos`: vista con RLS de las tablas (`security_invoker`), pgTAP, migración nueva sin editar las anteriores;
  - `stack-app`: Server Components, tests co-ubicados, sin dependencias nuevas, sin Radix;
  - `reglas-proyecto`: cero lógica de negocio en la UI, Regla D, mensaje canónico.
- Pedido: sin adjuntos. El issue pide construir IF-02 «directo desde la Spec §8.1 y §8.3, sin v0» (D-12).

## 3. Alcance
**SÍ**
- **Migración nueva.** Dos vistas, `public.riesgo_abierto` y `public.riesgo_abierto_total`, con `security_invoker = true`:
  - `authenticated` tiene solo `SELECT`; `anon`, ningún permiso;
  - la migración no crea funciones ni toca tablas ni otras migraciones.
- **`riesgo_abierto`.** Una fila por cada posición `abierta`, `breakeven` o `reducida`:
  - de la posición: `posicion_id`, `activo_id`, `lado`, `estado`, `entrada_real`, `stop_actual`, `objetivo`, `pasos` y
    `abierta_en`;
  - del activo: `activo_nombre` e `instrumento_vivo`;
  - de su combinación (por `senales.combinacion_id`): `timeframe`;
  - `dias` = fecha UTC de hoy − fecha UTC de `abierta_en` (S3);
  - `riesgo_usd` = máx(0, signo × (`entrada_real` − `stop_actual`)) × `pasos` × `valor_por_paso`, con signo +1 en largo y
    −1 en corto (RN-04: BE aporta 0, S1);
  - `riesgo_pct` = `riesgo_usd` ÷ capital × 100 (S2);
  - `nocional_usd` = `pasos` × `valor_por_paso` × `entrada_real`;
  - `margen_usd` = `nocional_usd` × `activos.margen_pct` ÷ 100 (S4);
  - de la última fila de `evaluaciones_guardian` de la posición (la de mayor `dia`): `ultima_regla`, `ultima_accion`,
    `ultimo_dia` y `r_flotante` = `(datos ->> 'r_flotante')::numeric`. Sin evaluación, las cuatro van en `null`.
- **`riesgo_abierto_total`.** Siempre exactamente una fila, también sin posiciones:
  - `posiciones_abiertas`, `riesgo_abierto_usd` (suma de `riesgo_usd`), `capital_usd`, `riesgo_abierto_pct`;
  - `limite_pct` = `parametros` vigente → `contenido.portafolio.riesgo_abierto_max_pct`;
  - `nocional_usd`, `apalancamiento_x` = `nocional_usd` ÷ capital, `margen_usado_usd`, `margen_libre_usd` = capital −
    `margen_usado_usd` y `margen_libre_pct`;
  - capital = `contenido.capital.base_usd` de la fila vigente de `parametros` + la suma de `resultado_usd` de las
    posiciones `cerrada` (S2). Sin `parametros` vigente, el capital y todo lo que se divide por él quedan en `null`.
- **Lectura del servidor.** `apps/dashboard/lib/radar/posiciones.ts` con `leerPosiciones()`:
  - lee las dos vistas con el cliente de la sesión (clave `publishable`, RLS);
  - ordena las filas por `abierta_en` ascendente;
  - devuelve `{ ok: false }` ante cualquier error, sin el detalle.
- **Textos y motivos.** En el mismo archivo, los textos de la regla del guardián (S5) y la lista de motivos de cierre con
  su rótulo (S6). No calcula ningún número.
- **Página `/radar/posiciones`.** Server Component que exige sesión (sin sesión → `/entrar`). Pinta:
  - la barra de riesgo abierto contra el límite, el apalancamiento efectivo y el margen libre;
  - la tabla, con las columnas de §8.3 y sus valores con formato `es-CL`;
  - por fila, el formulario «Cerré» y el gráfico de TradingView;
  - sin posiciones, el texto «No tienes posiciones abiertas.»;
  - si la lectura falla, solo el mensaje canónico en un `Alert` destructivo.
- **Financiación acumulada en R.** La columna «Financiación (R)» se muestra con «—» (S7, P2).
- **«Cerré».** Por cada fila, un `<details>` cuyo `<summary>` dice «Cerré»:
  - adentro, el formulario con precio de cierre, motivo, swap (USD), captura (enlace) y dólar observado (CLP, opcional, S8);
  - lo envía una Server Action que llama `rpc('cerrar_posicion', …)` con los seis argumentos;
  - si sale bien, revalida `/radar/posiciones` y avisa por toast;
  - si falla, devuelve el mensaje canónico.
- **Regla D en el envío.** En vuelo, el botón queda deshabilitado con `Loader2` y «Guardando…», y los campos también
  quedan deshabilitados. El resultado va por toast sonner y, si falla, también por un `Alert` destructivo.
- **Gráfico de TradingView.** Un componente con el widget «Advanced Chart» y su atribución:
  - símbolo `OANDA:<instrumento_vivo>`;
  - intervalo según el `timeframe` de la combinación (S9);
  - zona horaria `America/Santiago`.
- **Tests co-ubicados** (Vitest y pgTAP) de todo lo anterior.

**NO**
- **«Mover stop» y la RPC `mover_stop()`.** Ninguna spec de la tanda los tiene en su SÍ: RF-20 §3 NO y §8, RF-24, RF-25 y
  RF-26 los excluyen. Además, la Spec deja dos decisiones de producto abiertas:
  - §6.3 dice que el stop «solo baja (largo) o sube (corto)», al revés de «solo a favor» (§1.5 regla 8, §8.3, §6.4);
  - la tabla `violaciones` no está definida en §6.3.

  Es la P1, para Sergio. No se construye ninguna parte de «Mover stop», ni un botón deshabilitado.
- **La RPC `cerrar_posicion`, su cálculo y sus validaciones** (→ #132 · RF-26, bloque 1 · Spec §4.3). Esta RF solo la llama.
- **Crear o cambiar tablas, columnas, RLS o Realtime** (→ #132 · RF-20, bloque 1 · Spec §6.3). También quedan fuera tocar
  las migraciones `0001`…`0020` y `supabase/seed.sql`.
- **Escribir en `evaluaciones_guardian`** o calcular el R flotante (→ #132 · RF-24, bloque 3 · Spec §4.3). Aquí solo se
  lee `datos.r_flotante`.
- **Calcular la financiación acumulada** con `financiacion.ts` o con una copia en SQL: `activos` no guarda la clase del
  instrumento (S7, P2). Tampoco se agrega `radar-core` como dependencia del dashboard.
- **Realtime en esta pantalla.** RF-33 no lo pide y §8.3 lo nombra solo para Señales.
- **Ocultar «Cerré» al lector** o cualquier `if` por rol en la pantalla. La RPC rechaza al lector y la pantalla muestra el
  mensaje canónico (S10, P3).
- **El layout, el menú y la navegación comunes de `/radar/**`.** RF-33 y §8.3 no los piden para Posiciones. La página exige
  su propia sesión.
- **Otras pantallas IF-02**: Señales, Journal, Sistema y Parámetros (RF-32, RF-34, RF-35 y RF-36 de esta tanda, sin spec
  todavía; RF-33 no los pide).
- **Sentry en el dashboard** (lo pide RF-37 · Spec §4.3, sin spec todavía; RF-33 no lo pide).
- **Subir la captura a Storage.** El campo es un enlace (`captura_url`, Spec §6.4).
- **Componentes nuevos de `components/ui/`**, `@base-ui/react` u otra dependencia, `tailwind.config.*` y colores hex sueltos.
- **Cambiar** `lib/supabase/servidor.ts`, `lib/formato.ts`, `lib/utils.ts`, `app/layout.tsx`, `next.config.ts` o las
  pantallas de `/backtest`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0021_radar_riesgo_abierto.sql` | crear | vistas `riesgo_abierto` y `riesgo_abierto_total`, `security_invoker`, permisos (número: S11) |
| `supabase/tests/0021_radar_riesgo_abierto.test.sql` | crear | pgTAP de C1–C6 |
| `apps/dashboard/lib/radar/posiciones.ts` | crear | `leerPosiciones()`, tipos de las dos vistas, `TEXTO_REGLA`, `MOTIVOS_CIERRE` |
| `apps/dashboard/lib/radar/posiciones.test.ts` | crear | C7, C8 |
| `apps/dashboard/app/radar/posiciones/page.tsx` | crear | Server Component: sesión, lectura, barra, tabla, «Cerré» y gráfico por fila |
| `apps/dashboard/app/radar/posiciones/page.test.tsx` | crear | C9–C13, C21 |
| `apps/dashboard/app/radar/posiciones/acciones.ts` | crear | Server Action `cerrarPosicion` → `rpc('cerrar_posicion', …)` |
| `apps/dashboard/app/radar/posiciones/acciones.test.ts` | crear | C14–C16 |
| `apps/dashboard/components/radar/tabla-posiciones.tsx` | crear | vista de la barra y la tabla (sin estado, sin `"use client"`) |
| `apps/dashboard/components/radar/formulario-cierre.tsx` | crear | `"use client"`: `VistaFormularioCierre` (sin estado) y `FormularioCierre` (`useActionState`, toast) |
| `apps/dashboard/components/radar/formulario-cierre.test.tsx` | crear | C17, C18 |
| `apps/dashboard/components/radar/grafico-tradingview.tsx` | crear | `"use client"`: `configGrafico()` y el widget con atribución (si RF-32 lo crea antes en el bloque 8, se reutiliza y esta fila pasa a «modificar») |
| `apps/dashboard/components/radar/grafico-tradingview.test.tsx` | crear | C19, C20 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.**
- **pgTAP (C1–C6).** Corren con `pnpm supabase test db` contra la base local, dentro de `begin … rollback`. En la nube de
  la fábrica no hay Docker, así que quedan NO VERIFICABLE en la sesión y los mide el job `pgtap` de
  `.github/workflows/supabase-test.yml` en el PR. Se comparan con tolerancia `1e-6`.
- **Vitest (C7–C21).** Corren con `pnpm --filter dashboard test`, con el cliente de Supabase, `next/headers`,
  `next/navigation` y `next/cache` simulados (`vi.mock`). Sin red.
- **Datos inventados de los pgTAP**, insertados como `postgres`:
  - una fila vigente en `parametros` con `contenido = {"capital":{"base_usd":5000},"portafolio":{"riesgo_abierto_max_pct":3}}`;
  - activos fuera de todo clúster: `pruebaa` (`valor_por_paso 0.1`, `margen_pct 5`, `instrumento_vivo 'XAUUSD'`),
    `pruebab` (`1`, `10`, `'EURUSD'`) y `pruebac` (`0.01`, `5`, `'BTCUSD'`);
  - cada posición con su señal `ejecutada` de una combinación `1d` (la de `pruebac`, `4h`);
  - usuarios `dueno`, `lector` y uno sin fila en `usuarios`, con correos `@ejemplo.invalid`.
- **«Escenario P»** (lo usan C2–C4 y C6):
  - D · `pruebaa` · `cerrada` · `resultado_usd = 1000`. Se inserta primero; el capital queda en 6.000.
  - A · `largo` · `pruebaa` · `abierta` · `entrada_real 2000`, `stop_actual 1970`, `objetivo 2060`, `pasos 10`,
    `abierta_en = now() − 15 días`. Tiene dos evaluaciones: `2026-03-16` (`ninguna`, `ninguna`, `datos
    {"r_flotante":0.1,"dias":14}`) y `2026-03-17` (`t15`, `cerrar`, `datos {"r_flotante":0.2,"dias":15}`).
  - B · `corto` · `pruebab` · `breakeven` · `entrada_real 100`, `stop_actual 100`, `objetivo 80`, `pasos 5`,
    `abierta_en = now() − 3 días`. Sin evaluaciones.
  - C · `largo` · `pruebac` · `reducida` · `entrada_real 5000`, `stop_actual 5050`, `objetivo 5300`, `pasos 100`,
    `abierta_en = now() − 20 días`.

**Criterios:**
- **C1** · Dado la base local con `0021_radar_riesgo_abierto.sql` aplicada · Cuando se leen `pg_class` y los permisos ·
  Entonces:
  - `public.riesgo_abierto` y `public.riesgo_abierto_total` son vistas (`relkind = 'v'`) con `reloptions` que contiene
    `security_invoker=true`;
  - `authenticated` tiene solo `SELECT` en las dos y `anon` no tiene ninguno (`table_privs_are`);
  - `riesgo_abierto` tiene las columnas `posicion_id`, `activo_id`, `activo_nombre`, `instrumento_vivo`, `timeframe`,
    `lado`, `estado`, `entrada_real`, `stop_actual`, `objetivo`, `pasos`, `abierta_en`, `dias`, `riesgo_usd`,
    `riesgo_pct`, `nocional_usd`, `margen_usd`, `ultima_regla`, `ultima_accion`, `ultimo_dia` y `r_flotante`;
  - `riesgo_abierto_total` tiene `posiciones_abiertas`, `riesgo_abierto_usd`, `capital_usd`, `riesgo_abierto_pct`,
    `limite_pct`, `nocional_usd`, `apalancamiento_x`, `margen_usado_usd`, `margen_libre_usd` y `margen_libre_pct`
    (`has_column`).

  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C1 · vistas con security_invoker, columnas y permisos»
- **C2** · Dado el escenario P · Cuando el dueño (`role authenticated`, `sub` = su id) lee `public.riesgo_abierto` ·
  Entonces hay 3 filas (D, cerrada, no sale):
  - A: `riesgo_usd = 30`, `riesgo_pct = 0.5`, `nocional_usd = 2000`, `margen_usd = 100`, `dias = 15`,
    `instrumento_vivo = 'XAUUSD'`, `timeframe = '1d'`, `ultima_regla = 't15'`, `ultima_accion = 'cerrar'`,
    `ultimo_dia = '2026-03-17'`, `r_flotante = 0.2`;
  - B: `riesgo_usd = 0` (stop en BE), `nocional_usd = 500`, `margen_usd = 50`, `dias = 3` y las cuatro columnas del guardián
    en `null`;
  - C: `riesgo_usd = 0` (stop sobre la entrada de un largo), `nocional_usd = 5000`, `margen_usd = 250`, `dias = 20`,
    `timeframe = '4h'`.

  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C2 · riesgo con el stop actual, BE aporta 0»
- **C3** · Dado el escenario P · Cuando, como `postgres`, se pone `stop_actual = 104` y `estado = 'abierta'` en B (un
  corto con el stop sobre la entrada) y el dueño relee las vistas · Entonces:
  - B tiene `riesgo_usd = 20` y `riesgo_pct = 0.333333`;
  - `riesgo_abierto_total` tiene `riesgo_abierto_usd = 50` y `riesgo_abierto_pct = 0.833333`.

  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C3 · un corto suma su riesgo con el stop actual»
- **C4** · Dado el escenario P · Cuando el dueño lee `public.riesgo_abierto_total` · Entonces hay exactamente 1 fila con
  `posiciones_abiertas = 3`, `riesgo_abierto_usd = 30`, `capital_usd = 6000`, `riesgo_abierto_pct = 0.5`,
  `limite_pct = 3`, `nocional_usd = 7500`, `apalancamiento_x = 1.25`, `margen_usado_usd = 400`,
  `margen_libre_usd = 5600` y `margen_libre_pct = 93.333333`.
  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C4 · totales: riesgo abierto, apalancamiento y margen libre»
- **C5** · Dado una base con la fila vigente de `parametros` y sin ninguna posición · Cuando el dueño lee
  `riesgo_abierto_total` · Entonces hay 1 fila con `posiciones_abiertas = 0`, `riesgo_abierto_usd = 0`,
  `riesgo_abierto_pct = 0`, `apalancamiento_x = 0`, `capital_usd = 5000` y `margen_libre_pct = 100`. Si, además, no hay
  ninguna fila vigente en `parametros` · Entonces la fila trae `capital_usd`, `riesgo_abierto_pct`, `limite_pct`,
  `apalancamiento_x`, `margen_libre_usd` y `margen_libre_pct` en `null`.
  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C5 · sin posiciones y sin parámetros vigentes»
- **C6** · Dado el escenario P · Cuando leen las dos vistas el `lector` y el usuario sin fila en `usuarios` (los dos con
  `role authenticated`) y cuando `anon` hace `select` de cada una · Entonces:
  - el lector ve 3 filas en `riesgo_abierto` y `posiciones_abiertas = 3`;
  - el usuario sin fila ve 0 filas en `riesgo_abierto` y `posiciones_abiertas = 0`;
  - `anon` recibe `42501` en las dos.

  · **Verifica:** `supabase/tests/0021_radar_riesgo_abierto.test.sql` › «C6 · las vistas respetan RLS»
- **C7** · Dado el cliente de Supabase simulado, que responde a `riesgo_abierto` con 2 filas y a `riesgo_abierto_total`
  con 1 · Cuando se llama `leerPosiciones()` · Entonces:
  - `from` se llamó con `'riesgo_abierto'` (con `.order('abierta_en', { ascending: true })`) y con
    `'riesgo_abierto_total'`;
  - devuelve `{ ok: true, datos: { posiciones: <las 2 filas>, total: <la fila> } }`;
  - el cliente no recibió `rpc`, `insert`, `update`, `upsert` ni `delete`.

  · **Verifica:** `apps/dashboard/lib/radar/posiciones.test.ts` › «C7 · lee las dos vistas y no escribe»
- **C8** · Dado el cliente simulado · Cuando una de las dos lecturas devuelve `{ error: { message: 'relation "x" does not
  exist' } }`, y aparte cuando `crearClienteServidor` lanza · Entonces `leerPosiciones()` devuelve exactamente
  `{ ok: false }` en los dos casos.
  · **Verifica:** `apps/dashboard/lib/radar/posiciones.test.ts` › «C8 · un error de lectura da ok false sin detalle»
- **C9** · Dado `leerPosiciones()` simulado con las filas A, B y C de C2 y el total de C4, y una sesión con usuario · Cuando
  se pinta la página (`renderToStaticMarkup(await Page())`) · Entonces:
  - el texto contiene «Riesgo abierto: 0,5 % de 3 %», «Apalancamiento efectivo: 1,25×» y «Margen libre: 5.600 USD
    (93,33 %)»;
  - hay un elemento `role="progressbar"` con `aria-valuenow="0.5"` y `aria-valuemax="3"`;
  - la tabla tiene, en este orden, los encabezados «Activo», «Lado», «Entrada», «Stop actual», «Objetivo», «Pasos»,
    «Días», «R flotante», «Financiación (R)» y «Última regla del guardián».

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C9 · barra de riesgo, apalancamiento, margen y encabezados»
- **C10** · Dado lo mismo que en C9 · Cuando se pinta la página · Entonces:
  - la fila de A muestra el `activo_nombre`, «largo», «2.000», «1.970», «2.060», «10», «15», «+0,2R», «—» (financiación)
    y «15 días sin tocar +1R · 17-03-2026»;
  - la fila de B muestra «corto» y «—» en «R flotante» y en «Última regla del guardián»;
  - la página no hace ninguna cuenta: con un `riesgo_abierto_pct` simulado de `2.5` muestra «2,5 %» aunque las filas
    sumen otra cosa.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C10 · filas con formato es-CL y la regla del guardián en texto»
- **C11** · Dado `leerPosiciones()` simulado con `posiciones = []` y el total de C5 · Cuando se pinta la página ·
  Entonces:
  - el texto contiene «No tienes posiciones abiertas.» y «Riesgo abierto: 0 % de 3 %»;
  - no hay ningún `<summary` ni ningún contenedor del gráfico (`tradingview-widget-container`).

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C11 · sin posiciones abiertas»
- **C12** · Dado `leerPosiciones()` simulado con `{ ok: false }` · Cuando se pinta la página · Entonces:
  - aparece un `role="alert"` con «No pudimos completar la acción. Intenta nuevamente en unos segundos.»;
  - no hay `<table` ni `role="progressbar"`.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C12 · error de lectura con el mensaje canónico»
- **C13** · Dado `createServerClient` de `@supabase/ssr` simulado con `auth.getUser` → `{ data: { user: null } }`, y
  `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` con valores inventados en el entorno del test · Cuando se pinta la página ·
  Entonces:
  - lanza `NEXT_REDIRECT:/entrar`;
  - `leerPosiciones` no se llamó.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C13 · sin sesión va a /entrar»
- **C14** · Dado el cliente simulado con `rpc` → `{ data: null, error: null }` y un `FormData` con
  `posicion_id = '11111111-1111-4111-8111-111111111111'`, `precio = '1960'`, `motivo = 'gap'`, `swap_usd = '2,5'`,
  `captura_url = 'https://ejemplo.invalid/captura.png'` y `dolar_observado = '950'` · Cuando se llama
  `cerrarPosicion({ estado: 'inicial' }, formData)` · Entonces:
  - `rpc` se llamó una vez con `'cerrar_posicion'` y `{ posicion_id: '11111111-1111-4111-8111-111111111111', precio: 1960,
    motivo: 'gap', swap_usd: 2.5, captura_url: 'https://ejemplo.invalid/captura.png', dolar_observado: 950 }`;
  - `revalidatePath` se llamó con `'/radar/posiciones'`;
  - devuelve `{ estado: 'ok' }`;
  - con `captura_url = ''` y `dolar_observado = ''`, los dos argumentos van en `null`.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/acciones.test.ts` › «C14 · Cerré llama a cerrar_posicion con los seis argumentos»
- **C15** · Dado el cliente simulado · Cuando `rpc` devuelve `{ error: { message: 'permission denied: no_es_dueno' } }`,
  cuando `rpc` lanza y cuando `crearClienteServidor` lanza · Entonces, en los tres casos:
  - `cerrarPosicion` devuelve `{ estado: 'error', mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos
    segundos.' }`;
  - la respuesta no contiene `permission` ni `no_es_dueno`;
  - `revalidatePath` no se llamó.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/acciones.test.ts` › «C15 · un fallo de la RPC da el mensaje canónico»
- **C16** · Dado el `FormData` de C14 · Cuando se cambia, de a uno, `precio` a `'abc'`, `precio` a `''`, `swap_usd` a `''`
  o `posicion_id` a `'no-es-uuid'` · Entonces:
  - `cerrarPosicion` devuelve el mensaje canónico de C15;
  - `rpc` no se llamó.

  La validación de negocio (precio > 0, motivo de la lista, posición abierta, solo el dueño) es de la RPC (RF-26 C11 y C12).
  · **Verifica:** `apps/dashboard/app/radar/posiciones/acciones.test.ts` › «C16 · datos que no son números no llegan a la RPC»
- **C17** · Dado `VistaFormularioCierre` pintada con `posicionId` A · Cuando `pendiente = true` · Entonces:
  - el botón de envío tiene `disabled`, un `<svg` con `data-icon="inline-start"` y `animate-spin`, y el texto
    «Guardando…»;
  - cada `<input>` y el `<select>` del formulario tienen `disabled`.

  Cuando `pendiente = false` · Entonces:
  - el botón dice «Registrar cierre» y no tiene `disabled`;
  - hay un `input type="hidden" name="posicion_id"` con el id de A;
  - `precio` (`type="number"`, `required`), `swap_usd` (`type="number"`, `required`), `captura_url` (`type="url"`) y
    `dolar_observado` (`type="number"`, sin `required`), con los rótulos «Precio de cierre», «Motivo», «Swap (USD)»,
    «Captura (enlace)» y «Dólar observado (CLP)»;
  - el texto de ayuda dice «Positivo si pagaste el swap; negativo si te lo abonaron.»;
  - el `<select name="motivo">` trae, en este orden, los valores `stop`, `tp`, `be`, `trail`, `t15`, `t25`, `ema50`,
    `gap` y `manual`, con los rótulos de S6.

  Con `estado = { estado: 'error', mensaje: <canónico> }` · Entonces hay un `role="alert"` con ese texto.
  · **Verifica:** `apps/dashboard/components/radar/formulario-cierre.test.tsx` › «C17 · Regla D y campos de Cerré»
- **C18** · Dado `formulario-cierre.tsx` · Cuando se lee su texto · Entonces:
  - empieza con `'use client'`;
  - contiene `useActionState` al menos 1 vez;
  - contiene `toast.success(` con «Registramos el cierre de la posición.» y `toast.error(`;
  - importa `cerrarPosicion` de `app/radar/posiciones/acciones`.

  · **Verifica:** `apps/dashboard/components/radar/formulario-cierre.test.tsx` › «C18 · useActionState y toast»
- **C19** · Dado `configGrafico` · Cuando se llama con `('XAUUSD', '1d')` y con `('BTCUSD', '4h')` · Entonces:
  - devuelve un objeto con `symbol = 'OANDA:XAUUSD'`, `interval = 'D'`, `timezone = 'America/Santiago'` y `locale = 'es'`;
  - con `('BTCUSD', '4h')`, `symbol = 'OANDA:BTCUSD'` e `interval = '240'`.

  · **Verifica:** `apps/dashboard/components/radar/grafico-tradingview.test.tsx` › «C19 · símbolo OANDA y zona de Chile»
- **C20** · Dado el componente del gráfico pintado con `('XAUUSD', '1d')` · Cuando se lee el HTML · Entonces:
  - contiene un elemento con la clase `tradingview-widget-container`;
  - contiene un `<a` con `href` que empieza con `https://www.tradingview.com/` y cuyo texto contiene «TradingView» (la
    atribución);
  - el archivo `grafico-tradingview.tsx` contiene la URL
    `https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js`.

  · **Verifica:** `apps/dashboard/components/radar/grafico-tradingview.test.tsx` › «C20 · widget con atribución»
- **C21** · Dado lo mismo que en C9 · Cuando se pinta la página y se leen los archivos nuevos de `apps/dashboard` de §4
  (sin los tests) · Entonces:
  - hay 3 `<summary` con el texto «Cerré» y 3 contenedores `tradingview-widget-container`, uno por posición;
  - ningún archivo contiene `@radix-ui`, `asChild`, un color `#[0-9A-Fa-f]{6}`, `.from('posiciones')`, `.update(`,
    `.insert(`, `.upsert(`, `.delete(` ni `es_dueno`;
  - el único `.rpc(` está en `acciones.ts`;
  - `page.tsx` y `tabla-posiciones.tsx` no tienen `'use client'`.

  · **Verifica:** `apps/dashboard/app/radar/posiciones/page.test.tsx` › «C21 · un Cerré y un gráfico por fila; sin escrituras ni Radix»

## 6. Riesgos y supuestos
- **Riesgo · datos:**
  - La migración solo crea vistas, sin tablas ni funciones. Al llegar a `dev` se aplica en `iapro-dev` por
    `supabase-deploy.yml`; en prd, al llegar a `main` (prd aún no existe, ADR-004).
  - «Cerré» llama a `cerrar_posicion`, que es irreversible desde la app: no hay RPC para reabrir ni corregir un cierre
    (`01-spec-RF-26.md` §6 y §8). Por eso el formulario va dentro de un `<details>` que hay que abrir y tiene un botón
    aparte «Registrar cierre».
  - Ningún test llama a Supabase, a TradingView ni a un proyecto remoto (RT-08): Vitest con mocks y pgTAP en la base local.
- **Riesgo · seguridad:**
  - Una vista sin `security_invoker` correría con los permisos de su dueño y mostraría las posiciones a un usuario ajeno
    (C1, C6).
  - La Server Action nunca devuelve el texto de Postgres (C15).
  - El widget carga un script de `s3.tradingview.com` en el navegador, como pide Spec §4.4. No recibe datos de la base fuera
    del símbolo.
- **Riesgo · doble fórmula:** `riesgo_usd` repite en SQL la fórmula que RF-23 usa en `detectar` (`01-spec-RF-23.md` S6).
  Si una cambia y la otra no, la pantalla y la validación de RN-04 dirían cosas distintas. INT-1 debería comparar las dos
  con el mismo caso (C2 de esta spec contra el `evaluarPortafolio` de RF-23).
- **Nivel esperado: alto.** Lo sube `supabase/migrations/0021_radar_riesgo_abierto.sql` (`riesgo.reglas_proyecto` y skill
  `plataforma-datos`). Los archivos de `apps/dashboard/` serían bajos (no es `app/api/**`). La tanda ya sale alta y la
  mergea Sergio.
- **S1 · BE y stop a favor aportan 0.** Riesgo = máx(0, signo × (`entrada_real` − `stop_actual`)) × `pasos` ×
  `valor_por_paso`. Un stop en la entrada o del lado de la ganancia no suma riesgo. Es la fórmula de `01-spec-RF-23.md` S6
  y RN-04 («BE aporta 0»). El precio BE de RN-09 (entrada + costos) queda del lado de la ganancia, así que también da 0.
- **S2 · Capital.** `parametros` vigente → `contenido.capital.base_usd` + la suma de `resultado_usd` de las posiciones
  cerradas, como `crearEscalera(...).capitalCerrado()` (`escalera.ts:70` y `:138`) y `01-spec-RF-23.md` S4. Si RF-23 cambia
  de fuente (su P3: `parametros_semana`), esta vista debe seguirla.
- **S3 · Días.** Fecha UTC de hoy − fecha UTC de `abierta_en`, en días calendario: la misma regla que `dias` de
  `cerrar_posicion` (`01-spec-RF-26.md` S10) y que RN-10 («día 15 calendario»).
- **S4 · Nocional y margen.** Se calculan con `entrada_real`, porque no hay un precio vivo en la base fuera del último
  cierre, y es el mismo nocional que dimensionó la orden (`tamano.ts:44-45`). El apalancamiento efectivo = nocional total
  ÷ capital (RN-04 «nocional total ≤ 3×»). Margen libre = capital − margen usado (RN-04 «margen usado ≤ 30 % del capital»).
- **S5 · Texto de la regla del guardián:**
  - `t15` → «15 días sin tocar +1R» (literal de §8.3);
  - `t25` → «Día 25», `ema50` → «Cierre diario contra EMA50», `be` → «BE según la variante aprobada», `gap` → «Stop con
    gap», `ninguna` → «Ninguna»;
  - sin evaluación → «—»;
  - después de la regla va « · » y el `ultimo_dia` como `DD-MM-AAAA`, sin pasar por zona horaria (es una fecha, RNF-07).

  Son las palabras de RN-32, iguales a las de `01-spec-RF-29.md` S10, con mayúscula inicial. Ver P4.
- **S6 · Rótulos de los motivos de cierre:** `stop` «Stop», `tp` «Objetivo», `be` «Breakeven (BE)», `trail` «Trailing»,
  `t15` «Día 15 sin +1R», `t25` «Día 25», `ema50` «Cierre contra EMA50», `gap` «Stop con gap», `manual` «Manual». Los
  valores son los de §6.3. Ver P4.
- **S7 · Financiación acumulada en R.** §8.3 la pide, pero nadie la calcula. El swap real solo llega al cerrar
  (`cerrar_posicion`). Estimarla exige `diasFinanciacion(clase, …)` de radar-core, y `activos` no guarda la clase del
  instrumento (`01-spec-RF-24.md` S7, `01-spec-RF-23.md` S8). Se muestra la columna con «—» para no inventar un número. Ver P2.
- **S8 · Dólar observado.** Es opcional en el formulario y se envía como sexto argumento: D-06 dice que se ingresa a mano
  al cerrar, y `01-spec-RF-26.md` S6 lo agrega a la firma. Vacío → `null`.
- **S9 · Intervalo del gráfico.** `1d` → `D` y `4h` → `240`, que son los códigos de intervalo del widget. Las combinaciones
  activas de E5 son oro 1d, EUR/USD 1d y BTC 4h (issue y Spec §3.6). El widget no recibe precios de la base.
- **S10 · Lector y «Cerré».** La pantalla no decide por rol (skill `reglas-proyecto` §Cero lógica de negocio en la UI). El
  lector ve el formulario, pero la RPC lo rechaza (`01-spec-RF-26.md` C12) y él ve el mensaje canónico. Ver P3.
- **S11 · Número `0021`.** Las anteriores son `0012`–`0017` (RF-20, RF-25, RF-26, RF-22, RF-24 y RF-29), `0020` (RF-27) y
  las que se esperan de los bloques 4 y 5. `supabase-validar.mjs` exige numeración correlativa. Si al construir el bloque 8
  el siguiente número libre es otro (por ejemplo, porque RF-36 toma uno antes), el constructor usa ese número en la
  migración y en el pgTAP. Lo anota en su informe y en los pendientes del PR, con el mismo precedente que
  `01-spec-RF-24.md` S1 y `01-spec-RF-27.md` S10.
- **S12 · Números del formulario.** La Server Action acepta coma o punto decimal (`'2,5'` → `2.5`) y rechaza lo que no es
  número sin llamar a la RPC (C16). La regla de negocio queda en la RPC.

## 7. Preguntas abiertas
- P1 · **«Mover stop» (Spec §8.3) no se construye en esta RF.** Ninguna RF crea `mover_stop()`, y la Spec choca en dos
  puntos:
  - §6.3 dice que el stop «solo baja (largo) o sube (corto)», que es en contra; §1.5 regla 8, §6.4 y §8.3 dicen «solo a
    favor»;
  - «en contra registra violación» apunta a una tabla `violaciones` que §6.3 no define.

  ¿Confirmas «solo a favor» (largo: el stop solo sube; corto: solo baja)? ¿Qué guarda una violación y en qué tabla? Con
  eso, «Mover stop» entra como RF propia o en INT-1.
  · **Bloquea:** no (para el resto de RF-33) · **Se resuelve con:** Spec §6.3 `posiciones`, §6.4 `mover_stop`, §1.5 regla 8;
  `01-spec-RF-20.md` §8.
- P2 · ¿De dónde sale la «financiación acumulada en R» de §8.3 mientras la posición está abierta? Hay dos opciones:
  - (a) estimarla con el modelo del backtest (`financiacion.ts`). Para eso `activos` necesita la clase del instrumento,
    que hoy no tiene;
  - (b) dejar «—» hasta el cierre, cuando se ingresa el swap real.

  Mientras, S7.
  · **Bloquea:** no · **Se resuelve con:** Spec §8.3, §6.2 (`activos`), RN-16; `01-spec-RF-29.md` P2.
- P3 · ¿El lector debe ver el formulario «Cerré»? Hoy lo ve y la base lo rechaza (S10). Si no debe verlo, la Spec tiene que
  decir qué ve el lector en IF-02.
  · **Bloquea:** no · **Se resuelve con:** Spec §6.1 (`usuarios.rol`), §8.3; INT-1 (clase «permisos»).
- P4 · ¿Confirmas los textos que la Spec no trae literales?
  - los de las reglas del guardián (S5) y los de los motivos de cierre (S6);
  - «No tienes posiciones abiertas.», «Registrar cierre» y «Registramos el cierre de la posición.»;
  - la ayuda del swap.

  Cada uno se cambia en una línea.
  · **Bloquea:** no · **Se resuelve con:** Spec §8.3; respuesta de Sergio en el issue.

## 8. Fuera de la Spec
- Corregir o reabrir un cierre mal ingresado: no hay una RPC para eso (`01-spec-RF-26.md` §8).
- Un aviso en la pantalla cuando el riesgo abierto se acerca al límite (por ejemplo, la barra en ámbar). §8.3 pide la barra,
  no un umbral de color: sería una regla nueva.
- Precio vivo para el R flotante entre cierres: la Spec solo da el cierre diario del Pine (RF-30) y no tiene API del
  broker (§7.3).

---

<!-- 01-spec-RF-34.md -->
# Spec · tarea 132 · RF-34 · IF-02 · Journal y métricas (`/radar/journal`, `/radar/metricas`)

Estado: LISTA

- **Interfaz:** IF-02 · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 de la tanda (IF-02: señales, posiciones, journal, sistema, parámetros)

## 1. Objetivo
El dueño y el lector ven en `/radar/journal` cada señal del radar con su estado, motivo, R y costos, filtrable por estado, y
bajan un CSV para el contador (fecha, resultado USD, dólar observado y swap) que Excel en Chile abre con `;` y decimales
con coma. En `/radar/metricas` ven las métricas del mes por combinación y las propuestas de pausa tal como las dejó la
base. Solo lectura: la pantalla no calcula ni decide nada.

## 2. Contexto (fuentes)
- RF-34 (Spec §4.3): «IF-02 · Journal y métricas (`/radar/journal`, `/radar/metricas`): vista `journal` filtrable;
  `metricas_mensuales`; propuestas de pausa; exportación CSV para el contador (fecha, USD, dólar observado, swap)». Listo
  cuando: «El CSV abre en Excel con separador `;` y decimales con coma (Chile)».
- Spec §8.3, fila «Journal y métricas»: zonas «Tabla filtrable (ejecutada / ignorada / rechazada / vencida, motivo, R,
  costos) · métricas del mes por combinación · propuestas de pausa»; datos `journal`, `metricas_mensuales`; acción
  «Exportar CSV (contador)». Spec §4.4 (ruta base `/radar`, entrada con magic link en `/entrar`).
- Spec §7.7: el journal exporta «fecha, resultado USD, dólar observado y swap por operación para el contador». D-06 (Spec
  §15): mientras no se decida la fuente, `dolar_observado` se ingresa a mano al cerrar (puede venir vacío).
- Spec §6.3: vistas `journal` (señales ⋈ posiciones ⋈ notas) y `metricas_mensuales` (materializada; `refresh` el día 1).
  Spec §6.1: `authenticated` lee si es dueño o lector; la UI lee con la clave `publishable` bajo RLS.
- RN-43 de Spec §5.7 (pausa → `propuesta_pausa`; «la aplica Sergio como versión nueva de parámetros»). **⚠ del mapa en
  RN-43** (dos definiciones: E5 en §5.2 y la pausa en §5.7): aquí solo se usa el sentido de §5.7 y solo para mostrar el
  valor que ya calculó la base; RF-34 no evalúa la regla.
- Spec §8.1 (Server Components, `@base-ui/react` sin Radix ni `asChild`, tokens de `@theme`, mensaje canónico, semáforo
  con texto o icono, español con tildes) · RNF-07 (UTC en la base, hora de Chile en pantalla; un dato que es solo fecha
  no inventa hora) · RNF-10 (semáforo con texto o icono) · RNF-12 (español).
- Spec §1.5 regla 7 (toda señal queda en el journal con motivo) y regla 10 (la UI solo muestra y captura).
- Skills `reglas-proyecto` (§Cero lógica de negocio en la UI, §Mensajes), `stack-app` (§Innegociables, §Tests: mocks del
  cliente de Supabase, sin red) y `plataforma-datos` (lectura con `publishable` bajo RLS).
- Specs hermanas de esta tanda: `01-spec-RF-26.md` deja a esta RF «la página del journal, sus filtros y el CSV» (su §3 NO,
  «→ RF-34, bloque 8»), define la vista `public.journal` con `security_invoker = true` y sus columnas (su C14) y fija que
  hay una fila por señal en cualquier estado y que RF-34 filtra (su S8). `01-spec-RF-28.md` está **BLOQUEADA** (decisión
  de producto sobre la regla de pausa) y todavía no fija las columnas de `metricas_mensuales` (ver S6 y P1).
  `01-spec-RF-32.md`, `01-spec-RF-33.md`, `01-spec-RF-35.md` y `01-spec-RF-36.md` aún no existen.
- Código medido (FA-48): no existe `apps/dashboard/app/radar/` ni `apps/dashboard/lib/radar/`. Precedentes que se
  reutilizan: `apps/dashboard/app/backtest/page.tsx` (filtros por la URL con formulario GET, `exigirSesion`, `Alert` con
  `MENSAJE_ERROR`), `apps/dashboard/app/backtest/summary.csv/route.ts` (CSV generado en el servidor bajo la sesión, 307 a
  `/entrar` sin sesión, 500 con el mensaje canónico), `apps/dashboard/lib/formato.ts` (`numero`, `porcentaje`,
  `horaDeChile`, `SIN_DATO`), `apps/dashboard/lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion`,
  `obtenerUsuario`, `RUTA_ENTRAR`), `apps/dashboard/lib/utils.ts` (`MENSAJE_ERROR`), `components/ui/{table,badge,alert,button}.tsx`
  y el token `--color-semaforo-ambar` de `app/globals.css`. El CSV de `summary.csv` usa `,` y punto decimal: no sirve tal
  cual para el contador.
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Página `/radar/journal` (Server Component): exige sesión; lee `journal` con la sesión del usuario (RLS) y muestra una
  tabla con fecha de la señal en hora de Chile, activo, lado, estado (con texto), motivo, R real, costos (USD) y notas,
  de la más nueva a la más vieja.
- Filtro por estado en la URL (`?estado=`), con un formulario GET: los cuatro valores de §8.3 (`ejecutada`, `ignorada`,
  `rechazada`, `vencida`) y «Todas» (sin filtro). Un valor fuera de esos cuatro se ignora.
- Enlace «Exportar CSV para el contador» a `/radar/journal/contador.csv` y enlace «Ver métricas del mes» a `/radar/metricas`.
- Route Handler `GET /radar/journal/contador.csv`: una línea por operación cerrada (filas de `journal` con `cerrada_en`),
  columnas fecha, resultado USD, dólar observado y swap; separador `;`, decimales con coma, sin separador de miles, UTF-8
  con BOM y fin de línea `\r\n` (S2 a S5).
- Página `/radar/metricas` (Server Component): exige sesión; lee `metricas_mensuales` y `combinaciones`; muestra las
  métricas de un mes (el más reciente o el de `?mes=AAAA-MM`) por combinación, con selector de mes, y una sección
  «Propuestas de pausa» con las filas de ese mes que la base marcó con `propuesta_pausa = true`, con texto e icono; enlace
  «Ver journal» a `/radar/journal`.
- Camino de error en las tres rutas: sin sesión → `/entrar`; sin configuración o con error de Supabase → mensaje canónico,
  sin detalle del servicio.
- Funciones puras en `apps/dashboard/lib/radar/journal.ts` y `apps/dashboard/lib/radar/metricas.ts` (filtro, etiquetas,
  CSV, mes), con sus tests.

**NO**
- La vista `journal`, su RLS y sus columnas (→ RF-26 de esta tanda, bloque 1 · Spec §6.3); esta RF no toca
  `supabase/**`.
- La vista `metricas_mensuales`, `refrescar_metricas()`, la regla de pausa RN-43 y el cálculo de `propuesta_pausa`
  (→ RF-28 de esta tanda, bloque 5 · Spec §4.3, §5.7). La UI no recalcula PF, DD ni el mínimo de operaciones.
- Un botón para aplicar una pausa o publicar parámetros: §8.3 no da a esta pantalla otra acción que «Exportar CSV»; la
  versión nueva de parámetros se publica en `/radar/parametros` (RF-36, Spec §8.3 fila «Parámetros»).
- Escribir en la base: ninguna RPC, `insert`, `update`, `upsert` ni `delete` (sin mutación: no aplica Regla D).
- `app/radar/layout.tsx`, el menú de navegación de `/radar/**` y la página `/radar` (Señales, RF-32): RF-34 no los pide;
  las dos páginas exigen la sesión por sí mismas, como `app/backtest/page.tsx`. La navegación entre las pantallas de la
  tanda la prueba el bloque de integración (skill `spec-factory` §Tanda, clase `navegación`).
- Crear o editar notas del journal (`notas_journal`): Spec §8.3 no da esa acción.
- Paginación, filtros por activo, por fecha o por combinación, orden por columna, y columnas extra en el CSV (activo,
  resultado CLP): no los pide la Spec (ver §8).
- Traducir los códigos de `motivo` (p. ej. `cluster_lleno`) a otro texto: se muestran como los guarda la base.
- Tocar `apps/dashboard/lib/formato.ts`, `lib/backtest/**`, `lib/supabase/servidor.ts`, `proxy.ts`, `components/ui/**`,
  `app/globals.css` o `package.json` (sin dependencias nuevas).
- Realtime en estas pantallas (Spec §8.3 lo pide solo en Señales).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `apps/dashboard/lib/radar/journal.ts` | crear | `ESTADOS_FILTRO`, `estadoValido`, `etiquetaEstado`, `etiquetaLado`, `COLUMNAS_JOURNAL`, `fechaDeChile`, `decimalChile`, `csvContador`, `COLUMNAS_CSV_CONTADOR` |
| `apps/dashboard/lib/radar/journal.test.ts` | crear | C7, C8 |
| `apps/dashboard/app/radar/journal/page.tsx` | crear | pantalla Journal |
| `apps/dashboard/app/radar/journal/page.test.tsx` | crear | C1 a C6 |
| `apps/dashboard/app/radar/journal/contador.csv/route.ts` | crear | descarga del CSV del contador |
| `apps/dashboard/app/radar/journal/contador.csv/route.test.ts` | crear | C9, C10 |
| `apps/dashboard/lib/radar/metricas.ts` | crear | `COLUMNAS_METRICAS`, `mesValido`, `mesElegido`, `etiquetaMes`, `etiquetaCombinacion` |
| `apps/dashboard/lib/radar/metricas.test.ts` | crear | C11 |
| `apps/dashboard/app/radar/metricas/page.tsx` | crear | pantalla Métricas y propuestas de pausa |
| `apps/dashboard/app/radar/metricas/page.test.tsx` | crear | C12 a C16 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Sin mutación: no aplica la Regla D (la exportación es un enlace de descarga por GET). Convenciones de los
tests (las de `app/backtest/page.test.tsx` y `summary.csv/route.test.ts`): `@supabase/ssr`, `next/headers` y
`next/navigation` simulados (`redirect` lanza `NEXT_REDIRECT:<ruta>`); `fetch` lanza «red prohibida en tests»;
`SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` con valores de prueba (`https://ejemplo.invalid`); el cliente doble anota
cada `from`, `select`, `eq`, `not`, `order` y responde con filas inventadas; la página se pinta con
`renderToStaticMarkup(await Page({ searchParams: Promise.resolve({...}) }))`. Usuario de prueba con
`id = 00000000-0000-4000-8000-0000000000aa`. `CANONICO` = «No pudimos completar la acción. Intenta nuevamente en unos
segundos.». Filas del journal de prueba (`J1`, `J2`, `J3`):
`J1` = `{ senal_id: '…01', senal_creada_en: '2026-03-02T21:10:00Z', activo_id: 'xauusd', lado: 'largo', estado: 'ejecutada', motivo: null, r_real: -1.45, costo_total_usd: 13.5, notas: ['Nota de la señal', 'Nota de la posición'] }` ·
`J2` = `{ senal_id: '…02', senal_creada_en: '2026-03-03T21:05:00Z', activo_id: 'xauusd', lado: 'corto', estado: 'ignorada', motivo: 'Llegué tarde a la ventana', r_real: null, costo_total_usd: null, notas: [] }` ·
`J3` = `{ senal_id: '…03', senal_creada_en: '2026-03-04T21:05:00Z', activo_id: 'btcusdt', lado: 'largo', estado: 'rechazada', motivo: 'cluster_lleno', r_real: null, costo_total_usd: null, notas: [] }`.

- **C1** · Dado un usuario con sesión y `journal` que responde `[J3, J2, J1]` · Cuando se pinta `/radar/journal` sin
  `estado` · Entonces hay una sola consulta a `from('journal')` con `select` de exactamente `COLUMNAS_JOURNAL` (`senal_id,
  senal_creada_en, activo_id, lado, estado, motivo, r_real, costo_total_usd, notas`), `order('senal_creada_en',
  { ascending: false })` y ningún `eq`; el HTML trae los encabezados «Fecha (hora de Chile)», «Activo», «Lado», «Estado»,
  «Motivo», «R real», «Costos (USD)» y «Notas»; y trae «02-03-2026 18:10» (`horaDeChile` de `J1`), «Ejecutada»,
  «Ignorada», «Rechazada», «Largo», «Corto», «Llegué tarde a la ventana», «cluster_lleno», el texto de `numero(-1.45)`,
  el de `numero(13.5)`, «Nota de la señal», «Nota de la posición» y «—» en el R y los costos de `J2`
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C1 · tabla del journal con estado, motivo, R y costos»
- **C2** · Dado la sesión de C1 · Cuando se pinta con `estado` igual a `ejecutada`, `ignorada`, `rechazada` y `vencida`
  (un render por valor) · Entonces cada consulta a `journal` trae un solo `eq('estado', <valor>)` y el `<select
  name="estado">` del formulario (`method="get"`, `action="/radar/journal"`) tiene ese valor elegido; sus opciones son
  exactamente «Todas» (valor vacío), «Ejecutada», «Ignorada», «Rechazada» y «Vencida»
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C2 · filtro por los cuatro estados de §8.3»
- **C3** · Dado la sesión de C1 · Cuando se pinta con `estado` igual a `nueva`, `abc`, `''` y con `estado` como arreglo
  `['ignorada', 'vencida']` · Entonces en los tres primeros la consulta a `journal` no trae ningún `eq`, y en el último
  trae solo `eq('estado', 'ignorada')` (el primer valor, como `filtrosValidos` de `lib/backtest/corridas.ts`)
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C3 · estado fuera de la lista se ignora»
- **C4** · Dado la sesión de C1 y `journal` que responde `[]` · Cuando se pinta `/radar/journal` · Entonces el HTML trae
  «No hay registros en el journal con ese filtro.» y no trae un elemento `<table`
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C4 · journal vacío»
- **C5** · Dado (a) un cliente sin usuario (`getUser` responde `user: null`), (b) `SUPABASE_URL` sin valor y (c) `journal`
  que responde `error: { message: 'detalle interno', code: '42501' }` · Cuando se pinta `/radar/journal` · Entonces en (a)
  la página lanza `NEXT_REDIRECT:/entrar` sin haber llamado `from('journal')`; en (b) y (c) el HTML trae `CANONICO` dentro
  de un `Alert` destructive y no trae «detalle interno», «42501» ni «SUPABASE»
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C5 · sin sesión a /entrar y error con el mensaje canónico»
- **C6** · Dado la sesión de C1 · Cuando se pinta `/radar/journal` · Entonces el HTML trae un enlace `href="/radar/journal/contador.csv"`
  con el atributo `download` y el texto «Exportar CSV para el contador», y un enlace `href="/radar/metricas"` con el texto
  «Ver métricas del mes»
  · **Verifica:** `apps/dashboard/app/radar/journal/page.test.tsx` › «C6 · enlaces a la exportación y a las métricas»
- **C7** · Dado dos filas `{ cerrada_en: '2026-03-09T02:00:00Z', resultado_usd: -43.5, dolar_observado: 950, swap_usd: 2.5 }`
  y `{ cerrada_en: '2026-07-15T21:30:00Z', resultado_usd: 1234.5, dolar_observado: null, swap_usd: -1.2 }` · Cuando se
  llama `csvContador(filas)` · Entonces devuelve exactamente
  `"\uFEFFFecha;Resultado USD;Dólar observado;Swap USD\r\n08-03-2026;-43,50;950,00;2,50\r\n15-07-2026;1234,50;;-1,20\r\n"`
  (la primera fecha es el día del cierre en Chile, UTC−3 en marzo; la segunda, UTC−4 en julio); cada línea de datos
  calza con `/^\d{2}-\d{2}-\d{4};-?\d+,\d{2};(\d+,\d{2})?;-?\d+,\d{2}$/` (cuatro campos, coma decimal, sin punto ni
  separador de miles); y `csvContador([])` devuelve exactamente `"\uFEFFFecha;Resultado USD;Dólar observado;Swap USD\r\n"`
  · **Verifica:** `apps/dashboard/lib/radar/journal.test.ts` › «C7 · CSV del contador para Excel en Chile»
- **C8** · Dado `decimalChile` y `fechaDeChile` · Cuando se llaman con `0`, `-0.001`, `12`, `0.125`, `null` y con
  `'2026-12-31T23:30:00Z'`, `'2027-01-01T03:30:00Z'`, `null` y `'no-es-fecha'` · Entonces `decimalChile` da `'0,00'`,
  `'0,00'`, `'12,00'`, `'0,13'` y `''`; `fechaDeChile` da `'31-12-2026'`, `'01-01-2027'`, `''` y `''` (UTC−3 en verano de
  Chile) · **Verifica:** `apps/dashboard/lib/radar/journal.test.ts` › «C8 · decimales con coma y fecha de Chile»
- **C9** · Dado un usuario con sesión y `journal` que responde las dos filas de C7 · Cuando se llama `GET(new
  Request('https://ejemplo.invalid/radar/journal/contador.csv'))` · Entonces la consulta es `from('journal')` con
  `select('cerrada_en,resultado_usd,dolar_observado,swap_usd')`, `not('cerrada_en', 'is', null)` y `order('cerrada_en',
  { ascending: true })`; la respuesta es `200` con `Content-Type` `text/csv; charset=utf-8`, `Content-Disposition`
  `attachment; filename="journal-contador.csv"` y `Cache-Control` `no-store`; los tres primeros bytes de `arrayBuffer()`
  son `EF BB BF` (el BOM), y ese `arrayBuffer()` decodificado con `new TextDecoder('utf-8', { ignoreBOM: true })` es
  exactamente `csvContador` de esas filas (`response.text()` quita el BOM: no sirve para comparar)
  · **Verifica:** `apps/dashboard/app/radar/journal/contador.csv/route.test.ts` › «C9 · descarga del CSV del contador»
- **C10** · Dado (a) un cliente sin usuario, (b) `SUPABASE_PUBLISHABLE_KEY` sin valor y (c) `journal` que responde
  `error: { message: 'detalle interno', code: '42501' }` · Cuando se llama `GET` · Entonces (a) responde `307` con
  `Location` que termina en `/entrar` y sin llamar `from('journal')`; (b) y (c) responden `500` con cuerpo exactamente
  `CANONICO`, sin «detalle interno» ni «42501»
  · **Verifica:** `apps/dashboard/app/radar/journal/contador.csv/route.test.ts` › «C10 · CSV sin sesión o con error»
- **C11** · Dado `lib/radar/metricas.ts` · Cuando se llaman `mesValido` con `'2026-10'`, `'2026-13'`, `'2026-1'`, `'abc'`
  y `undefined`; `mesElegido(['2026-11-01', '2026-10-01'], <mes>)` con `'2026-10'`, `'2026-09'` y `undefined`;
  `etiquetaMes('2026-11-01')`; y `etiquetaCombinacion({ estrategia_id: 'E5', activo_id: 'xauusd', timeframe: '1d' })` ·
  Entonces `mesValido` da `'2026-10-01'`, `null`, `null`, `null` y `null`; `mesElegido` da `'2026-10-01'`, `'2026-09-01'`
  y `'2026-11-01'` (sin `mes`, el primero de la lista, que viene del más nuevo al más viejo); `etiquetaMes` da
  «noviembre de 2026» (formateado en UTC: es un dato solo fecha, RNF-07); y `etiquetaCombinacion` da «E5 · xauusd · 1d»
  · **Verifica:** `apps/dashboard/lib/radar/metricas.test.ts` › «C11 · mes elegido y etiquetas»
- **C12** · Dado un usuario con sesión; `combinaciones` que responde `C1 = { id: '…c1', estrategia_id: 'E5', activo_id:
  'xauusd', timeframe: '1d' }` y `C2 = { id: '…c2', estrategia_id: 'E5', activo_id: 'btcusdt', timeframe: '4h' }`; y
  `metricas_mensuales` que responde, en este orden, `M1 = { combinacion_id: '…c1', mes: '2026-11-01', operaciones: 3,
  profit_factor: 1.8, drawdown_max_pct: 2.4, expectativa_r: 0.35, acierto_pct: 66.7, ignoradas_ganadoras: 1,
  salidas_regla_dura_al_objetivo: 0, propuesta_pausa: false, motivo_pausa: null }`, `M2` (de `…c2`, `mes: '2026-11-01'`,
  `operaciones: 2`, las demás métricas `null`, `propuesta_pausa: false`) y `M3` (de `…c1`, `mes: '2026-10-01'`,
  `operaciones: 4`, `profit_factor: 9.87`, las demás `null`, `propuesta_pausa: false`) · Cuando se pinta `/radar/metricas`
  sin `mes` · Entonces hay una consulta a `from('metricas_mensuales')` con `select` de exactamente `COLUMNAS_METRICAS`
  (`combinacion_id, mes, operaciones, profit_factor, drawdown_max_pct, expectativa_r, acierto_pct, ignoradas_ganadoras,
  salidas_regla_dura_al_objetivo, propuesta_pausa, motivo_pausa`) y `order('mes', { ascending: false })`, y otra a
  `from('combinaciones')` con `select('id, estrategia_id, activo_id, timeframe')`; el HTML trae el título «Métricas de
  noviembre de 2026», los encabezados «Combinación», «Operaciones», «PF», «DD máx.», «Expectativa (R)», «Acierto»,
  «Ignoradas que ganaron» y «Salidas por regla dura que habrían llegado al objetivo», las filas «E5 · xauusd · 1d» y «E5 ·
  btcusdt · 4h», y de `M1` los textos de `numero(1.8)`, `porcentaje(2.4)`, `numero(0.35)` y `porcentaje(66.7)`; trae un
  `<select name="mes">` con las opciones «noviembre de 2026» y «octubre de 2026», y un enlace `href="/radar/journal"` con
  el texto «Ver journal»; y no trae el texto de `numero(9.87)` (la fila de octubre no se muestra)
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C12 · métricas del mes más reciente por combinación»
- **C13** · Dado los datos de C12 · Cuando se pinta con `mes` igual a `'2026-10'`, a `'2026-13'` y a `'2026-09'` · Entonces
  con `'2026-10'` el título es «Métricas de octubre de 2026», la tabla trae el texto de `numero(9.87)` y no trae «E5 ·
  btcusdt · 4h»; con `'2026-13'` se muestra noviembre como en C12; con `'2026-09'` el HTML trae «No hay métricas para ese
  mes.» y no trae `<table`
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C13 · selector de mes»
- **C14** · Dado los datos de C12, pero `M1` con `profit_factor: 2.1`, `propuesta_pausa: true` y `motivo_pausa: 'Texto de
  prueba del motivo'`, y `M2` con `profit_factor: 0.5`, `operaciones: 10`, `drawdown_max_pct: 30` y `propuesta_pausa: false`
  · Cuando se pinta `/radar/metricas` · Entonces la sección con el título «Propuestas de pausa» trae «E5 · xauusd · 1d», el
  texto «Propuesta de pausa» junto a un icono `<svg` de lucide y «Texto de prueba del motivo», en un elemento cuya clase
  contiene `semaforo-ambar`, y no trae «E5 · btcusdt · 4h» (la UI muestra lo que decidió la base y no recalcula RN-43); y
  con `propuesta_pausa: false` en todas las filas, la sección trae «Sin propuestas de pausa este mes.»
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C14 · propuestas de pausa tal como las deja la base»
- **C15** · Dado `metricas_mensuales` que responde `[]` · Cuando se pinta `/radar/metricas` sin `mes` · Entonces el HTML
  trae el título «Métricas del mes» y «Todavía no hay métricas mensuales.», sin `<table`
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C15 · sin métricas todavía»
- **C16** · Dado (a) un cliente sin usuario, (b) `SUPABASE_URL` sin valor, (c) `metricas_mensuales` que responde
  `error: { message: 'detalle interno', code: '42P01' }` y (d) `combinaciones` que responde ese mismo error · Cuando se pinta
  `/radar/metricas` · Entonces (a) lanza `NEXT_REDIRECT:/entrar` sin llamar `from('metricas_mensuales')`; (b), (c) y (d)
  traen `CANONICO` en un `Alert` destructive, sin «detalle interno» ni «42P01»
  · **Verifica:** `apps/dashboard/app/radar/metricas/page.test.tsx` › «C16 · sin sesión a /entrar y error con el mensaje canónico»
- **C17** · Dado la rama construida · Cuando se corre, desde la raíz del repo,
  `grep -rnE --exclude-dir=.fabrica --include='*.ts' --include='*.tsx' --exclude='*.test.ts' --exclude='*.test.tsx' "\.(rpc|insert|update|upsert|delete)\(" apps/dashboard/app/radar/journal apps/dashboard/app/radar/metricas apps/dashboard/lib/radar/journal.ts apps/dashboard/lib/radar/metricas.ts`
  y `grep -rnE --exclude-dir=.fabrica "@radix-ui|asChild|\"use client\"|'use client'" apps/dashboard/app/radar/journal apps/dashboard/app/radar/metricas apps/dashboard/lib/radar/journal.ts apps/dashboard/lib/radar/metricas.ts`
  (las dos búsquedas solo recorren esas carpetas y archivos de `apps/dashboard/`)
  · Entonces los dos no imprimen nada (código de salida `1`): las pantallas solo leen, son Server Components y no usan
  Radix; y `git diff origin/dev...HEAD --stat -- 'apps/dashboard/lib/formato.ts' 'apps/dashboard/lib/supabase/servidor.ts' 'apps/dashboard/components/ui' 'apps/dashboard/package.json' ':(exclude).fabrica'`
  no imprime nada · **Verifica:** esos tres comandos (no es vitest: buscan en el texto del código y en el diff)

## 6. Riesgos y supuestos
- **Riesgo · datos:** ninguna escritura a la base ni a n8n; las tres rutas solo leen con la clave `publishable` y la sesión
  del usuario, bajo RLS (C17). El CSV lleva resultados en USD de operaciones reales de Sergio: se genera por pedido, sin
  caché (`no-store`), y nunca se guarda en el servidor.
- **Riesgo · seguridad:** si `metricas_mensuales` es una vista materializada, Postgres no le aplica RLS: su acceso depende de
  los `grant` que ponga RF-28 (legible solo por `authenticated` y nunca por `anon`). Esta RF no lo arregla ni lo rodea;
  queda dicho para RF-28 y para el revisor de seguridad.
- **Riesgo · dependencia:** si RF-28 queda PARCIAL o bloqueada al construir el bloque 8, `metricas_mensuales` no existirá
  en la base: `/radar/metricas` mostrará el mensaje canónico (C16) y `/radar/journal` sigue sin cambios, porque son rutas
  separadas. Los tests usan mocks y pasan igual: la integración (INT-1) es la que lo detecta.
- **Nivel esperado: bajo** por esta RF (páginas, `lib` pura y tests; no toca `app/api/**`, `supabase/**`, el proxy ni
  `package.json`). Lo subiría a **medio** pasar de 400 líneas de código sin contar tests (`frenos.limite_lineas_riesgo`). La
  tanda completa sale **alta** por `supabase/migrations/**` de otros bloques (`riesgo.reglas_proyecto`).
- **S1 · fecha de la señal:** en la tabla, `senal_creada_en` con `horaDeChile` (fecha y hora de Chile, RNF-07); la hora de
  Nueva York se muestra en Señales, no aquí (RNF-07 «cuando aplica»).
- **S2 · fecha del CSV:** la fecha del cierre (`cerrada_en`) convertida al día de Chile (America/Santiago) y escrita
  `dd-mm-aaaa`, sin hora: el dólar observado que guarda `cerrar_posicion()` es «del día» del cierre (Spec §7.7), y Excel en
  Chile lee `dd-mm-aaaa` como fecha.
- **S3 · números del CSV:** resultado USD, dólar observado y swap con dos decimales fijos (redondeo de `toFixed(2)`), coma
  decimal, sin separador de miles y sin signo en un cero (`-0.001` → `0,00`); un valor nulo (p. ej. `dolar_observado`
  vacío mientras D-06 no se resuelva) es un campo vacío. El swap va con el signo que guardó la base (positivo = se pagó,
  `01-spec-RF-26.md` S9).
- **S4 · formato del archivo:** UTF-8 con BOM (`\uFEFF`) para que Excel lea la tilde de «Dólar», `;` como separador
  (el separador de listas de Windows en Chile), `\r\n` entre líneas, encabezado `Fecha;Resultado USD;Dólar observado;Swap USD`
  con los nombres de Spec §7.7 y nombre de archivo `journal-contador.csv`. Sin la línea `sep=;` (con ella Excel ignora el BOM).
- **S5 · qué filas van al CSV:** las de `journal` con `cerrada_en` no nulo (una por operación cerrada, Spec §7.7 «por
  operación»), de la más vieja a la más nueva, sin el filtro de estado de la pantalla.
- **S6 · columnas de `metricas_mensuales`:** RF-28 (bloqueada) aún no las fija. Esta spec usa `combinacion_id`, `mes`
  (`date`, primer día del mes UTC), las métricas de RF-28 en Spec §4.3 con los nombres de `backtests` (`operaciones`,
  `profit_factor`, `drawdown_max_pct`, `expectativa_r`, `acierto_pct`) y dos nuevos (`ignoradas_ganadoras`,
  `salidas_regla_dura_al_objetivo`), más `propuesta_pausa boolean` y `motivo_pausa text`. Si la spec rehecha de RF-28 elige
  otros nombres, mandan los suyos y esta spec se ajusta (P1).
- **S7 · combinación en pantalla:** «<estrategia> · <activo> · <timeframe>» con los `id` de `combinaciones` (como la tabla de
  Corridas usa los `id`); una fila de `metricas_mensuales` cuyo `combinacion_id` no está en la respuesta de `combinaciones`
  muestra «—» en «Combinación».
- **S8 · roles:** dueño y lector ven lo mismo; la pantalla no lee `usuarios` ni decide por rol: lo que cada uno ve lo
  filtra la RLS de la vista (`01-spec-RF-26.md` C16). Un `authenticated` sin fila en `usuarios` ve las tablas vacías (C4, C15).
- **S9 · textos de interfaz:** los rótulos, títulos y mensajes de vacío de C1 a C16 los fija esta spec (Spec §8.3 da las
  zonas, no los textos); están en español, en segunda persona y sin exclamaciones (Spec §8.1).

## 7. Preguntas abiertas
- P1 · ¿La spec rehecha de RF-28 usará las columnas de S6 para `metricas_mensuales` (una fila por combinación y mes, con
  `propuesta_pausa` por fila)? Si Sergio responde en RF-28 P3 que la pausa es de todo el radar y va una sola vez, la
  sección «Propuestas de pausa» de C14 cambia y esta spec se rehace con esa respuesta · **Bloquea:** no · **Se resuelve
  con:** `01-spec-RF-28.md` rehecha con las «Respuestas» del issue (DF-047) · Spec §4.3 RF-28 («por combinación»).
- P2 · ¿El CSV del contador lleva solo las cuatro columnas de Spec §7.7, o también el activo y el resultado en CLP para
  identificar cada operación? · **Bloquea:** no · **Se resuelve con:** Spec §7.7 y RF-34; mientras, solo las cuatro (S4).
- P3 · ¿El CSV trae todas las operaciones cerradas o solo las de un año tributario? · **Bloquea:** no · **Se resuelve
  con:** Spec §7.7 (DJ 1929, F22); mientras, todas (S5).

## 8. Fuera de la Spec
- Filtros del journal por activo, fecha o combinación, paginación y orden por columna: §8.3 solo pide filtrar por estado.
- Columnas extra en el CSV (activo, resultado CLP) y un filtro por año tributario (P2, P3).
- Una acción para aplicar la propuesta de pausa desde esta pantalla: RN-43 dice que Sergio la aplica como versión nueva
  de parámetros, y §8.3 pone esa acción en la pantalla Parámetros.

---

<!-- 01-spec-RF-35.md -->
# Spec · tarea 132 · RF-35 · IF-02 · Sistema (`/radar/sistema`)

Estado: LISTA

- **Interfaz:** IF-02 (Dashboard del Radar) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 (IF-02: señales, posiciones, journal, sistema, parámetros; con RF-32, RF-33, RF-34 y RF-36)

## 1. Objetivo
Sergio (dueño) y el lector ven en `/radar/sistema` si la infraestructura del radar está viva: el semáforo de cada alerta de
TradingView (último latido y vencimiento), las ejecuciones de `jobs_runs` del día, las notificaciones fallidas, el calendario
macro de 7 días y los parámetros vigentes con su versión. El dueño puede reintentar una notificación fallida. Un activo sin
latido hoy sale en rojo con texto. La base decide el estado de cada alerta; la pantalla solo lo muestra (Spec §1.5 regla 10).

## 2. Contexto (fuentes)
- **Spec §4.3 RF-35:** semáforo de alertas de TradingView (`alertas_tv`: último latido, vence el), `jobs_runs` del día,
  notificaciones fallidas, calendario de 7 días, parámetros vigentes con versión. Listo cuando: «Un activo sin latido hoy sale
  en rojo con texto, no solo color». El mapa no marca ⚠ en RF-35.
- **Spec §8.3** fila Sistema: zonas (semáforo por activo con latido y vence · `jobs_runs` del día · notificaciones fallidas ·
  calendario macro 7 días · parámetros vigentes), datos (`alertas_tv`, `jobs_runs`, `notificaciones`, `eventos_macro`,
  `parametros`) y la acción «Reintentar notificación». **Spec §4.4:** ruta base `/radar`, entrada con magic link (`/entrar`).
- **Spec §6.3:** columnas de `alertas_tv` (`activo_id`, `alert_name`, `ultimo_latido`, `vence_el`, `estado {sana, sin_latido,
  por_expirar, expirada}`), `jobs_runs` (`job`, `inicio`, `fin`, `estado {ok, error, omitido}`, `detalle`), `notificaciones`
  (`tipo`, `prioridad`, `canal`, `estado {…, fallida, …}`, `intentos`, `proximo_intento`, `error`), `eventos_macro`
  (`fecha_utc`, `pais`, `evento`, `impacto`) y `parametros` (`version`, `contenido`, `motivo`, `vigente`, `creado_en`).
  **Spec §6.2** `activos.session_close_utc` (por temporada) y `horario_mercado`. **Spec §6.1:** `authenticated` lee si
  `es_dueno()` o `es_lector()`; escribe solo una RPC o el service role.
- **Spec §4.2:** Flujo B (detección al «cierre de sesión del símbolo (17:00 NY)») y Flujo E («sin latido de un activo tras el
  cierre», «alerta de TradingView por expirar en < 7 días»). **Spec §7.2** Expiración: `alertas_tv.vence_el` y aviso a 7 días
  (RF-35, Flujo E). **Spec §14** Latido: alerta con señal «ninguna» que prueba que la alerta sigue viva.
- **RN-19** (cierre de la vela diaria por temporada, `instruments.yaml` `session_close_utc`) · **RNF-06** (semáforo en IF-02)
  · **RNF-07** (UTC en la base; la UI muestra hora de Chile y hora del símbolo, NY; un dato que es solo fecha no inventa hora)
  · **RNF-10** (semáforo con texto o icono) · **RNF-04** (RLS; escrituras solo por RPC).
- **Spec §8.1:** Regla D, mensaje canónico, paleta y semáforo con texto, nunca Radix ni `asChild`.
- Skills: `reglas-proyecto` (cero lógica de negocio en la UI; Regla D; mensaje canónico), `plataforma-datos` (RPC
  `security definer` con `set search_path = ''` y `es_dueno()`; pgTAP por RPC con el caso que rechaza; nunca `UPDATE` directo
  desde el cliente), `stack-app` (Server Component por defecto, `"use client"` solo con eventos; tokens del semáforo).
- **Specs hermanas leídas:** `01-spec-RF-20.md` (crea las 12 tablas con RLS `select` por `es_lector()`, sin políticas de
  escritura; `0012`), `01-spec-RF-29.md` (crea `avisar_n8n(uuid)`, que suma 1 a `intentos`, fija `proximo_intento` y encola el
  `POST` firmado con su fila `jobs_runs`; `marcar_notificacion` deja `fallida` tras 3 intentos; su NO deja aquí «el botón
  «Reintentar notificación» de `/radar/sistema` y su RPC (RF-35, bloque 8 · Spec §8.3; ver P5)», y está en el SÍ),
  `01-spec-RF-23.md` (C16: `detectar` hace upsert en `alertas_tv` con `ultimo_latido` = instante de cierre de la vela `t` y
  `estado = 'sana'`; P9: una señal no deja latido), `01-spec-RF-24.md` (S4: formato de `horario_mercado` `{"dias":[1..7],
  "feriados":["AAAA-MM-DD"]}`, `null` = lunes a viernes), `01-spec-RF-31.md` (S5 y P1: `estado_sistema()` sin dueño en la
  tanda), `01-spec-RF-27.md` (S10: migración `0020`). Grep de «RF-35» en las demás specs: solo la línea de RF-29 le deja algo
  a esta RF, y está en el SÍ. RF-32, RF-33, RF-34 y RF-36 aún no tienen spec.
- **Premisa medida (FA-48):** no existen `apps/dashboard/app/radar/`, `components/radar/` ni `lib/radar/`. Lo reutilizable:
  `lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion` → `/entrar`), `lib/utils.ts` (`MENSAJE_ERROR`, `cn`),
  `lib/formato.ts` (`horaDeChile`, `SIN_DATO`), `components/ui/{badge,button,alert,table,card}.tsx`, el patrón de Regla D de
  `app/entrar/formulario-entrar.tsx` y los tokens `semaforo-verde|ambar|rojo` de `app/globals.css`. Las migraciones llegan a
  `0011`; la tanda reserva `0012`–`0017` y `0020` (RF-28, bloqueada, tendrá las suyas). `packages/backtest/src/velas/horario.ts`
  define el cierre de sesión de una fecha (verano de NY → hora `verano`, si no `invierno`), que la función SQL replica.
- Pedido: sin adjuntos. Issue #132 sin «Respuestas».

## 3. Alcance
**SÍ**
- Migración nueva con:
  - La función de lectura `public.semaforo_alertas_tv(p_ahora timestamptz default now())`, `stable`, `security invoker` (RLS
    de `alertas_tv` y `activos` aplica: un ajeno no ve filas), `set search_path = ''`. Devuelve una fila por fila de
    `alertas_tv`, ordenada por `activo_id` y `alert_name`, con `activo_id`, `activo_nombre` (`activos.nombre`), `alert_name`,
    `ultimo_latido`, `vence_el` (fecha) y `estado` calculado con la regla de S2. No lee `alertas_tv.estado`.
  - La RPC `public.reintentar_notificacion(p_notificacion_id uuid)` → `text`, `security definer`, `set search_path = ''`. Si
    quien llama no es el dueño (`es_dueno()` falso) lanza `no_autorizado`. Si la fila no existe o no está `fallida` lanza
    `notificacion_no_fallida`. Si no, deja la fila `pendiente` con `intentos = 0` y `error` nulo, llama a
    `public.avisar_n8n(p_notificacion_id)` (RF-29) y devuelve `'pendiente'` (S3).
  - Permisos: `revoke` de `public` y `anon` en las dos; `execute` a `authenticated` en las dos.
- La página `/radar/sistema` (Server Component): exige sesión (`exigirSesion()`; sin sesión, a `/entrar`), lee los cinco
  bloques en el servidor con el cliente de la sesión y los pinta en cinco secciones (textos en S5):
  - **Alertas de TradingView:** por fila de `semaforo_alertas_tv()`, activo, alerta, estado (semáforo con icono y texto),
    último latido en hora de Chile y de NY, y «vence el» como fecha sola.
  - **Ejecuciones de hoy:** `jobs_runs` con `inicio` dentro del día de hoy en hora de Chile, del más reciente al más antiguo
    (máximo 200): job, inicio y fin en hora de Chile, estado con texto.
  - **Notificaciones fallidas:** `notificaciones` con `estado = 'fallida'` (máximo 50): tipo, canal, prioridad, intentos y el
    botón «Reintentar notificación».
  - **Calendario macro · 7 días:** `eventos_macro` con `fecha_utc` desde las 00:00 de hoy (Chile) hasta antes de las 00:00 del
    séptimo día siguiente, en orden ascendente: fecha y hora de Chile con la hora de NY, país, evento e impacto.
  - **Parámetros vigentes:** la fila de `parametros` con `vigente = true` y mayor `version`: versión, desde cuándo (hora de
    Chile), motivo y `contenido` como JSON con sangría de 2.
- El botón «Reintentar notificación» con Regla D (en vuelo: `disabled`, `Loader2` y «Reintentando…»; éxito: toast y la fila
  sale de la lista al revalidar; error: toast y Alert destructive con el mensaje canónico y el botón vuelve a habilitarse). La
  llamada va por una Server Action a `rpc('reintentar_notificacion', { p_notificacion_id })`.
- Camino de error: si cualquier lectura falla, falta la configuración o el cliente no se crea, la página muestra solo el Alert
  destructive con el mensaje canónico.
- En `lib/formato.ts`, dos formatos nuevos: hora de NY (`HH:MM` en `America/New_York`) y fecha sola (`AAAA-MM-DD` →
  `DD-MM-AAAA`, sin pasar por zona horaria, RNF-07).
- El pgTAP de la migración y los tests Vitest co-ubicados de lo demás.

**NO**
- La RPC `estado_sistema()` de `RD-watchdog` y encolar 🔴 por latidos faltantes (Spec §9.2; RF-35 no la nombra y RF-31 P1 la
  deja como pregunta sin dueño). `semaforo_alertas_tv()` queda disponible para que la use quien la construya (P3).
- Escribir `alertas_tv.estado` o `alertas_tv.vence_el`, o editar una alerta desde la pantalla (la Spec no da esa acción).
- Mostrar `notificaciones.error`, `notificaciones.payload` o `jobs_runs.detalle`: pueden traer el cuerpo de un servicio
  (skill `reglas-proyecto` §Mensajes, RNF-06).
- Publicar una versión de parámetros, el diff y la RPC `nueva_version_parametros()` (→ #132 · RF-36, bloque 8 · Spec §4.3
  RF-36; su spec aún no existe y la fila de RF-36 en la Spec lo nombra).
- Las pantallas Señales, Posiciones, Journal y Métricas (→ #132 · RF-32, RF-33, RF-34 · Spec §4.3; sus specs aún no existen y
  sus filas de la Spec las nombran), el widget de TradingView (Spec §4.4: solo en Señales y Posiciones) y la vista a 375 px
  (Spec §8.1: solo Señales).
- Un `app/radar/layout.tsx`, un menú de navegación del radar o una redirección desde `/radar`: esta página exige sesión por sí
  misma (P4).
- Realtime en esta pantalla (Spec §8.3 lo pide solo en Señales).
- Cambiar migraciones ya escritas (`0001`–`0020`), `supabase/seed.sql`, `components/ui/**`, `app/globals.css`, `proxy.ts`,
  `lib/supabase/servidor.ts`, `package.json` o `pnpm-lock.yaml`, o agregar dependencias.
- Mostrar `alertas_tv.pine_hash` (Spec §12.4; no es columna de §6.3, ver §8).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0021_radar_sistema.sql` | crear | `semaforo_alertas_tv()`, `reintentar_notificacion()`, `revoke`/`grant` (número: S1) |
| `supabase/tests/0021_radar_sistema.test.sql` | crear | pgTAP de C1–C5 |
| `apps/dashboard/lib/radar/sistema.ts` | crear | `leerSistema(ahora?)`: las cinco lecturas y los rangos del día en hora de Chile |
| `apps/dashboard/lib/radar/sistema.test.ts` | crear | Vitest de C6–C7 |
| `apps/dashboard/lib/formato.ts` | modificar | `horaDeNuevaYork()` y `fechaSola()` |
| `apps/dashboard/lib/formato.test.ts` | modificar | casos de C8 |
| `apps/dashboard/components/radar/semaforo-alerta.tsx` | crear | badge del estado de una alerta: icono + texto + color del token |
| `apps/dashboard/components/radar/vista-sistema.tsx` | crear | las cinco secciones, sin estado |
| `apps/dashboard/components/radar/vista-sistema.test.tsx` | crear | Vitest de C9–C11 |
| `apps/dashboard/components/radar/boton-reintentar.tsx` | crear | `"use client"`: `VistaBotonReintentar` (sin estado) y `BotonReintentar` (Regla D, toast) |
| `apps/dashboard/components/radar/boton-reintentar.test.tsx` | crear | Vitest de C12 |
| `apps/dashboard/app/radar/sistema/acciones.ts` | crear | `"use server"`: `reintentarNotificacion(id)` |
| `apps/dashboard/app/radar/sistema/acciones.test.ts` | crear | Vitest de C13 |
| `apps/dashboard/app/radar/sistema/page.tsx` | crear | página: sesión, `leerSistema()`, vista o Alert |
| `apps/dashboard/app/radar/sistema/page.test.tsx` | crear | Vitest de C14–C15 |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Datos inventados: dueño `11111111-1111-1111-1111-111111111111`, lector
`22222222-2222-2222-2222-222222222222`, ajeno `44444444-4444-4444-4444-444444444444` (sin fila en `usuarios`), correos
`@ejemplo.invalid`; notificación `33333333-3333-3333-3333-333333333333`; alerta `e5_xauusd_1d` del activo `xauusd`
(`nombre = 'Oro (XAU/USD)'` de la semilla). El pgTAP corre con `pnpm supabase test db` en la base local, dentro de
`begin … rollback` (pg_net no envía nada). En la nube de la fábrica no hay Docker: C1–C5 quedan NO VERIFICABLE en la sesión y
los mide el job `pgtap` del CI en el PR (`docs/brain/supabase.md`, mismo precedente que `01-spec-RF-29.md`).

*Base de datos (pgTAP · `supabase/tests/0021_radar_sistema.test.sql`)*
- **C1** · Dado la base local con las migraciones aplicadas · Cuando se consulta el catálogo · Entonces:
  - existen `public.semaforo_alertas_tv(timestamptz)` con `prosecdef = false`, `provolatile = 's'` y `proconfig` que contiene
    `search_path=""`, y `public.reintentar_notificacion(uuid)` con `prosecdef = true` y `proconfig` que contiene `search_path=""`;
  - `has_function_privilege` da `true` para `authenticated` y `false` para `anon` en las dos.
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C1 · funciones, seguridad y permisos»
- **C2** · Dado, como `postgres`, `activos.xauusd` con `session_close_utc = {"invierno":"22:00","verano":"21:00"}` y
  `horario_mercado = null`, y una fila de `alertas_tv` (`xauusd`, `e5_xauusd_1d`, `vence_el = '2026-04-30'`) · Cuando el dueño
  (`role authenticated` con sus `request.jwt.claims`) llama `semaforo_alertas_tv(p_ahora)` con cada caso, cambiando
  `ultimo_latido` antes de cada llamada · Entonces la columna `estado` de la única fila es:

  | Caso | `p_ahora` | `ultimo_latido` | `estado` |
  |---|---|---|---|
  | a · martes, tras el cierre | `2026-03-03 23:00:00+00` | `2026-03-02 22:00:00+00` | `sin_latido` |
  | b · martes, latido de hoy | `2026-03-03 23:00:00+00` | `2026-03-03 22:00:00+00` | `sana` |
  | c · martes, antes del cierre | `2026-03-03 21:00:00+00` | `2026-03-02 22:00:00+00` | `sana` |
  | d · domingo | `2026-03-08 15:00:00+00` | `2026-03-06 22:00:00+00` | `sana` |
  | e · lunes con horario de verano de NY | `2026-03-09 21:30:00+00` | `2026-03-06 22:00:00+00` | `sin_latido` |
  | f · ídem, latido del lunes | `2026-03-09 21:30:00+00` | `2026-03-09 21:00:00+00` | `sana` |
  | g · sin latido nunca | `2026-03-03 23:00:00+00` | `null` | `sin_latido` |

  Y la fila trae `activo_nombre = 'Oro (XAU/USD)'`, `alert_name = 'e5_xauusd_1d'` y `vence_el = '2026-04-30'`.
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C2 · sin latido tras el cierre de sesión del activo»
- **C3** · Dado lo de C2 con `p_ahora = '2026-03-03 23:00:00+00'` y `ultimo_latido = '2026-03-03 22:00:00+00'` salvo donde se
  dice · Cuando se llama `semaforo_alertas_tv(p_ahora)` · Entonces:
  - `vence_el = '2026-03-09'` da `por_expirar`; `'2026-03-10'` da `sana`; `'2026-03-03'` da `por_expirar`; `'2026-03-02'` da
    `expirada`; `null` da `sana`;
  - con `vence_el = '2026-03-02'` y `ultimo_latido = '2026-03-02 22:00:00+00'` da `expirada`; con `vence_el = '2026-03-05'` y
    ese mismo latido da `sin_latido` (orden de S2);
  - con `horario_mercado = {"dias":[1,2,3,4,5],"feriados":["2026-03-03"]}` y `ultimo_latido = '2026-03-02 22:00:00+00'` da
    `sana` (el martes feriado no tiene cierre: rige el del lunes);
  - con `session_close_utc = null`, `p_ahora = '2026-03-03 22:30:00+00'` y `ultimo_latido = '2026-03-02 22:00:00+00'` da
    `sin_latido` (cierre de respaldo 17:00 America/New_York = 22:00 UTC ese día).
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C3 · por expirar, expirada, feriado y cierre de respaldo»
- **C4** · Dado la alerta de C2 · Cuando cada usuario, con `role authenticated` y sus claims, cuenta las filas de
  `semaforo_alertas_tv()` · Entonces el dueño ve 1, el lector ve 1 y el ajeno ve 0.
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C4 · el ajeno no ve alertas»
- **C5** · Dado Vault con `n8n_notificar_url` y `n8n_webhook_secret` de prueba (como en `01-spec-RF-29.md` C2) y, como
  `postgres`, la notificación de ejemplo `tipo = 'senal'`, `canal = 'email'`, `estado = 'fallida'`, `intentos = 3`,
  `error = 'resend 500'` · Cuando:
  - el dueño llama `reintentar_notificacion('33333333-…')` · Entonces devuelve `'pendiente'`; la fila queda `estado =
    'pendiente'`, `intentos = 1`, `error` nulo y `proximo_intento = now() + interval '1 minute'`; `net.http_request_queue` gana
    1 fila; y `jobs_runs` gana 1 fila `job = 'avisar_notificacion'`, `estado = 'ok'`;
  - el lector o el ajeno la llaman con la fila `fallida` · Entonces falla (`throws_ok`) con `no_autorizado` y la fila no cambia;
  - el dueño la llama con la fila en `pendiente`, en `enviada` o con un `uuid` que no existe · Entonces falla con
    `notificacion_no_fallida` y la fila (si existe) no cambia;
  - el dueño hace `update public.notificaciones set estado = 'pendiente'` directo · Entonces falla con `42501`.
  · **Verifica:** `supabase/tests/0021_radar_sistema.test.sql` › «C5 · reintentar solo una fallida y solo el dueño»

*Lectura (Vitest · `apps/dashboard/lib/radar/sistema.test.ts`, cliente de Supabase simulado con `vi.mock` de `../supabase/servidor.ts`)*
- **C6** · Dado `ahora = new Date('2026-12-23T15:00:00Z')` (12:00 en Chile, UTC−3) y un cliente simulado que responde sin
  error · Cuando se llama `leerSistema(ahora)` · Entonces:
  - `rpc` se llama una vez con `'semaforo_alertas_tv'` y sin argumentos;
  - `from('jobs_runs')` selecciona `job, inicio, fin, estado`, con `gte('inicio', '2026-12-23T03:00:00.000Z')`,
    `lt('inicio', '2026-12-24T03:00:00.000Z')`, `order('inicio', { ascending: false })` y `limit(200)`;
  - `from('notificaciones')` selecciona `id, tipo, prioridad, canal, intentos`, con `eq('estado', 'fallida')`,
    `order('proximo_intento', { ascending: false })` y `limit(50)`;
  - `from('eventos_macro')` selecciona `fecha_utc, pais, evento, impacto`, con `gte('fecha_utc', '2026-12-23T03:00:00.000Z')`,
    `lt('fecha_utc', '2026-12-30T03:00:00.000Z')` y `order('fecha_utc', { ascending: true })`;
  - `from('parametros')` selecciona `version, contenido, motivo, creado_en`, con `eq('vigente', true)`,
    `order('version', { ascending: false })` y `limit(1)`;
  - ninguna llamada usa `insert`, `update`, `upsert` ni `delete`;
  - devuelve `{ ok: true, datos }` con `alertas`, `jobs`, `fallidas`, `eventos` y `parametros` (la fila o `null` si no hay).
  · **Verifica:** `apps/dashboard/lib/radar/sistema.test.ts` › «C6 · cinco lecturas con los rangos del día en hora de Chile»
- **C7** · Dado el cliente simulado · Cuando una de las cinco lecturas (cada una por turno) responde `{ error: { message:
  'detalle-interno' } }`, o lanza, o `crearClienteServidor` lanza · Entonces `leerSistema` devuelve exactamente `{ ok: false }`
  y no lanza.
  · **Verifica:** `apps/dashboard/lib/radar/sistema.test.ts` › «C7 · cualquier falla de lectura da { ok: false }»

*Formato (Vitest · `apps/dashboard/lib/formato.test.ts`)*
- **C8** · Dado los formatos nuevos · Cuando se llaman · Entonces `horaDeNuevaYork('2026-03-02T22:00:00Z')` da `'17:00'`,
  `horaDeNuevaYork('2026-03-09T21:00:00Z')` da `'17:00'` (horario de verano de NY) y con `null`, `''` o `'x'` da `'—'`;
  `fechaSola('2026-12-28')` da `'28-12-2026'` y con `null` o `'28/12/2026'` da `'—'`. Los casos que ya existen en
  `formato.test.ts` siguen pasando.
  · **Verifica:** `apps/dashboard/lib/formato.test.ts` › «C8 · hora de NY y fecha sola»

*Pantalla (Vitest · `renderToStaticMarkup`)*
- **C9** · Dado `VistaSistema` con dos alertas: `xauusd` `estado = 'sin_latido'`, `ultimo_latido = '2026-03-02T22:00:00Z'`,
  `vence_el = '2026-04-30'`, y `eurusd` `estado = 'sana'` · Cuando se pinta · Entonces:
  - la fila de `xauusd` contiene el texto «Sin latido», un `<svg` con `aria-hidden="true"` dentro del badge y la clase
    `text-semaforo-rojo`; contiene «02-03-2026 19:00», «NY 17:00» y «30-04-2026»;
  - la fila de `eurusd` contiene «Sana» y `text-semaforo-verde`;
  - con `estado = 'por_expirar'` el badge dice «Por expirar» con `text-semaforo-ambar`, y con `'expirada'` dice «Expirada» con
    `text-semaforo-rojo`; los cuatro estados llevan un `<svg`;
  - sin alertas, la sección dice «Sin alertas registradas.».
  · **Verifica:** `apps/dashboard/components/radar/vista-sistema.test.tsx` › «C9 · semáforo con texto e icono, no solo color»
- **C10** · Dado `VistaSistema` con un job `{ job: 'detectar', inicio: '2026-12-23T22:10:05Z', fin: null, estado: 'error' }`,
  una fallida `{ id: '33333333-…', tipo: 'senal', prioridad: 'normal', canal: 'email', intentos: 3 }`, un evento
  `{ fecha_utc: '2026-12-23T13:30:00Z', pais: 'US', evento: 'IPC', impacto: 'alto' }` y parámetros `{ version: 3, contenido:
  { riesgo_pct: 1 }, motivo: 'Revisión mensual', creado_en: '2026-12-01T12:00:00Z' }` · Cuando se pinta · Entonces el texto
  contiene, en este orden, los títulos «Alertas de TradingView», «Ejecuciones de hoy», «Notificaciones fallidas», «Calendario
  macro · 7 días» y «Parámetros vigentes»; y contiene:
  - «detectar», «23-12-2026 19:10», «Error» con `text-semaforo-rojo` y «—» en la columna fin (un job `ok` dice «OK» con
    `text-semaforo-verde` y uno `omitido` dice «Omitido»);
  - «Señal», «Email», «Normal», «3» y un botón «Reintentar notificación»;
  - «23-12-2026 10:30 (NY 08:30)», «US», «IPC» y «alto»;
  - «Versión 3 · desde 01-12-2026 09:00», «Revisión mensual» y `"riesgo_pct": 1` dentro de un `<pre>`.
  · **Verifica:** `apps/dashboard/components/radar/vista-sistema.test.tsx` › «C10 · jobs del día, fallidas, calendario y parámetros»
- **C11** · Dado `VistaSistema` con las cuatro listas vacías y `parametros = null` · Cuando se pinta · Entonces muestra
  «Sin alertas registradas.», «Sin ejecuciones hoy.», «Sin notificaciones fallidas.», «Sin eventos en los próximos 7 días.» y
  «Sin parámetros vigentes.», y ningún `<button`. Además, en los archivos de §4 bajo `apps/dashboard/components/radar/`,
  `apps/dashboard/app/radar/sistema/` y `apps/dashboard/lib/radar/` que no son `*.test.*`, `grep -nE "@radix-ui|asChild|#[0-9A-Fa-f]{6}"`
  no imprime nada; y `grep -c "use client" apps/dashboard/components/radar/vista-sistema.tsx apps/dashboard/app/radar/sistema/page.tsx`
  imprime `0` en los dos.
  · **Verifica:** `apps/dashboard/components/radar/vista-sistema.test.tsx` › «C11 · vacíos, sin Radix ni hex ni cliente» (el
  test lee los archivos con `readFileSync` y arma los patrones por partes, como `app/backtest/combinaciones/page.test.tsx`).
- **C12** · Dado `VistaBotonReintentar` · Cuando se pinta con `pendiente = true` · Entonces el `<button` tiene `disabled`, un
  `<svg` con `data-icon="inline-start"` y `animate-spin`, y el texto «Reintentando…» (U+2026). Con `pendiente = false` y sin
  error, el botón dice «Reintentar notificación» y no tiene `disabled`. Con `error = 'No pudimos completar la acción. Intenta
  nuevamente en unos segundos.'` hay un `role="alert"` con ese texto literal y el botón no tiene `disabled`. Además
  `boton-reintentar.tsx` empieza con `'use client'` y contiene `toast.success(` y `toast.error(` (el test lo lee).
  · **Verifica:** `apps/dashboard/components/radar/boton-reintentar.test.tsx` › «C12 · Regla D en Reintentar notificación»
- **C13** · Dado `reintentarNotificacion` con el cliente simulado y `revalidatePath` simulado (`vi.mock('next/cache')`) ·
  Cuando:
  - se llama con `'33333333-3333-3333-3333-333333333333'` y `rpc` responde `{ data: 'pendiente', error: null }` · Entonces
    `rpc` se llama una vez con `('reintentar_notificacion', { p_notificacion_id: '33333333-…' })`, `revalidatePath` con
    `'/radar/sistema'`, y devuelve `{ ok: true }`;
  - `rpc` responde `{ error: { message: 'no_autorizado' } }`, o lanza, o `crearClienteServidor` lanza · Entonces devuelve
    `{ ok: false, mensaje: 'No pudimos completar la acción. Intenta nuevamente en unos segundos.' }`, el resultado no contiene
    `no_autorizado` y `revalidatePath` no se llama;
  - se llama con `'no-es-uuid'` o `''` · Entonces devuelve ese mismo `{ ok: false, mensaje }` sin llamar a `rpc`;
  - ninguna llamada usa `from(…).update`, `insert` ni `delete`.
  · **Verifica:** `apps/dashboard/app/radar/sistema/acciones.test.ts` › «C13 · reintentar por RPC y mensaje canónico»
- **C14** · Dado `exigirSesion` simulado que lanza `NEXT_REDIRECT:/entrar` (sin sesión) · Cuando se pinta `Page()` · Entonces
  la promesa rechaza con `NEXT_REDIRECT:/entrar` y `leerSistema` no se llama. Con sesión y `leerSistema` que devuelve
  `{ ok: true, datos }` (los de C10), el HTML contiene el título «Sistema» y «Alertas de TradingView».
  · **Verifica:** `apps/dashboard/app/radar/sistema/page.test.tsx` › «C14 · sin sesión va a /entrar; con sesión pinta Sistema»
- **C15** · Dado sesión y `leerSistema` que devuelve `{ ok: false }` · Cuando se pinta `Page()` · Entonces el HTML tiene un
  `role="alert"` con el texto literal «No pudimos completar la acción. Intenta nuevamente en unos segundos.» y no contiene
  «Alertas de TradingView» ni ningún `<table`.
  · **Verifica:** `apps/dashboard/app/radar/sistema/page.test.tsx` › «C15 · error de lectura con el mensaje canónico»
- **C16** · Dado la migración creada · Cuando se corren
  `grep -cE "https?://|vhqszrayahmkgaeofhvr|dhlwmeqvybuzncdsmpxd|supabase\.co|host\.docker\.internal" supabase/migrations/0021_radar_sistema.sql`,
  `node scripts/producto/supabase-validar.mjs` y
  `git diff --stat origin/dev...HEAD -- 'supabase/migrations/000*' 'supabase/migrations/0010_*' 'supabase/migrations/0011_*' ':(exclude).fabrica'`
  · Entonces el primero imprime `0`, el segundo termina con código 0 y el tercero no imprime nada (las migraciones que ya
  están en `dev` no cambian).
  · **Verifica:** los tres comandos, con esa salida (texto SQL y diff; no es pgTAP).
- **C17** · Dado el bloque construido · Cuando se corren
  `pnpm --filter dashboard exec vitest run lib/radar lib/formato.test.ts components/radar app/radar/sistema` y
  `pnpm typecheck` · Entonces los dos terminan con código 0.
  · **Verifica:** los dos comandos (antes, `test -d node_modules || pnpm install --frozen-lockfile`).

## 6. Riesgos y supuestos
- **Riesgo · nivel esperado: alto.** Lo sube `supabase/migrations/0021_radar_sistema.sql` (`riesgo.reglas_proyecto` y skill
  `plataforma-datos`; además la RPC cambia una transición de `notificaciones`). `apps/dashboard/app/radar/sistema/**`,
  `components/radar/**` y `lib/**` son bajo (pantalla; la Server Action no está en `app/api/**`). La tanda ya sale alta y nunca
  entra con auto-merge. Lo subiría tocar `proxy.ts`, `next.config.ts`, `package.json` o `components/ui/**`, y no se tocan.
- **Escritura irreversible:** al mergear a `dev`, Actions aplica la migración en `iapro-dev`. Desde ahí, cada clic del dueño
  en «Reintentar notificación» cambia una fila de `notificaciones` y, por `avisar_n8n` (RF-29), encola un `POST` firmado a
  n8n-pruebas, que puede mandar un email o un push real a Sergio. No borra nada: la fila sigue en la base. Los tests simulan el
  cliente y el pgTAP corre en la base local dentro de `rollback` (RT-08).
- **Seguridad:** `reintentar_notificacion` valida `es_dueno()` y el estado; `authenticated` sigue sin `UPDATE` directo (C5).
  `semaforo_alertas_tv` es `security invoker`: no salta RLS. La pantalla no muestra `error`, `payload` ni `detalle` (§3 NO). La
  Server Action no devuelve el mensaje de Postgres (C13).
- **Dependencia de bloques:** C5 usa `avisar_n8n` y Vault de RF-29 (bloque 4) y las tablas de RF-20 (bloque 1). Si el bloque 4
  queda PARCIAL, C5 no pasa y este criterio lo dice en el informe del bloque.
- **S1 · Número `0021`:** `0012`–`0017` y `0020` ya están tomados por las specs de los bloques 1, 2, 3, 4 y 7; RF-28 (bloque 5)
  está bloqueada y puede tomar `0018`–`0019`. Si al construir el bloque 8 el siguiente libre es otro, el constructor usa el
  correlativo en la migración y en el pgTAP y lo anota en su informe y en los pendientes del PR (`supabase-validar.mjs` exige
  correlativos; precedente de `01-spec-RF-22.md` S1 y `01-spec-RF-27.md` S10).
- **S2 · Regla del semáforo** (la decide la base; en este orden, gana la primera que se cumple):
  1. `expirada` si `vence_el` < la fecha de hoy en `America/Santiago` (de `p_ahora`);
  2. `sin_latido` si `ultimo_latido` es nulo o anterior al **cierre de referencia**: el último cierre de sesión del activo que
     ya pasó (≤ `p_ahora`). El cierre de una fecha d (calendario de NY) es d + la hora de `session_close_utc` (`verano` si rige el
     horario de verano de NY esa tarde, si no `invierno`), como `cierreSesionUtc` de `packages/backtest/src/velas/horario.ts`.
     Con `session_close_utc` nulo, 17:00 `America/New_York` de d (Flujo B). Solo cuentan las fechas que son día de mercado según
     `horario_mercado` (formato de `01-spec-RF-24.md` S4; `null` = lunes a viernes); se buscan hacia atrás hasta 10 días;
  3. `por_expirar` si `vence_el` − hoy < 7 días (incluye hoy);
  4. `sana` en otro caso (también con `vence_el` nulo).
  · Fuente: RF-35 («sin latido hoy … en rojo»), Flujo E («sin latido tras el cierre», «por expirar en < 7 días»), Flujo B
  (cierre 17:00 NY), §7.2, §6.3 (conjunto de `estado`), RN-19. Hoy nadie escribe `sin_latido`, `por_expirar` ni `expirada` en
  la columna `alertas_tv.estado` (`detectar` escribe `sana`, RF-23 C16), por eso la función calcula y no lee la columna.
- **S3 · Reintento manual:** vuelve la fila a `pendiente` con `intentos = 0` y la avisa con `avisar_n8n` (que la deja en 1):
  tiene otra ronda de hasta 3 intentos con la espera de RF-29 y, si vuelve a fallar, queda `fallida` y nace otro 🔴 como en
  `01-spec-RF-29.md` C7. El trigger de RF-29 es `after insert`, por eso la RPC llama a `avisar_n8n` directo · Fuente: Spec §8.3
  («Reintentar notificación»), RF-29 (≤ 3 intentos), `01-spec-RF-29.md` S4 y P5.
- **S4 · Quién reintenta:** solo el dueño; el lector ve el botón y, si lo pulsa, recibe el mensaje canónico (la RPC rechaza con
  `no_autorizado`) · Fuente: Spec §6.1 (`es_dueno()`), skill `plataforma-datos` (RPC que valida al que llama).
- **S5 · Textos de la pantalla** (Spec §8.3 da las zonas, no los rótulos; salen de sus palabras): título «Sistema»; secciones
  «Alertas de TradingView», «Ejecuciones de hoy», «Notificaciones fallidas», «Calendario macro · 7 días», «Parámetros
  vigentes»; estados «Sana», «Sin latido», «Por expirar», «Expirada»; jobs «OK», «Error», «Omitido»; tipos «Señal»,
  «Cerrar», «Sistema», «Semana», «Informe»; canales «Email», «Pushover», «Telegram»; prioridades «Normal», «Alta»,
  «Emergencia»; vacíos de C11; botón «Reintentar notificación» / «Reintentando…»; éxito «La notificación volvió a la cola de
  envío.»; error, el mensaje canónico. Un valor fuera de esos conjuntos se muestra «—» · Fuente: Spec §8.3, §6.3, §14; skill
  `reglas-proyecto` §Mensajes.
- **S6 · Colores:** `sana` verde, `por_expirar` ámbar, `sin_latido` y `expirada` rojo (rojo = sistema), siempre con icono lucide
  (`CircleCheck`, `TriangleAlert`, `CircleX`) y texto, como `components/backtest/semaforo-clasificacion.tsx` · Fuente: Spec
  §8.1 (paleta), RNF-10.
- **S7 · Fechas:** horas en Chile con `horaDeChile()` (`DD-MM-AAAA HH:MM`); la hora del símbolo como «NY HH:MM» en el latido y
  entre paréntesis en el calendario; `vence_el` como fecha sola, sin hora (RNF-07). «Hoy» y los 7 días se cuentan en hora de
  Chile, de 00:00 a 00:00 · Fuente: RNF-07, Spec §8.3 («`jobs_runs` del día», «calendario macro 7 días»).
- **S8 · Alertas de 4h** (BTC 4h, D-13): usan la misma regla diaria; un latido de cualquier vela de 4h posterior al cierre de
  referencia la deja `sana` · Fuente: S2, Spec §15 D-13.

## 7. Preguntas abiertas
- P1 · ¿Confirmas los textos de S5 y la regla de S2 (qué es «sin latido hoy», «por expirar» con menos de 7 días contando hoy,
  «expirada» desde el día siguiente a `vence_el`)? Se construyen así y cada uno cambia en una línea · **Bloquea:** no ·
  **Se resuelve con:** Spec §8.3 y §4.2 Flujo E (agregar los literales), respuesta de Sergio en el issue.
- P2 · Un día con señal, `detectar` no deja latido (`01-spec-RF-23.md` S9 y P9): ese activo sale «Sin latido» en rojo aunque la
  alerta funcionó. Si la respuesta a RF-23 P9 es que una señal también cuenta como latido, el semáforo lo toma solo (lee
  `ultimo_latido`) · **Bloquea:** no · **Se resuelve con:** Spec §6.3 `alertas_tv`, RF-23 P9.
- P3 · `RD-watchdog` necesita `estado_sistema()` (RF-31 P1, sin dueño). ¿La construye RF-37 o INT-1 reutilizando
  `semaforo_alertas_tv()` para los latidos y los vencimientos? Así la pantalla y el aviso usan la misma regla · **Bloquea:**
  no · **Se resuelve con:** Spec §9.2, §4.2 Flujo E, `01-spec-RF-31.md` P1.
- P4 · No hay `app/radar/layout.tsx` ni menú del radar; esta página exige sesión por sí misma. ¿Los pone RF-32 (la pantalla
  `/radar`) o INT-1? · **Bloquea:** no · **Se resuelve con:** Spec §4.4, la spec de RF-32 o la de INT-1.
- P5 · Nadie escribe `alertas_tv.vence_el` (RF-23 solo deja el latido; §7.2 dice que las alertas Essential expiran a los 2
  meses). Hasta que alguien lo cargue, el semáforo no muestra «Por expirar» ni «Expirada» · **Bloquea:** no · **Se resuelve
  con:** Spec §7.2, §6.3 (quién carga `vence_el`).
- P6 · ¿El lector debe ver el botón «Reintentar notificación» (S4) o solo el dueño? · **Bloquea:** no · **Se resuelve con:**
  Spec §6.1, §8.3.

## 8. Fuera de la Spec
- Mostrar `alertas_tv.pine_hash` (Spec §12.4 lo nombra, pero §6.3 no tiene esa columna).
- Mostrar el texto de `notificaciones.error` para diagnosticar una fallida: puede traer el cuerpo de un servicio.
- Telegram (`canal = 'telegram'`, v2): solo se rotula, no se prueba aparte.

---

<!-- 01-spec-RF-36.md -->
# Spec · tarea 132 · RF-36 · IF-02 Parámetros (`/radar/parametros`) y RPC `nueva_version_parametros`

Estado: LISTA

- **Interfaz:** IF-02 (pantalla Parámetros + su RPC) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 8/10 (IF-02: señales, posiciones, journal, sistema, parámetros)

## 1. Objetivo
Sergio (rol `dueno`) publica una versión nueva de los parámetros del radar desde `/radar/parametros`: ve la vigente,
edita un borrador, ve el diff frente a la vigente y pulsa «Publicar versión». Postgres guarda la versión como fila nueva
(nunca `UPDATE` del contenido) y rechaza un segundo cambio en el mismo mes salvo emergencia con motivo (Spec §1.5 regla 9).

## 2. Contexto (fuentes)
- RF-36 (Spec §4.3): pantalla `/radar/parametros`, fila nueva en `parametros` por RPC `nueva_version_parametros()` (nunca
  `UPDATE`), con diff frente a la vigente. Listo cuando: dos cambios en el mismo mes → error `una_vez_al_mes` salvo bandera
  de emergencia con motivo.
- Spec §4.4 (ruta base `/radar`, pantalla Parámetros = RF-36, entrada con magic link en `/entrar`).
- Spec §8.3 fila «Parámetros»: zonas «Vigente vs borrador con diff; motivo» · datos `parametros` · acción «Publicar versión» (RPC).
- Spec §6.3 `parametros`: `version serial`, `contenido jsonb`, `motivo`, `vigente bool`, `creado_en`, `creado_por`; «Nunca
  `UPDATE`: fila nueva con `nueva_version_parametros()`; una por mes salvo `emergencia` con motivo (RN-43)».
- Spec §6.4: firma `nueva_version_parametros(contenido, motivo, emergencia)` → `parametros`, «Una por mes salvo emergencia».
  Precedente de «deja el anterior no vigente» en la misma tabla de §6.4: `refirmar_preregistro`
  (`supabase/migrations/0011_prueba_agrupada_y_rejuicio.sql:169`, `update … set vigente = false`).
- Spec §1.5 regla 9 (parámetros: tabla versionada, se cambian una vez al mes con el informe) y regla 10 (la base decide; la
  UI solo muestra y captura) · Spec §4.2 Flujo C («Sergio aplica cambios como fila nueva en `parametros`»).
- **RN-43 tiene ⚠ en el mapa** (dos definiciones: E5 en §5.2 y pausa mensual en §5.7). La cita «(RN-43)» de §6.3 para la
  regla mensual corresponde a la de §5.7 («la aplica Sergio como versión nueva de parámetros»); la de E5 no toca esta RF.
- Spec §8.1: Server Components, Regla D, mensaje canónico, paleta, español con tildes · RNF-07 (UTC en la base, hora de
  Chile en pantalla).
- Skills: `reglas-proyecto` (Regla D, mensaje canónico, cero lógica de negocio en la UI), `plataforma-datos` (RPC
  `security definer` con `set search_path = ''` y `es_dueno()`; `parametros` solo-agregar; pgTAP por RPC con el caso que
  rechaza; mocks del cliente), `stack-app` (sin Radix ni `asChild`; importaciones nombradas de `components/ui/`; tests
  co-ubicados).
- Specs hermanas de la tanda: `01-spec-RF-20.md` deja a esta RF «la RPC `nueva_version_parametros()` y la regla “una por
  mes”» (su NO, línea 56) y la columna de emergencia (su §8, líneas 192–193); `01-spec-RF-25.md` también le deja
  `nueva_version_parametros()` (su NO, línea 71). Las dos están en el SÍ de abajo. La tabla `parametros` y su RLS (solo
  `SELECT` para `es_lector()`; ni `authenticated` ni `service_role` hacen `UPDATE`/`DELETE`) son de RF-20 (C8, C9, C12).
- Bloques: `00-recepcion.md` pone RF-36 entero (RPC y pantalla) en el bloque 8 (su Duda 9), frente a Spec §4.5 que parte
  la RPC al bloque 1.
- Código medido (FA-48): no existe `apps/dashboard/app/radar/` ni `components/radar/` ni `lib/radar/`; no hay ninguna
  mutación desde la UI todavía. Patrones a reutilizar: `app/entrar/acciones.ts` (Server Action con `MENSAJE_ERROR`),
  `app/entrar/formulario-entrar.tsx` (Regla D con `useActionState`, toast y `Alert`), `lib/backtest/preregistro.ts` (lector
  `vigente` con `maybeSingle`), `lib/supabase/servidor.ts` (`crearClienteServidor`, `exigirSesion`), `lib/formato.ts`
  (`horaDeChile`, `SIN_DATO`). `components/ui/` no tiene `textarea`; `@base-ui/react` no está en
  `apps/dashboard/package.json` (los primitivos actuales son nativos, como `components/ui/input.tsx`).
- Pedido: sin adjuntos.

## 3. Alcance
**SÍ**
- Migración nueva (número: S1) que agrega `parametros.emergencia boolean not null default false` (S2) y un índice único
  parcial que admite a lo sumo una fila con `vigente = true` en `parametros`.
- Función `public.nueva_version_parametros(contenido jsonb, motivo text, emergencia boolean)` que devuelve la fila
  `public.parametros` creada; `security definer`, `set search_path = ''`; `execute` solo para `authenticated` (nunca `anon`
  ni `public`); rechaza a quien no sea `es_dueno()`.
- La RPC exige `contenido` objeto JSON (S3); con `emergencia = true` exige `motivo` no vacío (sin solo espacios).
- Regla mensual en la RPC: si ya existe en `parametros` una fila con `creado_en` dentro del mes calendario UTC en curso
  (S4) y `emergencia` no es `true`, lanza un error cuyo mensaje contiene `una_vez_al_mes` y no escribe nada.
- Al aceptar, en una transacción: la fila vigente anterior (si hay) pasa a `vigente = false` sin tocar ninguna otra columna
  (precedente `refirmar_preregistro`), y se inserta la fila nueva con `contenido`, `motivo`, `emergencia`, `vigente = true`,
  `creado_por` = id del que llama (`auth.uid()`) y `creado_en = now()`. La primera versión (sin vigente) también se acepta.
- pgTAP de la migración en `supabase/tests/`.
- Pantalla `/radar/parametros` (Server Component): exige sesión (sin sesión → `/entrar`, `exigirSesion`), lee la fila
  `vigente` de `parametros` con el cliente de la sesión (RLS) y muestra versión, fecha en hora de Chile, motivo y contenido.
- Formulario (cliente): borrador en un `textarea` que parte del contenido vigente (o `{}` si no hay), tabla de diff
  «Cambios frente a la vigente» calculada en vivo, campo «Motivo», casilla «Emergencia» y botón «Publicar versión».
- Diff de presentación (función pura en `lib/radar/`): rutas con punto de las hojas que cambian, se agregan o se quitan; los
  arreglos y escalares son hojas.
- Server Action que llama la RPC con `contenido`, `motivo` y `emergencia` y, al aceptar, revalida `/radar/parametros`.
- Regla D en «Publicar versión» («Publicando…», `Loader2`, borrador, motivo y casilla deshabilitados en vuelo); resultado por
  toast sonner y, si falla, `Alert` destructive con el mensaje canónico (también para `una_vez_al_mes`, S5).
- Componente `components/ui/textarea.tsx` (nativo, como `input.tsx`).

**NO**
- Crear la tabla `parametros`, su RLS, su política de lectura y sus permisos (→ RF-20 de esta tanda, bloque 1 · Spec §6.3);
  esta migración no edita `0012_radar_esquema.sql` ni ninguna anterior.
- Mostrar los parámetros vigentes con su versión en `/radar/sistema` (→ RF-35 de esta tanda, bloque 8 · Spec §4.3, §8.3).
- Layout, menú o navegación común de `/radar` y los enlaces entre pantallas de IF-02 (RF-36 no los pide; la navegación de la
  tanda la prueba INT-1, skill `spec-factory` §Tanda).
- Hacer cumplir «nunca después de una pérdida» (Spec §1.5 regla 9): RF-36 no lo pide y no hay dato que lo defina (§8).
- Cargar una primera versión desde `packages/backtest/config/params.yaml` o en `supabase/seed.sql` (§8).
- Ocultar o deshabilitar el botón según el rol: la RPC rechaza al lector (C8); ver P4.
- Un `if` de negocio en la UI: la regla mensual, el mes y la emergencia los decide solo la RPC (C21).
- Formulario por campo para `contenido` (se edita como texto JSON, S6); dependencias nuevas (`@base-ui/react`, editores JSON,
  librerías de diff); tipos TS generados.
- Tocar `packages/`, otras pantallas, `components/backtest/**` o `lib/backtest/**`.

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `supabase/migrations/0022_radar_parametros.sql` | crear | columna `emergencia`, índice único parcial de `vigente`, `nueva_version_parametros()` y sus permisos (número: S1) |
| `supabase/tests/0022_radar_parametros.test.sql` | crear | pgTAP de C1..C9 |
| `apps/dashboard/lib/radar/parametros.ts` | crear | `cargarParametrosVigentes()`, `leerBorrador()`, `diffParametros()` |
| `apps/dashboard/lib/radar/parametros.test.ts` | crear | tests de C10..C13 |
| `apps/dashboard/app/radar/parametros/page.tsx` | crear | Server Component: sesión, lectura de la vigente, vista |
| `apps/dashboard/app/radar/parametros/page.test.tsx` | crear | tests de C14..C16 |
| `apps/dashboard/app/radar/parametros/acciones.ts` | crear | Server Action `publicarVersion()` que llama la RPC |
| `apps/dashboard/app/radar/parametros/acciones.test.ts` | crear | tests de C19 y C20 |
| `apps/dashboard/components/radar/parametros-vista.tsx` | crear | vista de la vigente + formulario |
| `apps/dashboard/components/radar/formulario-parametros.tsx` | crear | `'use client'`: borrador, diff, motivo, emergencia, Regla D |
| `apps/dashboard/components/radar/formulario-parametros.test.tsx` | crear | tests de C17 y C18 |
| `apps/dashboard/components/ui/textarea.tsx` | crear | `Textarea` nativo con el estilo de `input.tsx` (si otra RF del bloque 8 ya lo creó, se reutiliza sin cambios y esta fila no se toca) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un
secreto · CE3 `brain:check` sin errores · CE4 no aplica (no toca plantillas copia de producción).

**Del cambio.** Los pgTAP (C1..C9) corren con `pnpm supabase test db` contra la base local (migraciones + semilla), dentro
de `begin … rollback`; en la nube de la fábrica no hay Docker y quedan NO VERIFICABLE en la sesión: los mide el job `pgtap`
de `.github/workflows/supabase-test.yml` en el PR (`docs/brain/supabase.md`). Datos inventados insertados como `postgres`:
un usuario `dueno`, uno `lector` y uno sin fila en `usuarios` (correos `@ejemplo.invalid`). Notación: `INICIO_MES` =
`date_trunc('month', now() at time zone 'UTC') at time zone 'UTC'` (primer instante del mes UTC en curso). Cada criterio
parte con `parametros` vacía salvo lo que nombra su «Dado». Los tests de vitest simulan Supabase y `next/*` con `vi.mock` y
prohíben la red (`fetch` que lanza), como `app/entrar/acciones.test.ts`.

- **C1** · Dado la base con la migración aplicada · Cuando se consulta el catálogo · Entonces existe
  `public.nueva_version_parametros(jsonb, text, boolean)` con `prosecdef = true` y `proconfig` que contiene
  `search_path=""`; `has_function_privilege('authenticated', 'public.nueva_version_parametros(jsonb,text,boolean)',
  'execute')` es `true` y para `anon` es `false`; `parametros.emergencia` es `boolean`, `not null` y con valor por defecto
  `false` (`col_type_is`, `col_not_null`, `col_default_is`)
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C1 · RPC security definer, permisos y columna emergencia»
- **C2** · Dado una fila de `parametros` con `vigente = true` · Cuando `postgres` inserta otra con `vigente = true` · Entonces
  falla con `23505` y la tabla sigue con 1 fila; una segunda fila con `vigente = false` sí entra (`lives_ok`)
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C2 · a lo sumo una versión vigente»
- **C3** · Dado `parametros` vacía · Cuando el dueño (rol `authenticated`, `sub` = su id) llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Primera versión', false)` · Entonces devuelve una fila y
  `parametros` tiene exactamente 1 fila, con esa `version`, `vigente = true`, `contenido = '{"riesgo": {"base_pct": 1}}'`,
  `motivo = 'Primera versión'`, `emergencia = false`, `creado_por` igual al id del dueño (como texto si la columna es texto)
  y `creado_en` no nulo
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C3 · primera versión»
- **C4** · Dado una fila vigente A con `contenido = '{"riesgo": {"base_pct": 1}}'`, `motivo = 'Versión de prueba'` y
  `creado_en = INICIO_MES - interval '1 second'` (último segundo del mes anterior) · Cuando el dueño llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Ajuste del informe mensual', false)` · Entonces se crea la
  fila B con `version` mayor que la de A, `vigente = true` y ese contenido y motivo; A queda con `vigente = false` y con
  `contenido`, `motivo`, `creado_en` y `creado_por` iguales a los de antes; hay exactamente 1 fila con `vigente = true`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C4 · nuevo mes UTC: versión nueva y la anterior deja de ser vigente»
- **C5** · Dado una fila vigente A con `creado_en = INICIO_MES` · Cuando el dueño llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 0.75}}', 'Segundo cambio', false)` · Entonces lanza un error cuyo
  mensaje contiene `una_vez_al_mes` (`throws_like … '%una_vez_al_mes%'`), `parametros` sigue con 1 fila y A sigue
  `vigente = true`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C5 · dos cambios en el mismo mes → una_vez_al_mes»
- **C6** · Dado la misma fila A de C5 · Cuando el dueño llama
  `nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}', 'Cambio de horario del broker', true)` · Entonces se crea la
  fila B con `emergencia = true`, `motivo = 'Cambio de horario del broker'` y `vigente = true`, y A queda `vigente = false`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C6 · emergencia con motivo permite el segundo cambio»
- **C7** · Dado la misma fila A de C5 · Cuando el dueño llama `nueva_version_parametros('{"riesgo": {"base_pct": 0.5}}',
  null, true)` y luego con motivo `'   '` · Entonces ambas llamadas lanzan error (`throws_ok`), `parametros` sigue con 1
  fila y A sigue `vigente = true`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C7 · emergencia sin motivo se rechaza»
- **C8** · Dado `parametros` vacía · Cuando llaman `nueva_version_parametros('{"riesgo": {"base_pct": 1}}', 'Prueba', false)`
  el usuario `lector` (rol `authenticated`) y el usuario sin fila en `usuarios` (rol `authenticated`) · Entonces ambas
  llamadas lanzan error y `parametros` sigue vacía; con rol `anon` la llamada falla con `42501`
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C8 · solo el dueño publica»
- **C9** · Dado `parametros` vacía · Cuando el dueño llama la RPC con `contenido` `null`, luego `'[]'::jsonb` y luego
  `'"texto"'::jsonb` (motivo `'Prueba'`, `emergencia` `false`) · Entonces las tres lanzan error y `parametros` sigue vacía
  · **Verifica:** `supabase/tests/0022_radar_parametros.test.sql` › «C9 · contenido que no es objeto se rechaza»
- **C10** · Dado `vigente = { riesgo: { base_pct: 1 }, portafolio: { max: 3, clusters: ['a', 'b'] }, viejo: true }` y
  `borrador = { riesgo: { base_pct: 0.75 }, portafolio: { max: 3, clusters: ['a', 'c'] }, nuevo: 'si' }` · Cuando se llama
  `diffParametros(vigente, borrador)` · Entonces devuelve, en este orden, `[{ ruta: 'nuevo', tipo: 'agrega', antes:
  undefined, despues: 'si' }, { ruta: 'portafolio.clusters', tipo: 'cambia', antes: ['a', 'b'], despues: ['a', 'c'] },
  { ruta: 'riesgo.base_pct', tipo: 'cambia', antes: 1, despues: 0.75 }, { ruta: 'viejo', tipo: 'quita', antes: true,
  despues: undefined }]` (orden alfabético de `ruta`; `portafolio.max` no aparece)
  · **Verifica:** `apps/dashboard/lib/radar/parametros.test.ts` › «C10 · diff por ruta: agrega, cambia y quita»
- **C11** · Dado dos objetos iguales con claves en distinto orden (`{ a: 1, b: { c: [1, 2] } }` y `{ b: { c: [1, 2] }, a: 1 }`)
  y, aparte, `vigente = null` con `borrador = { a: 1 }` · Cuando se llama `diffParametros` con cada par · Entonces el primero
  devuelve `[]` y el segundo `[{ ruta: 'a', tipo: 'agrega', antes: undefined, despues: 1 }]`
  · **Verifica:** `apps/dashboard/lib/radar/parametros.test.ts` › «C11 · sin cambios y sin vigente»
- **C12** · Dado los textos `'{"a": 1}'`, `'{a: 1}'`, `'[]'`, `'null'`, `'3'` y `''` · Cuando se llama `leerBorrador(texto)`
  con cada uno · Entonces el primero devuelve `{ ok: true, contenido: { a: 1 } }` y los otros cinco `{ ok: false }`
  · **Verifica:** `apps/dashboard/lib/radar/parametros.test.ts` › «C12 · el borrador debe ser un objeto JSON»
- **C13** · Dado un doble del cliente cuya consulta devuelve (a) `{ data: FILA, error: null }` con `FILA = { version: 4,
  contenido: { riesgo: { base_pct: 1 } }, motivo: 'Versión de prueba', emergencia: false, creado_en: '2026-11-27T15:30:00Z' }`,
  (b) `{ data: null, error: null }`, (c) `{ data: null, error: { message: 'x' } }` y (d) lanza · Cuando se llama
  `cargarParametrosVigentes(cliente)` · Entonces consulta `from('parametros')` con `.eq('vigente', true)` y
  `.maybeSingle()`, y devuelve (a) `{ estado: 'ok', vigente: FILA }`, (b) `{ estado: 'vacio' }`, (c) y (d)
  `{ estado: 'error' }`
  · **Verifica:** `apps/dashboard/lib/radar/parametros.test.ts` › «C13 · lectura de la versión vigente»
- **C14** · Dado `exigirSesion` simulado que lanza `NEXT_REDIRECT:/entrar` (sin sesión) · Cuando se renderiza la página de
  `app/radar/parametros/page.tsx` · Entonces la promesa se rechaza con `NEXT_REDIRECT:/entrar` y el doble no recibe ninguna
  llamada a `from('parametros')`
  · **Verifica:** `apps/dashboard/app/radar/parametros/page.test.tsx` › «C14 · sin sesión va a /entrar»
- **C15** · Dado sesión y la lectura (a) de C13 · Cuando se renderiza la página (`renderToStaticMarkup`) · Entonces el texto
  contiene «Parámetros», «Versión 4», «27-11-2026 12:30 (hora de Chile)» y «Versión de prueba»; hay un `<textarea
  name="contenido">` cuyo texto es `JSON.stringify(FILA.contenido, null, 2)` (escapado por React); hay un
  `<input name="motivo">`, un `<input type="checkbox" name="emergencia">` y un botón con el texto «Publicar versión»
  · **Verifica:** `apps/dashboard/app/radar/parametros/page.test.tsx` › «C15 · muestra la vigente y el formulario»
- **C16** · Dado sesión y (b) la lectura vacía; aparte (c) la lectura con error; aparte (d) `crearClienteServidor` que lanza
  · Cuando se renderiza la página en cada caso · Entonces (b) muestra «Todavía no hay parámetros vigentes.» y el
  `<textarea name="contenido">` con el texto `{}`; (c) y (d) muestran un `role="alert"` con «No pudimos completar la acción.
  Intenta nuevamente en unos segundos.» y ningún botón «Publicar versión»
  · **Verifica:** `apps/dashboard/app/radar/parametros/page.test.tsx` › «C16 · sin vigente y camino de error»
- **C17** · Dado la vista sin estado del formulario (`VistaFormularioParametros`) con `vigente = { riesgo: { base_pct: 1 } }`
  · Cuando se pinta con (a) borrador `'{"riesgo": {"base_pct": 0.75}}'`, (b) borrador igual a la vigente y (c) borrador
  `'{riesgo'` · Entonces (a) bajo «Cambios frente a la vigente» hay una tabla con encabezados «Campo», «Vigente» y
  «Borrador» y una fila «riesgo.base_pct» · «1» · «0.75» (valor ausente: «—»); (b) muestra «Sin cambios frente a la
  vigente.»; (c) muestra «El borrador no es un JSON válido.» y el botón «Publicar versión» tiene `disabled`
  · **Verifica:** `apps/dashboard/components/radar/formulario-parametros.test.tsx` › «C17 · diff en vivo del borrador»
- **C18** · Dado la misma vista con borrador válido · Cuando se pinta con (a) `pendiente = true`, (b) `pendiente = false` y
  (c) `estado = { estado: 'error', mensaje: <canónico> }` · Entonces (a) el botón tiene `disabled`, un `<svg>` con
  `data-icon="inline-start"` y `animate-spin` y el texto «Publicando…» (U+2026), y el `textarea` `contenido`, el `input`
  `motivo` y la casilla `emergencia` tienen `disabled`; (b) el botón dice «Publicar versión» sin `disabled` y los tres campos
  sin `disabled`; (c) hay un `role="alert"` con «No pudimos completar la acción. Intenta nuevamente en unos segundos.»; y en
  `components/radar/formulario-parametros.tsx` hay `useActionState`, al menos un `toast.success(` y un `toast.error(`, y
  `Textarea` se importa de `../ui/textarea`
  · **Verifica:** `apps/dashboard/components/radar/formulario-parametros.test.tsx` › «C18 · Regla D en Publicar versión»
- **C19** · Dado un doble del cliente cuyo `rpc` devuelve `{ data: { version: 5 }, error: null }` y un `FormData` con
  `contenido = '{"riesgo": {"base_pct": 0.75}}'`, `motivo = 'Ajuste mensual'` y sin `emergencia`; aparte, el mismo con
  `emergencia = 'on'` · Cuando se llama `publicarVersion(estadoPrevio, formData)` · Entonces `rpc` se llama una vez con
  `('nueva_version_parametros', { contenido: { riesgo: { base_pct: 0.75 } }, motivo: 'Ajuste mensual', emergencia: false })`
  (en el segundo, `emergencia: true`), devuelve `{ estado: 'publicado', version: 5 }`, `revalidatePath` se llama con
  `'/radar/parametros'`, y el doble no recibe `from(...).update`, `insert`, `upsert` ni `delete`
  · **Verifica:** `apps/dashboard/app/radar/parametros/acciones.test.ts` › «C19 · publica por la RPC»
- **C20** · Dado (a) `rpc` que devuelve `{ data: null, error: { message: 'una_vez_al_mes' } }`, (b) `rpc` que lanza,
  (c) `crearClienteServidor` que lanza por falta de configuración y (d) `contenido = '{riesgo'` · Cuando se llama
  `publicarVersion` en cada caso · Entonces los cuatro devuelven `{ estado: 'error', mensaje: 'No pudimos completar la acción.
  Intenta nuevamente en unos segundos.' }`, el resultado no contiene `una_vez_al_mes`, en (d) `rpc` no se llama, y en ningún
  caso se llama `revalidatePath`
  · **Verifica:** `apps/dashboard/app/radar/parametros/acciones.test.ts` › «C20 · camino de error con el mensaje canónico»
- **C21** · Dado la rama construida · Cuando se corre
  `grep -nE "una_vez_al_mes|emergencia *&&|getUTCMonth|getMonth|\.(update|insert|upsert|delete)\(" apps/dashboard/lib/radar/parametros.ts apps/dashboard/app/radar/parametros/page.tsx apps/dashboard/app/radar/parametros/acciones.ts apps/dashboard/components/radar/parametros-vista.tsx apps/dashboard/components/radar/formulario-parametros.tsx`
  · Entonces la salida es vacía (la UI no decide la regla mensual ni escribe directo en tablas; skill `reglas-proyecto`
  §Cero lógica de negocio en la UI)
  · **Verifica:** ese comando, tras construir (no es vitest: es texto; los archivos aún no existen).
- **C22** · Dado la migración nueva · Cuando se corren
  `grep -ciE "create (or replace )?function" supabase/migrations/0022_radar_parametros.sql`,
  `grep -ci "security definer" supabase/migrations/0022_radar_parametros.sql` y
  `grep -c "set search_path = ''" supabase/migrations/0022_radar_parametros.sql` · Entonces los tres dan el mismo número
  (al menos `1`); y `git diff --name-only --diff-filter=MD origin/dev...HEAD -- 'supabase/migrations/' ':(exclude).fabrica'`
  no lista ningún archivo
  · **Verifica:** esos comandos, tras construir (si el número cambió por S1, con la ruta real).

## 6. Riesgos y supuestos
- **Riesgo · datos:** la migración se aplica en `iapro-dev` al llegar el PR a `dev` (`supabase-deploy.yml`) y en prd al
  llegar a `main` (prd no existe aún, ADR-004). Agrega una columna con valor por defecto y un índice único parcial: si al
  aplicarse ya hubiera dos filas `vigente = true`, el índice falla y la migración no entra (hoy RF-20 no siembra
  `parametros`). Una vez en `dev` no se edita: un error se corrige con otra migración. Publicar una versión desde la pantalla
  es una escritura irreversible en `iapro-dev` (no hay RPC que devuelva una versión anterior a vigente; se publica otra).
  Ningún test toca un proyecto remoto (RT-08): pgTAP en la base local o el CI, vitest con mocks.
- **Riesgo · seguridad:** una RPC sin `search_path = ''` o sin `es_dueno()` dejaría a un lector cambiar el riesgo del radar
  (C1, C8). La UI solo usa la clave `publishable` y la sesión (`crearClienteServidor`); nada de service role en
  `apps/dashboard`.
- **Nivel esperado: alto** — `supabase/migrations/**` (contrato de riesgo vía `riesgo.reglas_proyecto` y skill
  `plataforma-datos` §revisor-riesgo). Lo demás (pantalla, `lib/`, tests) es bajo; nada lo baja. La tanda ya es alta por
  el bloque 1. Lo mergea Sergio.
- **S1 · Número `0022`:** `0012`–`0017` son de RF-20, RF-25, RF-26, RF-22, RF-24 y RF-29; RF-28 espera migración en el
  bloque 5, RF-27 toma `0020` y RF-33 (vista `riesgo_abierto`, que `01-spec-RF-20.md` le deja) se construye antes en el
  bloque 8. `scripts/producto/supabase-validar.mjs` exige numeración correlativa sin huecos: si al construir el siguiente
  libre es otro, el constructor usa ese correlativo en la migración y en el pgTAP y lo anota en su informe y en los
  pendientes del PR (mismo precedente que `01-spec-RF-27.md` S10).
- **S2 · Columna `emergencia`:** §6.3 no la lista, pero nombra `emergencia` como condición de la fila y §6.4 la trae como
  argumento; `01-spec-RF-20.md` (§8) deja a esta RF resolverlo. Se guarda para que el journal de parámetros muestre qué
  versión fue de emergencia (Spec §1.5 regla 9). Ver P2.
- **S3 · `contenido` objeto:** las demás RF leen claves de la vigente (`01-spec-RF-25.md` S5: `contenido.portafolio…`;
  `01-spec-RF-23.md`: `contenido.capital.base_usd`), con la forma de `params.yaml` (un objeto). Un arreglo, un escalar o
  `null` no son parámetros.
- **S4 · «Mismo mes» = mes calendario en UTC** y cuenta toda versión del mes (normal o de emergencia): la base guarda en
  UTC (Spec §6, RNF-07) y el informe mensual se calcula por mes UTC (`refrescar_metricas()` `0 6 1 * *`, Spec §6.4). Ver P1.
- **S5 · Texto del rechazo:** la Spec fija el código `una_vez_al_mes`, no un texto para Sergio; la pantalla muestra el
  mensaje canónico (skill `reglas-proyecto` §Mensajes: error de Supabase) y nunca el código. Ver P3.
- **S6 · Borrador como texto JSON:** §8.3 dice «Vigente vs borrador con diff» sin fijar cómo se edita, y la Spec no fija las
  claves de `contenido`; un `textarea` con el JSON es lo único que no inventa un esquema. Ver P5.
- **S7 · Motivo sin emergencia:** opcional (`null` o vacío se guarda tal cual); la Spec lo exige solo con emergencia
  (RF-36, §6.3). Ver P6.
- **S8 · Textos nuevos de la pantalla** (no están en la Spec; los propone esta spec y Sergio puede cambiarlos): «Parámetros»,
  «Versión <n>», «(hora de Chile)», «Todavía no hay parámetros vigentes.», «Cambios frente a la vigente», «Campo»,
  «Vigente», «Borrador», «Sin cambios frente a la vigente.», «El borrador no es un JSON válido.», «Motivo», «Emergencia»,
  «Publicando…» y el toast de éxito «Publicaste la versión <n>.». «Publicar versión» es literal de §8.3. Ver P3.
- **S9 · Dependencia de RF-20:** la tabla `parametros` con las columnas de §6.3, `version` con secuencia y `creado_en` con
  `now()` llega en `0012_radar_esquema.sql` (bloque 1); `creado_por` es del tipo que elija ese constructor
  (`01-spec-RF-20.md` S6), y C3 lo compara como texto si hace falta.

## 7. Preguntas abiertas
- P1 · ¿«El mismo mes» se cuenta en UTC (S4) o en hora de Chile? La diferencia son 3–4 horas en el cambio de mes. ·
  **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-36 («mismo mes», sin zona) · RNF-07; mientras, S4.
- P2 · ¿Se guarda en `parametros` que una versión fue de emergencia (columna `emergencia`, S2)? · **Bloquea:** no ·
  **Se resuelve con:** Spec §6.3 (no la lista) · §6.4 (argumento `emergencia`); mientras, S2.
- P3 · ¿Quieres un texto propio cuando ya publicaste este mes (propuesta: «Ya publicaste una versión este mes. Para publicar
  otra, marca Emergencia y escribe el motivo.») en vez del mensaje canónico? ¿Te sirven los textos de S8? · **Bloquea:** no
  · **Se resuelve con:** Spec §8.1 (mensaje canónico) · §8.3 (solo fija «Publicar versión»); mientras, S5 y S8.
- P4 · ¿El lector ve el botón «Publicar versión» (la base igual lo rechaza) o se le oculta? · **Bloquea:** no · **Se resuelve
  con:** Spec §8.3 (no distingue rol) · Spec §6.1 (`es_lector()` solo lee); mientras, el botón se muestra a todos.
- P5 · ¿Editar el borrador como texto JSON (S6) te sirve, o prefieres un formulario por campo (exige fijar en la Spec las
  claves de `contenido`)? · **Bloquea:** no · **Se resuelve con:** Spec §8.3; mientras, S6.
- P6 · ¿El motivo es obligatorio también sin emergencia? · **Bloquea:** no · **Se resuelve con:** Spec §4.3 RF-36 y §6.3
  (lo piden solo con emergencia); mientras, S7.

## 8. Fuera de la Spec
- «Nunca después de una pérdida» (Spec §1.5 regla 9) no tiene regla ejecutable (¿qué pérdida, en qué plazo?) ni está en el
  «Listo cuando» de RF-36: la RPC no lo comprueba.
- La Spec no dice de dónde sale la primera versión de `parametros` (¿copia de `packages/backtest/config/params.yaml`?), y
  RF-23 y RF-25 la necesitan vigente para operar. Esta RF permite publicarla desde la pantalla; sembrarla queda fuera.
- Cuántas emergencias caben en un mes: la Spec no pone tope; la RPC acepta toda emergencia con motivo.
- Publicar una versión idéntica a la vigente: la Spec no lo prohíbe; el diff muestra «Sin cambios frente a la vigente.» y la
  RPC la acepta (gasta el cambio del mes).
