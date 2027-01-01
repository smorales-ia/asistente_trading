VEREDICTO: PASA

# Auditoría ciega · tarea 69 · vuelta 1

Auditor ciego (etapa 8, DF-007). De la carpeta de la tarea leí solo `01-spec.md`. Diff medido con
`git fetch origin dev` + `git diff origin/dev...HEAD -- . ':(exclude).fabrica'` (4 archivos, +584/−14). Todos los
comandos los corrí yo en la nube (Node v22.23.5, `node_modules` presentes); nada se toma de informes de otros agentes.

## Criterios estándar (`node scripts/fabrica/alcance.mjs verificar 69`, salida literal)

```
CE1 OK · 27 archivos, todos en la spec o en .fabrica/tareas/69/
CE2 OK · ninguna línea agregada calza con un patrón de secreto
CE3 OK · brain:check sin errores:   [tamano] .claude/agents/revisor-ux.md — 61 líneas (máximo 60)
Carril según el diff: sin-ui (revisores: seguridad, codigo)
Criterios estándar: CUMPLE
```
CE4 no aplica (el diff no toca `n8n/workflows/prd/**`). Los avisos `[tamano]` de `brain:check` son de `.claude/agents/*.md`,
archivos que este diff no toca (preexistentes en `dev`).

## Criterios del cambio

Suite medida: `cd packages/backtest && npx vitest run src/corrida/datos-mercado.test.ts src/datos/semilla.test.ts --reporter=verbose`
→ `Test Files 2 passed (2) · Tests 28 passed (28)`. Cada fila cita el test con su nombre literal de esa salida y la línea
del código que lo sostiene.

