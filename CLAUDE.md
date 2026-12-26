# CLAUDE.md — Radar de Oportunidades (IF-01 Consola de Backtest · IF-02 Dashboard del Radar)

> Reglas que aplican **siempre**, en cada sesión y cada subagente. Lo de una carpeta está en su `CLAUDE.md`
> (`docs/`, `.claude/hooks/`); qué leer antes de tocar cada cosa, en **`docs/brain/INDICE.md`**; las reglas
> operativas RO-xx, por tema, en `docs/brain/reglas/`.

## Contexto del repositorio

Sistema personal de swing trading en gráfico diario: primero un **backtest** honesto (Tanda 1, IF-01) y, solo si una
estrategia aprueba fuera de muestra (Puerta 1), un **radar** que vigila, avisa y registra (Tanda 2, IF-02).
**El sistema nunca opera solo.** Se construye con la Software Factory de `smorales-ia/if-ejecutiva`, instalada en
este repo (`docs/brain/fabrica.md`); el producto es independiente de ella (Spec §12.6).

- Monorepo **pnpm 9.15** · Node 22 · TypeScript 5.7.3 · Vitest 4.1 · Next.js 16.2 (App Router) en `apps/dashboard`
- **Supabase** (Postgres, Auth magic link, Storage, Edge Functions, pg_cron, Vault) es el cerebro · **n8n** solo
  transporta y avisa · TradingView (Pine v6) · OANDA · Resend · Pushover · Claude API · Sentry · Doppler · Vercel
- Ambientes **dev → prd**, sin qa: Supabase `iapro-dev` (`dev`); prd (`main`) se crea al pasar a producción
  (`docs/brain/ambientes.md`, [ADR-004](docs/brain/decisiones/ADR-004-dos-ambientes-dev-prd-sin-qa.md))

**Idioma:** todo lo que se le dice a Sergio (dueño del producto, no técnico) va en español de Chile simple (tuteo),
sin excepción: avisos, recaps, preguntas, PR y botones, aunque lo leído venga en inglés.

## Cómo trabajar en este repo

1. **Al empezar:** `docs/brain/INDICE.md` → la fila de lo que vas a tocar → su archivo en `docs/brain/reglas/`.
   **Antes de proponer cualquier comando de terminal, lee `docs/brain/reglas/comandos.md`.**
2. **La Spec** (`docs/_md/Radar_Especificacion_Proyecto_v1_2_13.md`, única y normativa) se lee por el mapa
   (`docs/brain/spec-mapa.md`, skill `leer-spec`), nunca entera. Lo que no está en la Spec no se construye.
3. **Una RF por tarea.** Excepciones: las tres tandas de la Spec §16.4 (Backtest, Radar y Ajustes del Radar), cada
   una en un PR con fase «solo specs» y bloques (§3.4 · §4.5 · §4.7).
4. Trabaja en una rama propia (`fabrica/<N>-<slug>` o `claude/<slug>`) desde `dev` y abre PR a `dev`; nunca push
   directo ni forzado a `dev` o `main`; el merge lo pide Sergio o el auto-merge con gate verde.
5. Gate limpio antes del merge (`factory.config.json` → `gate.completo`), en la nube o en el CI; en el PC de Sergio
   no se compila ni se instalan dependencias.
6. **En la nube nadie responde preguntas** (hook `nube-sin-preguntas.mjs`): aplica la Spec; si no está cubierto,
   `BLOQUEADO: <causa>` y sigue.
7. Las decisiones de producto son de Sergio (una regla de trading, un umbral, un activo, un texto): se marcan
   `BLOQUEADO: decisión de producto — <pregunta>`, nunca las toma un agente (Spec §16.6).
8. **Sergio no está frente a ninguna pantalla** (ni PC ni celular): se le consulta solo lo estrictamente necesario (un
   secreto que falta, dinero, lo destructivo fuera del repo, el merge a `main`, una decisión de producto) y nunca de a
   una ni a mitad de camino: lo bloqueado queda `BLOQUEADO` con su PR borrador, lo demás se termina y las preguntas van
   juntas en el informe final. Un requisito ambiguo se construye con el supuesto escrito en la spec; él corrige en la
   revisión. Vale también en una sesión manual del PC (regla de la fábrica «interacción nula», desde la versión 1.1.11).

## Reglas del proyecto que ninguna tarea cambia (Spec §1.5)

Un solo código (`packages/radar-core`) para backtest y radar · la señal la decide código determinista y Claude no
cambia números (RN-40) · el sistema avisa y propone, nunca ejecuta · riesgo 1 % con escalera, 3 posiciones, 1 por
clúster · nada interactivo ni nuevo en el camino crítico · toda señal queda en el journal · el stop solo se mueve a
favor · parámetros versionados, una vez al mes · **la base es el cerebro, n8n solo transporta, la UI solo muestra**.

## Arquitectura de datos

