# Construcción · tarea 7 · bloque 8/9 · RF-18 · vuelta 2
Estado: LISTA

## Vuelta 2 · archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/corrida/orquestar.ts | M | Pendiente del aprobador: se borró la copia local de `BLOQUES` y se importa de `../matriz/plan.ts` (misma lista y orden de RN-26). Sin reexportarla: ningún archivo la importa desde `orquestar.ts`. |

## Vuelta 2 · pendientes del aprobador
- [rev-codigo] `orquestar.ts:19` constante local `BLOQUES` → atendido. Verificación: `grep -n "const BLOQUES" packages/backtest/src/corrida/orquestar.ts` → sin salida (código 1) · `grep -n "matriz/plan.ts" packages/backtest/src/corrida/orquestar.ts` → 1 línea (`10:import { BLOQUES } from '../matriz/plan.ts'`) · `pnpm exec vitest run packages/backtest/src/corrida` → 5 archivos, 40 pasados · `pnpm exec vitest run packages/backtest` → 45 archivos, 196 pasados · `pnpm typecheck` → código 0 · `base-vigente.mjs revisar` → 0 (sin plantillas).
- Los dos hallazgos `baja` de rev-codigo (FUENTES duplicada en `datos-mercado.ts`; copia del workflow a `.github/`) no están en `pendientes`: no se tocaron. La copia a `.github/workflows/` sigue en las notas para el PR.

## Vuelta 2 · desvíos y tests que creo mal
- Ninguno.

