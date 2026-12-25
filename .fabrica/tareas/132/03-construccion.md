# Construcción · tarea 132 · bloque 8/10 (RF-32 a RF-36) · vuelta 2
Estado: LISTA

Bloque «IF-02: señales, posiciones, journal, sistema, parámetros». Sin commit (lo hace el director).

## Archivos
Vuelta 2: solo la primera fila. Las demás son de la vuelta 1 y no cambian.

| Ruta | A/M/D | Qué y por qué |
|---|---|---|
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
| apps/dashboard/components/radar/tarjeta-senal.tsx | A | RF-32: tarjeta, validaciones, explicación (Claude o `plantillaSenal` importada), checklist, gráfico, Ejecuté/Ignoré con Regla D |
| apps/dashboard/components/radar/grafico-tradingview.tsx | A | RF-32 y RF-33: un solo widget (`configuracionGrafico`, `configGrafico`, atribución) |
| apps/dashboard/lib/radar/senales.ts | A | RF-32: tipos, `inicioDelDiaEnChile`, `cargarSenales`, `aplicarCambio`, `suscribirSenales`, `resumenValidaciones` |
| apps/dashboard/lib/supabase/navegador.ts | A | RF-32: `crearClienteNavegador` con `createBrowserClient` |
| apps/dashboard/lib/supabase/servidor.ts | M | RF-32: `configuracionPublica()` (misma `configuracion()` de siempre) |
| apps/dashboard/lib/formato.ts | M | RF-32 y RF-35: `decimalesDe`, `decimalesPrecio`, `precio`, `horaDeNuevaYork`, `fechaSola` |
| apps/dashboard/lib/radar/posiciones.ts | A | RF-33: `leerPosiciones()`, tipos de las vistas, `TEXTO_REGLA` |
| apps/dashboard/app/radar/posiciones/page.tsx | A | RF-33: sesión, lectura, vista o canónico |
| apps/dashboard/app/radar/posiciones/acciones.ts | A | RF-33: `cerrarPosicion` → `rpc('cerrar_posicion')` con los seis argumentos |
| apps/dashboard/components/radar/tabla-posiciones.tsx | A | RF-33: barra, apalancamiento, margen y tabla; «Cerré» (`<details>`) y gráfico por fila |
| apps/dashboard/components/radar/formulario-cierre.tsx | A | RF-33: `VistaFormularioCierre` + `FormularioCierre` (Regla D, toast) y `MOTIVOS_CIERRE` (ver Desvíos) |
| apps/dashboard/lib/radar/journal.ts | A | RF-34: filtro, etiquetas, `fechaDeChile`, `decimalChile`, `csvContador` |
| apps/dashboard/app/radar/journal/page.tsx | A | RF-34: tabla filtrable por GET, enlaces a CSV y métricas |
| apps/dashboard/app/radar/journal/contador.csv/route.ts | A | RF-34: CSV del contador (BOM, `;`, coma, `\r\n`, `no-store`) |
| apps/dashboard/lib/radar/metricas.ts | A | RF-34: `COLUMNAS_METRICAS`, `mesValido`, `mesElegido`, `etiquetaMes`, `etiquetaCombinacion` |
| apps/dashboard/app/radar/metricas/page.tsx | A | RF-34: métricas del mes, selector y «Propuestas de pausa» (ámbar, icono y texto) |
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
| apps/dashboard/components/radar/formulario-parametros.tsx | A | RF-36: borrador, diff en vivo, motivo, emergencia, Regla D |
| apps/dashboard/components/ui/textarea.tsx | A | RF-36: `Textarea` nativo con el estilo de `Input` |
| scripts/n8n/plantillas.ts | M | Solo tipo: `evaluacion?: … \| null \| undefined` en `EntradaCerrar` (ver Desvíos) |

## Criterios → test que lo cubre
**Vuelta 2:** `pnpm exec vitest run` en `apps/dashboard` da **48 archivos y 140 de 140 casos en verde** (el C6 de IF-01 ya
lo acotó el probador-rojo en `3236c3b`); `pnpm typecheck` verde. pgTAP con stubs (ver «Pendientes»): 0013 65/65 y 0022 34/34.
El mapeo de abajo es el de la vuelta 1 y no cambia.