| Criterio | OK / FAIL | Evidencia |
|---|---|---|
| C1 · siembra antes de descargar | OK | `datos-mercado.ts:87-102` (`sembrarDelBucket`: GET semilla → `pathsDelManifiesto` → `bajarArchivos` → `actualizarManifiesto`) llamado en `:142` antes del bucle `descargar` de `:143`; línea de stdout «N archivo(s) sembrados desde data/semilla.json» en `:101` · test «C1 · siembra antes de descargar» ✓ |
| C2 · el manifiesto subido incluye lo sembrado | OK | `subirAlBucket` (`:115-128`) sube cada `path` del manifiesto local (que ya trae lo sembrado por `:100`) y al final `data/manifest.json`; ninguna escritura a `RUTA_SEMILLA` desde la corrida (grep de `RUTA_SEMILLA` en el archivo: solo `:21`, `:88-101`) · test «C2 · el manifiesto subido incluye lo sembrado» ✓ |
| C3 · sin semilla, todo como hoy (400 y 404) | OK | `datos-mercado.ts:90` devuelve sin pedir nada más si la semilla responde 400 o 404 · tests «C3 · … (400)» ✓ y «C3 · … (404)» ✓ |
| C4 · un path de la semilla no sale de data/raw | OK | misma `rutaSegura` de hoy (`:31-38`) vía `pathsDelManifiesto` (`:98`) antes de `bajarArchivos` (`:99`) · tests «C4 · …» ✓ ×3 (`../fuera.csv`, `data/raw/../../fuera.csv`, `/tmp/fuera.csv`) |
| C5 · errores de la semilla sin clave ni cuerpo | OK | `:91` (otro código → `ErrorCorrida` con status y `RUTA_SEMILLA`, sin cuerpo), `:60` (archivo que no baja: status y `path`), `:96` (JSON inválido); `llamar` de `supabase.ts:51-59` nunca incluye clave ni cuerpo · tests «C5 › a · la semilla responde 500» ✓, «b · un archivo de la semilla responde 503» ✓, «c · la semilla no es JSON» ✓ |
| C6 · C14–C17 de hoy siguen con el mismo nombre | OK | salida verbose: «C14 · baja los datos del bucket» ✓ · «C15 · descarga y deja los datos en el bucket» ✓ · «C16 · error de Storage sin secretos ni cuerpo» ✓ · «C17 · un path del manifiesto no sale de data/raw» ✓ ×3. En C14 la rama `r.ok` (`:136-139`) no llama `sembrarDelBucket` |
| C7 · siembra Yahoo igual que descargar | OK | `semilla.ts:624` llama `descargar(FUENTE, …)` sin cambios en `descargar.ts`; `:628-631` filtra el manifiesto local por `data/raw/yahoo/` y escribe con `textoManifiesto` (mismo formato y orden de las 7 claves, `manifiesto.ts:73-85`) · test «C7 · siembra Yahoo igual que descargar» ✓ (compara byte a byte con `descargar('yahoo')` en otra carpeta) |
| C8 · la semilla solo trae Yahoo | OK | filtro `e.path.startsWith(PREFIJO_YAHOO)` (`semilla.ts:628`); `actualizarManifiesto` conserva las demás entradas · test «C8 · la semilla solo trae Yahoo» ✓ |
| C9 · --subir sube los archivos y al final la semilla | OK | `semilla.ts:636-637` (CSV con `text/csv`, luego `data/semilla.json` con `application/json`) reutilizando `subirArchivo` (`datos-mercado.ts:105-112`: `x-upsert: true`) y `cabeceras` (`supabase.ts:40-42`: `apikey` y `Bearer`) · test «C9 · …» ✓ (incluye que ni stdout ni stderr traen la clave) |
| C10 · --subir sin variables no hace nada | OK | `semilla.ts:619-620`: `crearCliente` antes de `descargar`; el mensaje nombra la variable (`supabase.ts:35-36`) · tests «C10 · … (falta SUPABASE_URL)» ✓ y «… (falta SUPABASE_SECRET_KEY)» ✓ |
| C11 · un error de Storage no deja la semilla en el bucket | OK | `subirArchivo` lanza al primer CSV fallido (`datos-mercado.ts:111`) antes de llegar a `:637`; mensaje con status y `path`, sin cuerpo · test «C11 · …» ✓ |
| C12 · Yahoo falla y no se escribe la semilla | OK | `semilla.ts:623-627`: si `descargar` lanza, retorna código 1 antes de `writeFileSync` de `:631`; `http.ts` arma «HTTP 429» · test «C12 · …» ✓ |
| C13 · argumentos no válidos | OK | `semilla.ts:615-617`: código 2 con `USO` (`:599`, nombra `yahoo` y `--subir`) · tests «C13 · …» ✓ ×3 (`[]`, `["fred"]`, `["yahoo","--otra"]`) |
| C14 · corre con Node solo, sin node_modules | OK | imports de `semilla.ts:587-595`: solo `node:*` y `.ts` relativos; el grafo (`datos-mercado.ts`, `supabase.ts`, `descargar.ts`, `manifiesto.ts`, `velas/origen.ts`…) no tiene `enum` ni parameter properties (grep sin resultados) · test «C14 · corre con Node solo, sin node_modules» ✓ (spawn de `process.execPath` sobre una copia sin `node_modules`, Node v22.23.5, misma 22.23 del PC según S1) |
| C15 · importar no corre el comando | OK | `semilla.ts:647-657`: `esPrograma()` compara `argv[1]` con `import.meta.url` por `realpathSync` · test «C15 · importar no corre el comando» ✓ |

## Alcance (archivo del diff → dentro / fuera)

| Archivo | §4 de la spec | Veredicto |
|---|---|---|
| `packages/backtest/src/corrida/datos-mercado.ts` | modificar | dentro |
| `packages/backtest/src/corrida/datos-mercado.test.ts` | modificar | dentro |
| `packages/backtest/src/datos/semilla.ts` | crear | dentro |
| `packages/backtest/src/datos/semilla.test.ts` | crear | dentro |

Alcance NO respetado: `yahoo.ts`, `descargar.ts`, `manifiesto.ts`, `fuentes.ts`, `http.ts`, `corrida/supabase.ts`,
`packages/backtest/config/**`, `.github/**`, `package.json` y `docs/_md/**` no aparecen en el diff
(`git diff --name-only origin/dev...HEAD -- . ':(exclude).fabrica' | grep -v '^packages/backtest/src/'` → vacío).

