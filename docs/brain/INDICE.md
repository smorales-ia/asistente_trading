# Índice del brain · «si tocas X, lee Y»

Punto de entrada para cualquier sesión, local o en la nube. `CLAUDE.md` tiene las reglas que aplican siempre; aquí
está **qué leer antes de tocar cada cosa**. Si algo choca, manda la Spec (`docs/_md/Radar_Especificacion_Proyecto_v1_2_15.md`).

## Antes de empezar cualquier tarea

1. [reglas/comandos](reglas/comandos.md) — antes de proponer cualquier comando de terminal.
2. Este índice → la fila de lo que vas a tocar → sus reglas RO-xx en [reglas/](reglas/README.md).
3. Las decisiones vigentes: [decisiones/](decisiones/README.md) (un ADR nuevo toma el número siguiente a la última
   fila de «Decisiones de este repo»; las de la fábrica son DF-nnn y viven en `.fabrica/brain/`).
4. Al citar una fuente, da su ruta desde la raíz: la skill `<nombre>` es `.claude/skills/<nombre>/SKILL.md`; un
   ADR, `docs/brain/decisiones/ADR-nnn-….md`.

La bitácora (`docs/aprendizajes.md`) **no** se lee al inicio: es historia de incidentes y estado de tareas.

## Qué leer según lo que toques