Vuelta 1: vitest con `pnpm exec vitest run` en `apps/dashboard`: **los 28 archivos del candado en verde** (139 de 140 casos del
dashboard; el que falla es de IF-01, ver «Tests que creo mal»). `pnpm typecheck` verde; `pnpm build` del dashboard verde.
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
- **pgTAP:** NO VERIFICABLE con `pnpm supabase test db` en la nube (sin Docker); lo mide el job `pgtap` del CI. Como
  adelanto corrí los tres archivos en un Postgres 16 desechable con stubs (roles, `auth.uid()`, Vault y `net` de juguete,
  `avisar_n8n` simplificado y un pgTAP mínimo) sobre 0001, 0002, 0006, 0012 y las tres migraciones nuevas: 42/42, 42/42
  y 34/34 en «ok». No reemplaza al CI.
- CE: `node scripts/fabrica/base-vigente.mjs revisar --spec …/01-spec.md` sale 0 (solo avisos de los JSON de n8n de otro
  bloque) · `brain:check` 0 errores · `spec:check` 0 errores · `portabilidad:check` sin fallas.

## Pendientes del aprobador (vuelta 2 o 3)
- **[probador-rojo] `app/backtest/integracion.test.tsx` · C6 alcanzaba a IF-02** → lo atendió el probador-rojo (test del
  candado, commit `3236c3b`; yo no lo toqué). Verifiqué: `pnpm exec vitest run app/backtest/integracion.test.tsx` da 5/5;
  con una línea `// CONTRAPRUEBA x.rpc(` agregada a propósito en `app/backtest/page.tsx`, C6 vuelve a fallar
  (`AssertionError … not to match /\.(rpc|insert|update|…)/`); quité la línea y vuelve a 5/5 (el archivo quedó igual, `git status` no lo lista).
- **[RF-36 · C2] `supabase/tests/0013_radar_decidir_senal.test.sql`** → solo el dato del escenario «sin portafolio», sin
  tocar ninguna aserción: `update public.parametros set vigente = false where vigente;` antes del insert (línea 260) y
  `update public.parametros set vigente = true where motivo = 'prueba';` después del delete (línea 275). `grep -n "set vigente"`
  muestra las dos líneas (260 y 275). Corrida en un Postgres 16 desechable, fuera del repo (stubs de roles, `auth`,
  `storage`, `realtime`, `vault`, `net` y `cron`; las líneas `create extension pg_cron/pg_net` se omiten en la copia; pgTAP
  mínimo), con las 22 migraciones y la semilla: **0013 → 65/65 ok** · **0022 → 34/34 ok** · contraprueba: el 0013 de `HEAD`
  (sin el cambio) se corta en la línea 260 con `duplicate key value violates unique constraint "parametros_una_vigente"`.
  No reemplaza al job `pgtap` del CI.

## Desvíos
- **Vuelta 2 · `supabase/tests/0013_radar_decidir_senal.test.sql` (bloque 1, fuera de la §4 de este bloque):** lo pidió el
  aprobador. Con el índice único parcial `parametros_una_vigente` (0022, RF-36 C2) el escenario «sin portafolio» ya no podía
  tener dos filas vigentes; se apaga la de partida mientras dura y se devuelve después. Mismo patrón que ya usa
  `0020_radar_riesgo_abierto.test.sql` (líneas 86 y 95). Va a los pendientes del PR.
- **Vuelta 2 · `supabase/functions/detectar/deno.lock` sin seguimiento:** ya estaba sin seguimiento en la carpeta de trabajo
  al empezar esta vuelta (lo genera `pnpm deno:check`; nunca estuvo en ningún commit). Lo borré para que no entre al commit,
  igual que en la vuelta 2 del bloque 7.
- **Números de migración (S11 de RF-33, S1 de RF-35 y RF-36):** RF-33 → `0020`, RF-35 → `0021`, RF-36 → `0022` (las
  specs decían 0021, 0021 y 0022; la última en `dev`+rama era 0019). Va también a los pendientes del PR.
