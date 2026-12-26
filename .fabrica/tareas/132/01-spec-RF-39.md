BLOQUEADO: candado — RF-39 ya está casi entero en `.github/workflows/supabase-deploy.yml`; lo que falta (`supabase db lint` en el PR y que el despliegue se niegue fuera de `dev` y `main`) solo se escribe en `.github/workflows/`, que ningún agente ni llave abre: ¿aplicas tú en la rama `fabrica/132-radar-oportunidades-en-vivo` los dos cambios de abajo (sí / no, RF-39 queda como está)?

# Spec · tarea 132 · RF-39 · Despliegue de Supabase por Actions (bloque 9 de la Tanda 2)

- **Interfaz:** transversal (CI de Supabase; sin pantalla) · **Tipo:** feat · **Scope:** radar · **Issue:** #132 · **Bloque:** 9/10 «despliegue a prd por Actions»

No es una decisión de producto: es el candado de la fábrica (`referencia.md` §Candado por agente: «Ningún agente toca
`.github/` … una tarea que lo pida queda BLOQUEADO para el responsable»). La llave de tanda tampoco sirve: solo abre
`.github/workflows/fabrica-*.yml` y `recolector.yml` (`.claude/hooks/llave.mjs`, `RUTAS_ABIERTAS`), y este pedido no trae
llave. En una tanda esto no frena a las demás RF. Abajo va el cambio exacto, para que lo pegues tal cual; con tu
respuesta en el issue («Respuestas», DF-047) la spec se rehace y el bloque 9 construye solo lo que está fuera de `.github/`
(la prueba y el brain).

## Cambio propuesto para Sergio (los dos archivos que la fábrica no puede escribir)

1. `.github/workflows/supabase-test.yml`: un paso nuevo entre «Aplicar migraciones y semilla desde cero» y «Correr los
   pgTAP», con la misma condición que sus vecinos:

   ```yaml
         - name: Revisar las funciones SQL (supabase db lint, local)
           if: ${{ steps.tests.outputs.hay == '1' }}
           run: pnpm supabase db lint --level warning --fail-on error
   ```
   Corre contra la base local que el job ya levantó (sin `--linked`, sin `--db-url`, sin secretos). Muestra avisos y
   errores; el PR queda rojo solo con un error.

2. `.github/workflows/supabase-deploy.yml`, job `desplegar`: la línea `if:` pasa a

   ```yaml
       if: ${{ (github.event_name == 'push' || github.event_name == 'workflow_dispatch') && (github.ref_name == 'dev' || github.ref_name == 'main') }}
   ```
   Hoy un «Run workflow» lanzado a mano desde otra rama entra al job con un environment del nombre de esa rama (sin
   secretos, así que solo avisa). Con esta línea el job ni siquiera arranca fuera de `dev` y `main`.

## 1. Objetivo
Que todo PR que toque `supabase/**` solo valide (revisión de migraciones, `supabase db lint` contra una base local y
`deno check` de las Edge Functions en el gate) y que el despliegue a un proyecto de Supabase (`db push` y
`functions deploy`) corra solo al llegar a `dev` (`iapro-dev`) o a `main` (prd, que hoy no existe). Lo usa Sergio, que
mergea; protege a `iapro-dev` y a prd de un cambio sin revisar.

## 2. Contexto (fuentes)
- **Spec §4.3 RF-39** (línea 378): `supabase db push` y `functions deploy` a `iapro-dev` al llegar a `dev` y a prd al
  llegar a `main`, sin qa; `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` y `SUPABASE_PROJECT_REF` solo en los environments
  `dev` y `produccion`. **Listo cuando:** «Un PR solo valida (`supabase db lint`, `deno check`); el deploy corre solo desde
  `dev` y `main`».
- **Spec §12.4** (línea 1020): en un PR solo valida; a `main`, mientras prd no exista, «ese paso avisa y no hace nada».
  **§12.1** (línea 976) y **§12.2** (línea 992): environments `dev` (rama `dev`) y `produccion` (solo `main`).
