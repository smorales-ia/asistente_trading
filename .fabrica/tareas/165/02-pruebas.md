# Pruebas en rojo · tarea 165 · n8n `RD-humo`

Vuelta 0. Sin red ni instancia de n8n.

## Cn → test

| Cn | Archivo de test | Nombre del caso | Falla con |
|---|---|---|---|
| C1 | `scripts/n8n/workflows.test.mjs` | `C1 · RD-humo: webhook GET pruebas/humo con respuesta fija` | `falta n8n/workflows/pruebas/RD-humo.json: expected false to be true` |
| C2 | `scripts/n8n/workflows.test.mjs` | `C2 · RD-humo sin credenciales, sin servicios y sin host de prd` | `falta n8n/workflows/pruebas/RD-humo.json: expected false to be true` |
| C3 | `scripts/n8n/workflows.test.mjs` | `C3 · el derivado de prd/ es igual salvo el prefijo del webhook` | `falta n8n/workflows/pruebas/RD-humo.json: expected false to be true` |
| C4 | `scripts/n8n/derivar-prd.test.mjs` | `C4 · RD-humo se deriva y el script reproduce el archivo de prd/` | `expected [ 'RD-error', 'RD-informe', …(3) ] to deeply equal [ 'RD-error', 'RD-humo', …(4) ]` |
| C4 | `scripts/n8n/derivar-prd.test.mjs` | `RF-31 · C27 · …` (ya existía; `NOMBRES` pasa a seis) | `expected [ 'RD-error.json', …(4) ] to deeply equal [ 'RD-error.json', …(5) ]` |

## Comandos corridos
- `pnpm exec vitest run --dir scripts/n8n` → 8 archivos (2 fallan), 59 casos: **54 pasan, 5 fallan** (los de la tabla).
- `pnpm install --frozen-lockfile` y `pnpm typecheck` → en verde. Los `.test.mjs` no entran a `tsc`.

## Cn sin test de vitest
- **C5:** son comandos sobre el diff; no se prueba desde vitest. Se verifica, al terminar la construcción, con:
  - `pnpm exec vitest run --dir scripts/n8n` → código 0.
  - `git diff origin/dev...HEAD --stat -- n8n scripts/n8n ':(exclude)n8n/workflows/pruebas/RD-humo.json' ':(exclude)n8n/workflows/prd/RD-humo.json' ':(exclude)scripts/n8n/derivar-prd.mjs' ':(exclude)scripts/n8n/derivar-prd.test.mjs' ':(exclude)scripts/n8n/workflows.test.mjs' ':(exclude).fabrica'` → sin salida.
  - `git diff origin/dev...HEAD --numstat -- scripts/n8n/derivar-prd.mjs ':(exclude).fabrica'` → máximo 2 y 2.
- **C6:** es un `.md` (la spec lo dice). Los cinco grep sobre `docs/INSTALL.md` y su resultado esperado:
  - `grep -c 'Los seis workflows vienen exportados' docs/INSTALL.md` → `1`
  - ``grep -cF '(`RD-error`, `RD-humo`, `RD-informe`, `RD-notificar`, `RD-semana`, `RD-watchdog`)' docs/INSTALL.md`` → `1`
  - `grep -cF '/webhook/prd/humo' docs/INSTALL.md` → `1` o más
  - `grep -cF '{"ok":true,"motor":"n8n"}' docs/INSTALL.md` → `1` o más
  - `grep -cE 'todavía no|Por ahora comprueba n8n' docs/INSTALL.md` → `0`
  - Hoy está en rojo: la línea 148 dice «Los cinco workflows» y las 251-252 dicen que `RD-humo` no existe.

## Aviso para el constructor (C6)
El último grep de C6 (`todavía no|…`) barre todo `docs/INSTALL.md` y hoy calza, además de la nota de `RD-humo`
(línea 251), con dos líneas que la spec §3 no nombra:
- línea 7: «El nombre público y el dominio de correo **todavía no** están decididos» (pendiente D-09);
- línea 166: «`scripts/n8n/aplicar.mjs`, que **todavía no** está escrito».

Para que dé `0` hay que redactar esas dos de otra forma (p. ej. «aún no»), sin cambiar lo que dicen. Es un criterio
más amplio que el alcance de §3: se reporta al director y no bloquea.

## Candado
El constructor no puede editar:
- `scripts/n8n/workflows.test.mjs`
- `scripts/n8n/derivar-prd.test.mjs`