- **RLS en todas las tablas**; escrituras solo por RPC `security definer` o service role; la UI lee con la clave
  `publishable` (Server Components + RPC). Nunca `UPDATE` directo a `senales`, `posiciones`, `parametros`.
- **Migraciones** en `supabase/migrations/NNNN_*.sql` con pgTAP; nunca cambios en el panel. Las aplica solo GitHub
  Actions (`.github/workflows/supabase-deploy.yml`) al llegar a `dev` y `main`.
- Tests con **mocks** del cliente de Supabase, de n8n, de Resend, de Pushover y de Claude; fixtures congelados, sin red
  (DE-12, RT-08). **Nunca se escribe a prd** desde tests, scripts o sesiones.
- Secretos en Doppler (workplace `iapro`, proyecto `iapro`) y Vault; copias por environment en GitHub. Nunca leer ni
  imprimir un secreto: se verifica por nombre y largo.
- Detalle: skills `plataforma-datos`, `plataforma-automatizacion`, `stack-app` · `docs/brain/supabase.md`.

## Interfaz (Spec §8.1)

Next.js App Router · Server Components por defecto · Tailwind v4 con tokens en `@theme` (nunca `tailwind.config.*`) ·
shadcn sobre `@base-ui/react`, **nunca Radix** ni `asChild` · paleta teal `#0F766E`, semáforo verde `#15803D`, ámbar
`#D97706`, rojo `#B91C1C`, siempre con texto o icono. **Regla D:** todo botón que escriba queda `disabled` en vuelo
con `Loader2` y gerundio con `…`; resultado por toast sonner + Alert destructive. Mensaje canónico de error: **«No
pudimos completar la acción. Intenta nuevamente en unos segundos.»** Español con tildes, tuteo, sin exclamaciones.

## Comandos, tests y dependencias

- Scripts de `package.json`: `typecheck` · `lint` · `test` · `test:hooks` · `deno:check` · `brain:check` ·
  `spec:mapa` · `spec:check` · `portabilidad:check` · `build` · `supabase` (CLI fijada). Cuándo y cómo:
  `docs/brain/reglas/comandos.md`. Mientras no haya paquetes, los pasos del producto avisan y salen en verde.
- Tests co-ubicados (`*.test.ts`), sin carpetas `tests/`; `node --test` para los `*.check.mjs`; pgTAP en `supabase/tests/`.
- Dependencias nuevas con versión exacta y solo si la spec lo dice; las heredadas con `^` las fija `pnpm-lock.yaml`.
  Después de tocar `package.json`: `pnpm install --lockfile-only` y `pnpm install --frozen-lockfile` donde se compile.

## Convención de commits

`<tipo>(<scope>): <descripción imperativa breve>` + cuerpo opcional + `Refs: <RF-xx | RN-xx | DE-xx | issue #>`.
Scope: `backtest` para IF-01, `radar` para IF-02 y para todo lo demás. Tipos: `feat` · `fix` · `refactor` · `docs` ·
`test` · `chore` · `perf` · `style`.

## Cosas que Claude Code NO debe hacer

- Escribir a prd ni al viejo `iapro-qa`; correr `supabase db push`, `db reset --linked` o `functions deploy` desde una sesión.
- Cambiar una regla de trading (RN), un parámetro pre-registrado (`packages/backtest/config/**`), un criterio de
  aprobación o un archivo de `pine/` sin una tarea que lo pida y el OK de Sergio.
- Descargar datos de mercado en la nube de la fábrica (Stooq, Dukascopy, Binance): eso es Actions o el PC (RT-12).
- Leer o imprimir valores secretos; llevar un secreto de prd a dev.
- Crear el proyecto Supabase prd, comprar TradingView u otro servicio: lo decide y lo hace Sergio.
- Nombrar en el producto a la empresa o las plataformas del proyecto de origen de la fábrica (RT-13).

## Cosas que Claude Code SÍ debe hacer

- Reutilizar `radar-core` antes de escribir otra copia de un indicador, un cálculo de tamaño o una regla.
- Registrar cada decisión nueva: la de **producto** en la Spec (su sección, con bump de versión y `pnpm spec:mapa`);
  la de arquitectura u operación como ADR en `docs/brain/decisiones/`.
- Dejar una captura en `.fabrica/sesiones/<AAAA-MM-DD>-<slug>.json` al cerrar una sesión con inconvenientes
  (`docs/CLAUDE.md` §Bitácora). **Nunca** escribir `docs/aprendizajes.md`: lo escribe solo el bibliotecario.
- Marcarle a Sergio, en pantalla, el botón exacto que debe apretar (merge, secreto, variable, inicio de sesión); él
  solo pega secretos y aprieta el último botón.

<!-- fabrica · metodologia · inicio (la pone instalar.mjs; se cambia en .fabrica/metodologia.md por PR a la fábrica, no aquí) -->
## Metodología de trabajo del responsable (fábrica · DF-111 · DF-112)
@.fabrica/metodologia.md
<!-- fabrica · metodologia · fin -->