- **Spec §4.5** (línea 398): bloque 9 «despliegue a prd por Actions» = RF-39.
- **ADR-004**: dos ambientes, sin qa; `supabase-deploy.yml` y `supabase-test.yml` solo hacia `dev` y `main`.
- Skill `plataforma-datos`: `db push` y `functions deploy` los corre solo GitHub Actions; CLI fijada (`pnpm supabase`);
  nunca se escribe a prd ni a `iapro-qa` desde tests o scripts (RT-08); secretos por nombre y largo, nunca el valor.
- `docs/brain/supabase.md` §Cómo llega una migración (líneas 32–41) describe hoy el job `validar` sin `db lint`.
- **Premisa medida (FA-48).** RF-39 ya está casi hecho (la recepción lo dio «a crear»; ya lo había anotado la captura de
  RF-22, ítem `redactor-spec-03`):
  - `.github/workflows/supabase-deploy.yml` existe: `pull_request` y `push` solo a `[dev, main]` (líneas 18–23); job
    `validar` sin secretos que corre `node scripts/producto/supabase-validar.mjs` (líneas 35–51); job `desplegar` solo en
    `push` o `workflow_dispatch` (línea 55), environment `produccion` para `main` y el nombre de la rama si no (línea 60);
    los tres secretos entran por `env:` (líneas 63–65); sin secretos avisa y termina en verde (líneas 80–94);
    `db push --include-all --remote --yes` (línea 104) y `functions deploy --yes` si hay funciones (líneas 110–118).
  - `.github/workflows/supabase-test.yml` levanta la base local, hace `db reset` y corre pgTAP en cada PR a `dev` o
    `main` que toca `supabase/**` (líneas 16–20, 66–78); no tiene `db lint`.
  - **Falta 1:** ningún workflow corre `supabase db lint` (los dos archivos leídos enteros).
  - **Falta 2:** `desplegar` no mira la rama: un `workflow_dispatch` desde otra rama entra al job (línea 55).
  - **`deno check` en el PR:** `gate.yml` corre en todo PR a `dev` o `main` (líneas 31–37) y su paso `deno:check` hoy
    revisa solo `packages/radar-core/src/mod.ts` (`scripts/producto/gate-paso.mjs:42-46`); RF-21 lo amplía a cada
    `supabase/functions/<f>/index.ts` (spec RF-21 §3 SÍ y C15, S9). Aquí no se repite.