- **`scripts/n8n/plantillas.ts` (fuera de §4):** al importarlo desde el dashboard (RF-32 C6) su tipo `EntradaCerrar`
  rompía `pnpm typecheck` (TS2379 por `exactOptionalPropertyTypes`). Agregué `| undefined` al tipo de `evaluacion`: solo
  tipo; la transpilación del workflow no cambia (el test RF-31 C18 de `scripts/n8n/workflows.test.mjs` sigue verde, 39/39).
- **`MOTIVOS_CIERRE` vive en `components/radar/formulario-cierre.tsx` y no en `lib/radar/posiciones.ts`** (§4 de RF-33 lo
  ponía ahí): `posiciones.ts` importa `servidor.ts` (`next/headers`) y el formulario es de cliente; con el import, `next build`
  fallaba. `TEXTO_REGLA` sí quedó en `posiciones.ts`.
- **Datos del pgTAP de RF-33:** el contenido de `parametros` lleva además `"clusters": {}` y `"anti_usd_largos": []`, porque
  el trigger `limite_posiciones()` (RF-25) rechaza abrir posiciones sin ellos. La estrategia es `E1` (la de la semilla).
- **Criterios de diff que no pueden quedar vacíos, por otros bloques o por las hermanas:**
  - RF-32 C21: `git diff --name-only origin/dev...HEAD -- apps/dashboard/package.json pnpm-lock.yaml …` lista los dos
    archivos, pero los cambió el bloque 4/7 (`@sentry/nextjs` de RF-37), no este bloque; aquí no se tocaron.
  - RF-34 C17: su `git diff --stat` de `lib/formato.ts` y `lib/supabase/servidor.ts` no puede quedar vacío, porque RF-32
    (C19, C20) y RF-35 (C8) piden cambiarlos en el mismo bloque, y `components/ui/textarea.tsx` lo pide RF-36. La spec de
    RF-34 se escribió antes que sus hermanas. Además trae el `package.json` del bloque 4/7.
- **Textos que la Spec no fija y elegí yo** (además de los de S5/S8 de cada spec): «Señales», «Posiciones», «Journal»,
  «Sistema» como títulos; «Checklist de 5 puntos»; «Elige el motivo» (opción vacía del motivo de cierre); «Estado»,
  «Mes», «Filtrar» y «Ver» en los formularios GET; «Borrador (JSON)» y «Vigente»; «Publicaste la versión.» si la RPC no
  devuelve la versión.
- La cabecera de la tarjeta repite «🟢 SEÑAL» también en una señal `vencida` (C9 lo pide); en la práctica una vencida sale
  de las activas por Realtime.

## Tests que creo mal (no los toqué: decide el aprobador)
- **Vuelta 2:** ninguno nuevo. Los dos de la vuelta 1 (abajo) quedaron resueltos: el C6 de IF-01 lo acotó el probador-rojo y
  el escenario de 0013 lo ajusté yo por pedido del aprobador (ver «Pendientes»).

Vuelta 1:
- **`apps/dashboard/app/backtest/integracion.test.tsx` › «C6 · la consola entera es de solo lectura»** (IF-01, Tanda 1, ya en
  `dev`): recorre todo `app/`, `components/` y `lib/` del dashboard y prohíbe `.rpc(`. IF-02 necesita `.rpc(` por spec
  (RF-32 C17/C21, RF-33 C14/C21, RF-35 C13, RF-36 C19) en `app/radar/**/acciones.ts`, así que este caso falla. Propongo
  acotarlo a lo de IF-01 (excluir `app/radar`, `components/radar` y `lib/radar`, o recorrer solo `app/backtest`,
  `components/backtest`, `lib/backtest` y los compartidos). Es un test de otra tarea: lo decide el aprobador o INT-1.
- **`supabase/tests/0013_radar_decidir_senal.test.sql` (bloque 1), líneas 258–260:** inserta como `postgres` una segunda
  fila de `parametros` con `vigente = true` mientras la primera sigue vigente. RF-36 C2 exige justo lo contrario (a lo sumo
  una vigente, `23505`), así que con `0022` ese `insert` falla y el archivo 0013 se corta en el job `pgtap`. Propongo, en
  ese test, `update public.parametros set vigente = false where vigente;` antes del `insert` y devolver la vigente después
  del `delete` de la línea 270. No es mío (candado del bloque 1).
