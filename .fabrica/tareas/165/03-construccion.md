# Construcción · tarea 165 · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| n8n/workflows/pruebas/RD-humo.json | A | Dos nodos: Webhook GET `pruebas/humo` (`responseMode: responseNode`) → «Respond to Webhook» con `{"ok":true,"motor":"n8n"}`, 200 y `Content-Type: application/json`. Sin credenciales, `$env`, URL, HTTP ni Code. `active: false`, `timezone: America/Santiago`. Ids siguen la numeración de los otros (`0a1f0006-…`, `RDhumo0000000001`). (C1, C2) |
| n8n/workflows/prd/RD-humo.json | A | Generado con `node scripts/n8n/derivar-prd.mjs`, no a mano; solo cambia `path` a `prd/humo`. Los otros cinco `prd/` quedaron byte a byte iguales (git no los marca). (C3, C4) |
| scripts/n8n/derivar-prd.mjs | M | `WORKFLOWS` suma `'RD-humo'` en orden alfabético y su comentario nombra Spec §9.2. `derivar()` y `revisar()` sin cambios: 2 líneas agregadas, 2 borradas. (C4, C5) |
| docs/INSTALL.md | M | §3.3: «Los seis workflows» y la lista con `RD-humo`. §7: la nota ahora explica cómo comprobar `RD-humo` (GET a `/webhook/prd/humo`, o `/webhook/pruebas/humo` en pruebas, responde `{"ok":true,"motor":"n8n"}`). Líneas 7 y 166: «todavía no» → «aún no», sin cambiar lo que dicen (ver Desvíos). (C6) |

## Criterios → test que lo cubre
- C1 → `scripts/n8n/workflows.test.mjs` › «C1 · RD-humo: webhook GET pruebas/humo con respuesta fija» (verde)
- C2 → `scripts/n8n/workflows.test.mjs` › «C2 · RD-humo sin credenciales, sin servicios y sin host de prd» (verde)
- C3 → `scripts/n8n/workflows.test.mjs` › «C3 · el derivado de prd/ es igual salvo el prefijo del webhook» (verde)
- C4 → `scripts/n8n/derivar-prd.test.mjs` › «C4 · RD-humo se deriva y el script reproduce el archivo de prd/» y «RF-31 · C27 · …» (verdes); `node scripts/n8n/derivar-prd.mjs --check` → `OK · n8n/workflows/prd/: 6 workflows iguales a su derivación de pruebas/`
- C5 → `pnpm exec vitest run --dir scripts/n8n`: 8 archivos, 59 casos, todos pasan. El `git diff … --stat` con las exclusiones no imprime nada. `--numstat` de `derivar-prd.mjs`: `2	2`. (Medido con los dos JSON nuevos como intent-to-add contra `origin/dev`, porque aún no hay commit; el director lo repite tras el commit.)
- C6 → los cinco grep sobre `docs/INSTALL.md` dan `1`, `1`, `1`, `1` y `0`.
- Además: `pnpm typecheck` verde · `pnpm brain:check` sale 0 (solo avisos de tamaño de agentes, ya existentes) · `node scripts/fabrica/base-vigente.mjs revisar --spec .fabrica/tareas/165/01-spec.md` sale 0 («SIN PLANTILLAS»: se midió antes del commit; `prd/RD-humo.json` es nuevo, no hay versión vigente de la que partir).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- `docs/INSTALL.md` líneas 7 y 166: «todavía no» pasa a «aún no». La spec §3 no las nombra, pero sin eso no se cumple el último grep de C6, que recorre el archivo entero (el aviso de `02-pruebas.md`). Lo que dicen no cambia, y el archivo está en §4.
- `settings.errorWorkflow` no va en `RD-humo` (S4 lo deja a criterio). Causa: la prueba de §12.6 regla 6 corre en una instancia limpia, donde `RD-error` puede no estar; y un humo sin datos no necesita el push de emergencia.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.

## Notas fuera de alcance (FA-128)
- P4 de la spec (bump de la Spec para sumar `RD-humo` a RF-31) sigue pendiente para una sesión de Sergio: el candado cierra `docs/_md/**` y `**/CLAUDE.md`.
- P2 y P3 (excepción de la firma HMAC y de `jobs_runs` para el humo, en la Spec y en la skill `plataforma-automatizacion`) siguen abiertas; no se tocaron.
