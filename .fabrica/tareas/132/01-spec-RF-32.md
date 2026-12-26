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