## Reglas duras

- **`reglas-proyecto` (auditor):** §1.5 intacto y `docs/_md/` sin cambios (diff vacío fuera de `packages/backtest/src/`);
  ninguna señal ni número de trading se decide aquí (solo transporte de datos); RN-40 no aplica.
- **`stack-app` (auditor):** sin `@radix-ui`, `asChild` ni `tailwind.config` en las líneas agregadas (grep sin coincidencias);
  `radar-core` sin cambios (no hace falta `deno:check`); sin dependencias nuevas; tests co-ubicados y sin red
  (`fetch` global stubbeado que lanza, `semilla.test.ts:378-381`, `datos-mercado.test.ts:56-59`).
- **`plataforma-datos` (seguridad):** sin URL ni ref de proyecto Supabase fijos (grep de `supabase.co`, refs de dev/qa:
  sin coincidencias); la clave sale solo de `env` (`supabase.ts:37`) y ningún mensaje la incluye (C5, C9, C11 lo prueban).
  **Choque reportado, no FAIL:** la skill reserva `SUPABASE_SECRET_KEY` a Edge Functions, n8n y GitHub Actions; `--subir`
  la usa desde el PC de Sergio. La Spec normativa lo cubre (DE-12, Spec línea 169: las corridas «en GitHub Actions … o en
  el PC»; RT-12, línea 855: «las descargas corren en Actions o en el PC») y `cli.ts:5-6` ya documenta que las órdenes que
  hablan con Supabase corren «solo en Actions o en el PC». La skill `reglas-proyecto` dice que si una skill choca con la
  Spec manda la Spec y se avisa que la skill quedó vieja: queda avisado (ver P2 de la spec). La spec cita además el OK
  escrito de Sergio en el issue; el auditor no lee el issue, así que esa cita la toma como está en la spec.
- **`plataforma-automatizacion`:** no aplica (sin n8n).

## Comandos que corrí (todos en esta sesión)

| Comando | Resultado |
|---|---|
| `node scripts/fabrica/alcance.mjs verificar 69` | `Criterios estándar: CUMPLE` (salida arriba) |
| `pnpm typecheck` | exit 0 · `apps/dashboard`, `packages/radar-core`, `packages/backtest`: Done |
| `pnpm test` | exit 0 · radar-core 25 archivos/135 tests · dashboard 20/63 · backtest 47 archivos/254 tests, todos passed |
| `pnpm lint` | exit 0 |
| `pnpm brain:check` | exit 0 (avisos `[tamano]` preexistentes en `.claude/agents/`, fuera del diff) |
| `pnpm spec:check` | exit 0 · mapa al día (sha `b2ae2444bb06b391`) · 127 archivos · 0 errores |
| `pnpm portabilidad:check` | exit 0 · 2 pass / 0 fail |
| `npx vitest run` de los dos archivos de la tarea, `--reporter=verbose` | 28/28 ✓ (nombres C1–C15 y C14–C17 literales) |

`pnpm build` no se corrió: el diff no toca páginas ni configuración. `pnpm deno:check` no se corrió: no toca `radar-core`.

## FAIL

Ninguno.

## Observaciones (no bloquean; para el PR)

1. `sembrarDelBucket` (`datos-mercado.ts:99-100`) no recalcula el sha256 de los bytes bajados antes de sumarlos al
   manifiesto local; lo cubre `verificar-datos` (`verificar-datos.ts:22`), que corre justo después (`:144`). Si un archivo
   sembrado llega corrupto, la corrida falla ahí y no antes. Comportamiento aceptable dentro del alcance; conviene saberlo.
2. El comando escribe en el proyecto que diga `SUPABASE_URL`: que sea `iapro-dev` depende de correrlo con Doppler config
   `dev` (la spec lo asume en §6). Las instrucciones para Sergio deben ir en el PR, en español simple.
3. `data/semilla.json` queda bajo `packages/backtest/data/` (gitignored salvo `manifest.json`): no entra al repo. Bien.