---
Lo que sigue es el informe de la vuelta 1 (vigente salvo lo de arriba).

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/backtest/src/corrida/supabase.ts | A | Cliente mínimo por `fetch` inyectable: `crearCliente` (nombra las variables que faltan), cabeceras `apikey` + `Bearer`, `llamar`/`pedir`/`leerFilas`/`escribir` con `ErrorCorrida` (solo operación y código HTTP, nunca clave ni cuerpo), `esperarEsquema` (4 tablas, 20 rondas × 30 s; 404 = espera, otro código = error), `preregistroVigente`, `bandera`. Tipo común `OpcionesCorrida`. |
| packages/backtest/src/corrida/firmar.ts | A | `corrida firmar`: entorno y `--firmado-por` → esquema → si hay pre-registro vigente firmado, `ya_firmado=1` y sale en 0 sin escribir → `prereg` → GET vigente → `criterios` (POST versión 1 si falta; si la vigente difiere de `criteria.yaml`, falla) → RPC `firmar_preregistro` con `prereg-AAAA-MM-DD` (fecha UTC) → recién ahí `ya_firmado=0` y `tag=` en `GITHUB_OUTPUT`. |
| packages/backtest/src/corrida/datos-mercado.ts | A | `prepararDatos`: con `data/manifest.json` en el bucket baja manifiesto y archivos y corre `verificar-datos`; con 400/404 corre `descargar` de las 5 fuentes, `verificar-datos` y sube cada archivo y al final el manifiesto (`x-upsert: true`); después `velas`. Valida todos los `path` (relativos, bajo `data/raw/`, sin `.`/`..`/`\`, resueltos dentro) antes de pedir o escribir nada. |
| packages/backtest/src/corrida/puerta1.ts | A | `escribirPuerta1`: un GET a `combinaciones`; por estrategia (de `params.yaml`) cuenta activos del diseño (`instruments.yaml` con `no_visto: false`, hoy 5) con al menos una `activa`; umbral de `criteria.yaml`; tabla por estrategia (celdas sin `|` ni saltos); enlace a la corrida desde `GITHUB_*`; nombres de `informe-*.md`. Sin veredicto (P3), sin URL del proyecto. |
| packages/backtest/src/corrida/orquestar.ts | A | `ejecutarCorrida`: despacha `firmar`, `automatica`, `manual`; `automatica` exige `--mencion` y `manual` un bloque de los 8 antes de cualquier red; los dos exigen pre-registro firmado, preparan datos, corren los bloques, suben cada carpeta de `results/` con `metrics.json` en orden alfabético y se cortan al primer código ≠ 0; `automatica` sigue con `informe`, `decidir` y `puerta1.md`. |
| packages/backtest/ci/backtest-corrida.yml | A | El workflow (push a `dev` y `workflow_dispatch` con `bloque` y `ambiente`), jobs `automatica` y `manual`, secretos solo por `env:`, acciones por SHA. Para copiar tal cual a `.github/workflows/` (S1). |
| packages/backtest/src/cli.ts | M | Orden `corrida`, con `ejecutar = main` (las órdenes hijas escriben su salida al log en vivo). |
| supabase/migrations/0007_datos_mercado.sql | A | Bucket privado `datos-mercado` (`on conflict (id) do nothing` y luego `update … public = false`, por si vino público del panel) y una sola política `select` para `authenticated` acotada a `data/manifest.json` y `es_lector()`. |
| supabase/tests/0007_datos_mercado.test.sql | A | pgTAP de C27 (9 aserciones). El probador-rojo no pudo escribirlo (su candado solo deja `*.test.ts`); está en §4 de la spec. |

## Criterios → test que lo cubre
Todos en verde en local: `pnpm exec vitest run packages/backtest/src/corrida` → 5 archivos, 40 tests pasados; `pnpm exec vitest run packages/backtest` → 45 archivos, 196 pasados; `pnpm typecheck` sin errores.
- C1–C8 → `packages/backtest/src/corrida/firmar.test.ts` › «C1 · …» a «C8 · …»
- C9–C13 → `packages/backtest/src/corrida/orquestar.test.ts` › «C9 …», «C10 · secuencia completa…», «C10 · sin --mencion…», «C11 …», «C12 …», «C13 …»
- C14–C17 → `packages/backtest/src/corrida/datos-mercado.test.ts` › «C14 …» a «C17 …» (3 paths)
- C18, C19 → `packages/backtest/src/corrida/puerta1.test.ts`
- C20 → `orquestar.test.ts` › «C20 · …» (9 casos) · y `grep -rnE --exclude-dir=.fabrica "console\.(log|error|warn).*SUPABASE_SECRET_KEY" packages/backtest/src/corrida` → sin salida, código 1
- C21 → `orquestar.test.ts` › «C21 · la CLI enruta corrida y sus subórdenes»
- C22–C26 → `packages/backtest/src/corrida/workflow.test.ts` (C26 pasa con el aviso: la copia en `.github/` aún no existe)
- C27 → `supabase/tests/0007_datos_mercado.test.sql` (`pnpm supabase test db`): **NO VERIFICABLE** aquí (docker está instalado pero sin daemon). Lo medible sí: `grep -c "on conflict (id) do nothing" supabase/migrations/0007_datos_mercado.sql` → 1 · `node scripts/producto/supabase-validar.mjs` → código 0 («7 migración(es) bien formadas»).
- Otros: `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/7/01-spec.md` → 0 (sin plantillas) · `pnpm portabilidad:check` → 2 pass, 0 fail · `pnpm brain:check` → 0 errores.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- **S10 · SHA de `actions/upload-artifact`:** no se pudo consultar con `gh api` (la sesión no tiene acceso a la API de GitHub, HTTP 403). Se usó el mismo SHA que ya fija el repo en `.github/workflows/capturas.yml:166` (`b7c566a772e6b6bfb58ed0dc250532a479d7789f`, v6.0.0). Va a pendientes del PR por si hay una v6 más nueva.
- **S3 · credencial del tag:** el `checkout` va con `persist-credentials: false` en los dos jobs; el paso del tag arma la cabecera `AUTHORIZATION: basic …` de `github.token` (enmascarada con `::add-mask::`) y la pasa solo a ese `git push` por `GIT_CONFIG_COUNT`/`GIT_CONFIG_KEY_0`/`GIT_CONFIG_VALUE_0`. Así el token no queda en `.git/config` durante `pnpm install` ni la corrida.
- **S5 · nombres de órdenes:** coinciden todos con `cli.ts` (`prereg`, `descargar <fuente>`, `verificar-datos`, `velas`, `correr --bloque`, `subir`, `informe`, `decidir`). **S6:** el siguiente libre era `0007`, como dice la spec.
- **Espera del esquema:** solo un 404 se reintenta; otro código (500, 401…) corta en el acto con su código. La spec no lo precisaba; C3 y C20 quedan cubiertos.
- Extras del workflow que los tests permiten: `default: dev` en `ambiente`, `if-no-files-found: ignore` en el artefacto y `--repo "$GITHUB_REPOSITORY"` en `gh issue create`.

## Notas para el PR (FA-128 · fuera del alcance de este bloque)
- **Copiar el workflow (S1):** `packages/backtest/ci/backtest-corrida.yml` → `.github/workflows/backtest-corrida.yml`, tal cual, en este mismo PR y antes del merge (C26 lo compara byte a byte). La fábrica no puede escribir `.github/`.
- **Reintento tras la firma:** si la corrida automática falla después de firmar (descarga, un bloque, `subir`), un «Re-run» del job ve `ya_firmado=1` y no repite nada (es lo que pide C4). Para retomar hay que repetir los bloques a mano y correr `informe`, `decidir` y el issue fuera del workflow. Va para Sergio o INT-1, junto con P1 (la corrida manual de `veto` en adelante necesita los `results/` previos).
- `fixtures` y la subida de velas y eventos a Storage siguen fuera (S13, pendiente del PR).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