| Si tocas… | Lee primero |
|---|---|
| Requisitos de cualquier interfaz o regla de trading | **[spec-mapa](spec-mapa.md)** (ver «Cómo leer la Spec» abajo). Zonas: Spec §1.5 (reglas fijas) · §2.3 (decisiones DE-xx) · §3 (IF-01 Backtest) · §4 (IF-02 Radar) · §5 (estrategias y RN) · §6 (datos) · §13 (índice de RN) · §15 (pendientes D-xx) |
| El núcleo `packages/radar-core` (indicadores, estrategias, motor, riesgo, tamaño, guardián, estadística) | Spec §2.2, §3.4 bloques 1–4, §5 entera por el mapa · skill `stack-app` §Paquetes · [ADR-002](decisiones/ADR-002-backtest-en-typescript.md) (TypeScript, una sola implementación; propiedades que todo motor prueba) · RT-01 (sin `node:*`, `deno check`) · el freno del viernes (RN-12, RN-37) y el veto macro (RN-13) viven en `motor/vetos.ts` (`bloqueaViernes`, `vetoMacro`) y los aplica `motor/simular.ts` en `decidir` (el viernes se mira en la vela de llenado, `velas[i + 1]`) · una regla del radar que copia una del backtest: [RO-06](reglas/tests.md) (su prueba de paridad mira la misma vela, la corrida siguiente y la ventana sin historia) |
| El backtest `packages/backtest` (descargas, matriz, informe, pre-registro) | **[reglas/corrida](reglas/corrida.md)** (RO-01: un proceso largo se reanuda desde donde quedó · RO-02: la corrida la lanza Sergio en Actions, el dato bloqueado por IP sale del PC, la sesión solo vigila y arregla) · Spec §3 (RF-01…RF-18) y §5.3–§5.8 · DE-12 (las corridas completas van en Actions o en el PC; la fábrica solo prueba con fixtures) · skill `stack-app` §Paquetes y §Tests y gate (tests sin red, fixtures congelados) · `packages/backtest/config/**` es riesgo alto (pre-registro) · qué combinación tiene velas (y cuál se omite por falta de datos, p. ej. índices en 4h): la tabla `ORIGEN` de `packages/backtest/src/velas/origen.ts`, que filtra el plan de la matriz · de qué fuente sale cada serie, y el empalme de BTC (Bitstamp → Binance, SC-24), también en `ORIGEN`: lo arma `velas/construir.ts` y la costura queda en `data/manifest.json` (`datos/manifiesto.ts`) |
| Una tabla, una RPC, un trigger, una política RLS o una migración (`supabase/**`) | Spec §6 · [supabase](supabase.md) · skill `plataforma-datos` · [reglas de datos](reglas/datos.md) (RO-04 · RO-08, también para los prompts sembrados por migración) · `.github/README.md` §Supabase (cómo se aplica a dev y prd; los pgTAP corren en el PR con `supabase-test.yml`) · los `deno.lock` de `supabase/functions/` no se versionan: cada `deno.json` lleva `"lock": false` (falta en `detectar`, issue pedido `proyecto/edge-function-deno-sin-lock-false`); si el gate deja uno sin seguimiento, se borra antes del commit |
| El dashboard `apps/dashboard` (IF-01 sin v0; IF-02 según D-12) | Spec §8 (§8.1 reglas, §8.2 IF-01, §8.3 IF-02, §8.4 procedimiento v0 solo para IF-02) · DE-07 · skill `stack-app` §Innegociables · skill `reglas-proyecto` §Regla D y §Mensajes · `docs/_sync_v0/<pantalla>/` (referencia visual) · lo que se ve: [reglas/interfaz](reglas/interfaz.md) (RO-07, el ámbar solo en icono o borde) · capa de servidor (`proxy.ts`, layouts, Server Actions, Route Handlers, magic link): skill `stack-app` §Pantalla y servidor; su seguridad (claves, `NEXT_PUBLIC_*`, sesión en cada página, errores al navegador): skill `plataforma-datos` §Qué mira cada agente y `reglas-proyecto` §Mensajes; **la capa de servidor no tiene archivo de reglas propio en `reglas/`**: no lo busques |
| Un workflow de n8n, Resend, Pushover, el calendario macro | Spec §9 y §7.4 · skill `plataforma-automatizacion` (n8n solo transporta; nunca el webhook de TradingView) · qué credenciales usa cada workflow: la tabla de Spec §9.2 (`RD-informe` llama a Claude Batch con `RD-supabase-service`, §4.6 RF-28); si la skill dice otra cosa, manda la Spec · las pruebas de `scripts/n8n` ya corren en el gate (`scripts/producto/gate-paso.mjs`, paso `test`; su caso en `gate-paso-n8n.check.mjs`) · para revisar un nodo Code, el diff del JSON deja el `jsCode` en una sola línea: se extrae `parameters.jsCode` de la base y de HEAD (`git show <base>:<json>`) a dos archivos del scratchpad y se comparan con `diff` (con la ruta del JSON escrita entera, no en una variable) |
| TradingView, Pine, el webhook `ingest`, OANDA | Spec §7.2, §7.3, §7.5, DE-05 · RT-05, RT-06 · `pine/**` y `supabase/functions/ingest/**` son riesgo alto |
| Claude API (redactor de señales, informe mensual) | Spec §7.8 · RT-07 · RN-40 (Claude no cambia ningún número) |
| Variables, secretos, Doppler, GitHub Environments, la nube | [ambientes](ambientes.md) · [ADR-004](decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md) (solo dev y prd, sin qa) · la clave `secret` de Supabase fuera de Actions: las órdenes de `packages/backtest/src/cli.ts` (y `datos/semilla.ts --subir`) hablan con Supabase en Actions o en el PC de Sergio con Doppler `dev`, contra `iapro-dev` (DE-12, RT-12; #69); nunca en la nube de la fábrica ni en la UI |
| Ramas, PR, permisos, hooks (`.claude/**`) | [fabrica](fabrica.md) · `.claude/hooks/CLAUDE.md` · DF-006 y DF-008 de la fábrica |
| El chequeo de cada PR (CI, `.github/**`) | `.github/README.md` · DF-014 de la fábrica · los pasos del producto: `scripts/producto/gate-paso.mjs` · un chequeo nuevo del producto (aviso o prueba) entra al gate solo con crear `scripts/producto/<x>.check.mjs`: `pnpm test:hooks` corre todos (`scripts/producto/test-hooks.mjs`), sin tocar `package.json` ni `factory.config.json` |
| Un workflow del producto que aún vive fuera de `.github/` (`packages/backtest/ci/*.yml`: la fábrica no escribe `.github/` y una persona lo copia) | Se revisa con las reglas de `.github/README.md` como si ya estuviera en `.github/workflows/` · `riesgo.mjs` todavía no lo nombra: el revisor de riesgo lo sube a medio por juicio (issue pedido `factory/riesgo-workflow-fuera-de-github`) · si la copia en `.github/workflows/` ya existe, cambiar el de `ci/` deja rojo el test de copia idéntica (C26 de `packages/backtest/src/corrida/workflow.test.ts`) hasta copiarlo: la spec pone la copia en su §4, la construcción cierra BLOQUEADA en ese paso y el commit de la copia dice dónde está el OK de Sergio (#30, #134, #49) |
| La fábrica instalada aquí (versión, qué se adaptó, qué pruebas no corren, cómo actualizarla) | [fabrica](fabrica.md) · `.fabrica/README.md` · DF-028 y DF-039 de la fábrica · FA-150 en [reglas/fabrica](../../.fabrica/brain/reglas.md) (si cambias un archivo de la fábrica, `scripts/fabrica/**` incluido, en el mismo PR regeneras `.fabrica/manifiesto.json` con `node scripts/fabrica/manifiesto.mjs generar`) |
| Lo propio del proyecto dentro de la fábrica (`factory.config.json`, las 4 skills de proyecto) | Spec §16.1 y §16.2 · skill `fabrica` (`.claude/skills/fabrica/referencia.md`) · `factory.config.json` es riesgo alto y bajo candado |
| Factory en la nube (etiqueta `fabrica`, rutinas «Fábrica» y «Reanudador», disparo) | [rutinas-fabrica](rutinas-fabrica.md) · `.github/README.md` §Auto-merge |
| Puesta en marcha que hace Sergio (secretos, rutinas, merges de la Fase 0) | [visita-1](visita-1.md) · Spec §16.3 |
| Guiar a Sergio en pantalla (un botón, un secreto que pega, un merge, una rutina, v0) | [sergio-en-pantalla](sergio-en-pantalla.md) |
| La llave de tanda (`.fabrica/llave.json`, hoy no existe: cada tanda abre la suya y su PR la borra al entrar a `dev`) y su plan | `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` (`radar-tanda1-20261125`) · `docs/_planes/PLAN_TANDA3-AJUSTES-RADAR-20261229.md` (`radar-tanda3-20261229`, borrada por el PR 155) · skill `fabrica` §Con llave |
| Un pedido grande en un solo PR (issue «Tanda:», fase «solo specs», bloques) | Spec §16.4 (texto de los tres issues: Backtest, Radar y Ajustes del Radar) · §3.4, §4.5 y §4.7 (bloques) · skill `fabrica` §Tanda · DF-041 de la fábrica |
| Aprendizaje de la fábrica (capturas, bibliotecario, libro mayor, batería ciega) | `.fabrica/README.md` · `.claude/agents/bibliotecario.md` · [pruebas/bateria-ciega.json](pruebas/bateria-ciega.json) |
| Portabilidad del producto (instalarlo en otra empresa sin la fábrica) | Spec §12.6 y RNF-11 · `scripts/producto/portabilidad.check.mjs` (RT-13) · `docs/INSTALL.md` (la guía de instalación sin la fábrica) |
| Documentos de `docs/` (Spec, bitácora, fuentes) | `docs/CLAUDE.md` |
| Tests | skill `stack-app` §Tests y gate · FA-06, FA-97 y FA-134 en [reglas/fabrica](../../.fabrica/brain/reglas.md) |

## Cómo leer la Spec (nunca entera)

1. Busca en el mapa sin leerlo entero: `Grep "^\| RF-05" docs/brain/spec-mapa.md` (un ID) o
   `Grep "^\| §6.2 " docs/brain/spec-mapa.md` (una sección). Da la línea inicial y cuántas líneas tiene.
2. Lee solo ese tramo de la Spec: `Read` con `offset` = línea inicial y `limit` = nº de líneas. Para una RN usa la
   columna §13 del mapa (dónde se enuncia).
3. No leas la portada ni el historial (líneas 1–40) salvo que la tarea sea de versiones.

Los `DE-xx` no tienen fila propia en el mapa: busca la fila `§2.3` y lee esa tabla (DE-12, p. ej., en su última fila).

Trampas de IDs: los `D-xx` son **pendientes** de §15, no decisiones (las decisiones son `DE-xx`, §2.3); las `RN-xx` son
reglas de **trading**, no de interfaz; `INT-1` es el bloque de integración de una tanda, no una RF.

## Mantener el brain

- Al cambiar la Spec: `pnpm spec:mapa` y commitear el mapa en el mismo commit. `pnpm spec:check` falla si el mapa
  quedó viejo o si brain o código citan un § o un nombre de Spec que no existe.
- `pnpm brain:check` revisa enlaces, rutas, versiones, numeración de reglas y ADR, datos con fecha vieja y tamaños.
  Errores cortan; avisos informan. Las reglas y decisiones de la fábrica (FA-nn, DF-nnn) viven en su propio cerebro,
  `.fabrica/brain/`, y se citan por ese número ([fabrica](fabrica.md) §Dos cerebros).
- Una decisión nueva → un ADR ([formato](decisiones/README.md)). Un dato que cambia → se corrige en el archivo del
  tema. Lo que solo vale para una carpeta va en el `CLAUDE.md` de esa carpeta.
- La memoria local de Claude en el PC de Sergio **no la ve la nube**: lo que deba saber una sesión en la nube se
  escribe aquí.