- Specs hermanas (DF-063), Grep `RF-39` en `01-spec-*.md` de la tanda: RF-23 (§3 NO), RF-27 (§3 NO, «→ #132 · RF-39»),
  RF-24 (P5) y RF-31 (P3) le dejan a RF-39 tres cosas: `supabase-deploy.yml` y `.github/`, «un workflow que corra la
  evaluación» del redactor, y sumar al gate los tests de `supabase/functions/**` y de `scripts/n8n/`. Qué se hace con cada
  una: §3 NO, §7 y §8.
- Pedido: sin adjuntos. Issue #132 sin «Respuestas».

## 3. Alcance
**SÍ**
- PR: `supabase-test.yml` corre `pnpm supabase db lint` contra la base local, después de `db reset`, y el job falla si
  el lint encuentra un error (cambio 1, lo aplica Sergio).
- Despliegue: el job `desplegar` de `supabase-deploy.yml` solo corre en `push` o `workflow_dispatch` **y** con la rama
  `dev` o `main` (cambio 2, lo aplica Sergio).
- Prueba de regresión `scripts/producto/supabase-deploy.check.mjs` (runner de Node, sin dependencias nuevas, sin red; lee
  los dos YAML como texto) que fija el contrato de RF-39: los dos cambios de arriba y lo que ya está hecho (solo `dev` y
  `main`, sin `qa`; nada con secretos en lo que corre en un PR; secretos solo por `env:`; `main` → `produccion`; sin
  `pull_request_target`; sin secretos avisa y no despliega). La corre `pnpm test:hooks`, que ya junta los `*.check.mjs`
  de `scripts/producto/`.
- `docs/brain/supabase.md` §Cómo llega una migración, paso 2: dice que el PR corre además `db lint` (en
  `supabase-test.yml`) y `deno check` de las Edge Functions (en el gate).

**NO**
- Escribir en `.github/` desde un agente: los dos cambios los aplica Sergio (candado; `referencia.md` §Candado por agente).
- Ampliar `deno check` o los tests del gate a `supabase/functions/**` (→ #132 · RF-21 · Spec §4.3; spec RF-21 §3 SÍ, C15).
- Un workflow que corra el set de evaluación del redactor: la spec RF-27 lo deja con «→ #132 · RF-39», pero RF-39
  (Spec §4.3) no lo pide y RF-27 C25 la hace correr a Sergio en su PC o en Actions. Va a §8.
- Sumar `scripts/n8n/*.test.mjs` al gate (P1).
- Tocar `scripts/producto/supabase-validar.mjs`, `gate.yml`, `factory.config.json`, `package.json` o la versión de la CLI.
- Cambiar `verify_jwt` o la sección `[functions.*]` de `supabase/config.toml` (cada función en su RF: RF-21, RF-23,
  RF-24, RF-27, RF-29).
- Crear prd, pegar secretos en los environments o correr `supabase secrets set` (lo hace Sergio, Spec §12.4).
- Desplegar n8n o el dashboard (Spec §12.4: §9.4 y Vercel).

## 4. Archivos a tocar
| Ruta | Acción | Qué |
|---|---|---|
| `.github/workflows/supabase-test.yml` | modificar (**solo Sergio**) | cambio 1: paso `db lint` local después de `db reset` |
| `.github/workflows/supabase-deploy.yml` | modificar (**solo Sergio**) | cambio 2: `if:` de `desplegar` con la rama `dev` o `main` |
| `scripts/producto/supabase-deploy.check.mjs` | crear | pruebas de C1..C6 |
| `docs/brain/supabase.md` | modificar | §Cómo llega una migración, paso 2 (C8) |

## 5. Criterios de aceptación
**Estándar** (toda tarea; los mide `node scripts/fabrica/alcance.mjs verificar 132`; no se repiten abajo):
CE1 el diff solo trae archivos de §4 y de la carpeta de la tarea · CE2 ninguna línea agregada con un secreto · CE3
`brain:check` sin errores · CE4 no aplica (no toca `n8n/workflows/prd/**`).

**Del cambio:**
- **C1** · Dado `.github/workflows/supabase-test.yml` con el cambio 1 · Cuando la prueba lee el job `pgtap` · Entonces
  tiene un paso cuyo `run:` contiene `pnpm supabase db lint` y `--fail-on error`, está después del paso cuyo `run:`
  contiene `pnpm supabase db reset` y antes del que contiene `pnpm supabase stop`, y ese `run:` no contiene `--linked`,
  `--db-url` ni `secrets.`
  · **Verifica:** `scripts/producto/supabase-deploy.check.mjs` › «C1 · el PR corre db lint contra la base local»
- **C2** · Dado `.github/workflows/supabase-deploy.yml` con el cambio 2 · Cuando la prueba lee la línea `if:` del job
  `desplegar` · Entonces contiene `github.ref_name == 'dev'` y `github.ref_name == 'main'`, nombra `push` y
  `workflow_dispatch`, y no contiene `pull_request`. Y un texto de workflow de prueba (dato inventado dentro de la prueba)
  cuyo `desplegar` lleva `if: ${{ github.event_name == 'push' }}` hace que la misma revisión falle con un mensaje que
  nombra `desplegar`
  · **Verifica:** `scripts/producto/supabase-deploy.check.mjs` › «C2 · desplegar solo desde dev y main»
- **C3** · Dado los dos workflows · Cuando la prueba lee `on:` · Entonces `pull_request.branches` es exactamente
  `[dev, main]` en los dos, `push.branches` de `supabase-deploy.yml` es exactamente `[dev, main]`, `supabase-test.yml` no
  tiene `push:`, ninguna línea `branches:` ni `environment:` de los dos nombra `qa` (los comentarios `#` no cuentan:
  `supabase-deploy.yml:8` dice «sin qa»), y ninguno contiene `pull_request_target` (ADR-004)
  · **Verifica:** `scripts/producto/supabase-deploy.check.mjs` › «C3 · solo dev y main, sin qa»
- **C4** · Dado los dos workflows · Cuando la prueba lee los jobs que corren en un PR (`validar` de
  `supabase-deploy.yml` y `pgtap` de `supabase-test.yml`, desde su línea de nombre hasta el job siguiente o el fin del
  archivo) · Entonces ninguno contiene `secrets.`, `environment:`, `supabase link`, `db push`, `functions deploy` ni
  `--remote`
  · **Verifica:** `scripts/producto/supabase-deploy.check.mjs` › «C4 · un PR solo valida»
- **C5** · Dado `supabase-deploy.yml` · Cuando la prueba lee el job `desplegar` · Entonces su `environment:` contiene
  `github.ref_name == 'main' && 'produccion'`; `secrets.SUPABASE_ACCESS_TOKEN`, `secrets.SUPABASE_DB_PASSWORD` y
  `secrets.SUPABASE_PROJECT_REF` aparecen solo en líneas de su bloque `env:`; ninguna línea de un `run:` de los dos
  archivos contiene `${{`; y la CLI se llama siempre `pnpm supabase …` (ninguna línea de un `run:` empieza con
  `supabase `, ni contiene `npx supabase` o `supabase@latest`)
  · **Verifica:** `scripts/producto/supabase-deploy.check.mjs` › «C5 · secretos por environment y CLI fijada»
- **C6** · Dado `supabase-deploy.yml` · Cuando la prueba lee los pasos de `desplegar` · Entonces el paso con
  `pnpm supabase db push` y el paso con `pnpm supabase functions deploy` llevan `if:` con
  `steps.secretos.outputs.listos == '1'`, y el paso `id: secretos` escribe `listos=0` y un `::notice::` cuando `RAMA` es
  `main` (prd no existe, Spec §12.4)
  · **Verifica:** `scripts/producto/supabase-deploy.check.mjs` › «C6 · sin secretos avisa y no despliega»
- **C7** · Dado la rama de la tanda · Cuando se corre `node scripts/producto/test-hooks.mjs --lista` · Entonces la salida
  trae la línea `  corre · scripts/producto/supabase-deploy.check.mjs`, y `node --test scripts/producto/supabase-deploy.check.mjs`
  termina con código 0
  · **Verifica:** esos dos comandos y su salida (`test-hooks.mjs` lista todo `*.check.mjs` de `scripts/producto/`,
  líneas 13 y 40–48)
- **C8** · Dado `docs/brain/supabase.md` · Cuando se lee §Cómo llega una migración · Entonces el paso 2 nombra `db lint`
  y `supabase-test.yml`, y nombra `deno check` de las Edge Functions en el gate; `pnpm brain:check` termina sin errores
  · **Verifica:** Grep `db lint` en `docs/brain/supabase.md` (≥ 1 línea entre los pasos 2 y 3 de esa sección) y
  `pnpm brain:check`

No hay pantalla, mutación ni mensaje al usuario: no aplican el mensaje canónico ni la Regla D (skill `reglas-proyecto`).

## 6. Riesgos y supuestos
- **Nivel esperado: alto.** Lo sube `.github/**` (contrato de riesgo); `docs/brain/supabase.md` y la prueba en
  `scripts/producto/` son bajos. La tanda ya sale alta por `supabase/migrations/**`, `supabase/functions/ingest/**` y
  `pine/**`: nunca entra sola, la mergea Sergio.
- **Escrituras irreversibles:** este workflow es el que, al mergear la tanda a `dev`, aplica todas las migraciones nuevas
  de la tanda en `iapro-dev` y despliega las Edge Functions (`ingest` queda pública con `verify_jwt = false`, RF-21). Los
  dos cambios no agregan ninguna escritura: el `db lint` corre en la base local del runner y el `if:` de `desplegar` solo
  cierra un camino. La prueba solo lee archivos: no llama a Supabase ni a GitHub (RT-08).
- **Riesgo del lint:** `db lint --fail-on error` puede marcar error en una función SQL ya existente (migraciones
  0001–0011) o de la tanda; entonces todo PR que toque `supabase/**` queda rojo hasta corregirla con una migración nueva.
  Solo se ve en Actions (la nube de la fábrica no tiene Docker, `supabase-test.yml` líneas 4–6).
- **S1** · Opciones de la CLI: `db lint` revisa la base local por defecto y acepta `--level` y `--fail-on` (documentación
  de la CLI 2.x; el repo fija `supabase@3.2.0`, `package.json:22`). Si la 3.2.0 las cambió, el primer run de
  `supabase-test` falla al leerlas y se ajusta el paso con `pnpm supabase db lint --help` · Fuente: `package.json:22`,
  `docs/brain/supabase.md:40` (la 3.x ya cambió el destino por defecto de `db push`).
- **S2** · `deno check` del PR lo da el gate con la ampliación de RF-21 (C15); si el bloque 2 queda PARCIAL, el Listo
  cuando de RF-39 tampoco se cumple en ese punto y lo dice INT-1 · Fuente: spec RF-21 §3 SÍ y S9, `gate.yml:31-37`.
- **S3** · `functions deploy --yes` toma `verify_jwt` de cada sección `[functions.<f>]` de `supabase/config.toml`; por eso
  RF-39 no pasa `--no-verify-jwt` · Fuente: spec RF-21 §3 SÍ (`config.toml` con `verify_jwt = false`),
  `supabase-deploy.yml:115`.
- **S4** · La prueba lee YAML como texto (no hay parser de YAML en Node y no se agrega dependencia, skill `stack-app`):
  busca por nombre de job y por líneas con la sangría del archivo actual · Fuente: `supabase-validar.check.mjs` (mismo
  estilo, runner de Node).
- **S5** · Si Sergio responde «no», RF-39 queda PARCIAL con lo hecho (C3–C6 ya se cumplen hoy) y sin `db lint`; la
  spec se rehace sin C1 ni C2 y la línea correspondiente del «Listo cuando» va a §8 · Fuente: `referencia.md` §Tanda
  (aprobador: `bloqueado` deja el bloque PARCIAL y la tanda sigue).

## 7. Preguntas abiertas
- P1 · RF-31 (P3) pide que el gate corra `scripts/n8n/*.test.mjs`. RF-39 es el despliegue de Supabase y no lo cubre; ¿lo
  suma INT-1 con `scripts/producto/gate-paso.mjs`? · **Bloquea:** no · **Se resuelve con:** spec RF-31 P3, Spec §16.1
  `gate.completo`.
- P2 · RF-24 y RF-27 dicen que el caso de una clave `sb_secret_…` que `verify_jwt` rechazaría «se resuelve igual que para
  `detectar` (RF-23 y RF-39)». RF-39 no cambia `verify_jwt` (S3); lo fija la sección `[functions.<f>]` de cada función en
  su RF · **Bloquea:** no · **Se resuelve con:** spec RF-24 §6, spec RF-27 §6, Spec §4.3 RF-23.

## 8. Fuera de la Spec
- Un workflow de Actions que corra el set de evaluación del redactor (spec RF-27 §3 NO lo deja a RF-39): RF-39 no lo pide
  y RF-27 C25 lo deja a Sergio en su PC o en Actions. Si Sergio lo quiere en Actions, es otro pedido y otro archivo de
  `.github/` que también aplica él.
