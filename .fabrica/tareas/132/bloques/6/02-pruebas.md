# Pruebas en rojo · tarea 132 · bloque 6/10 «Pine v6 y paridad» (RF-30) · vuelta 0

Fecha: 2026-12-25. Datos inventados, sin red, sin base remota. Sin choques con las skills de proyecto.

## Cn → test → falla con
ARCH = `packages/backtest/src/paridad/pine-archivo.test.ts` · PAR = `packages/backtest/src/paridad/pine.test.ts`

| Cn | Archivo | Caso | Falla con |
|---|---|---|---|
| C1 | ARCH | C1 · Pine v6, strategy sin cálculo por tick y prohibiciones de RT-06 | `ENOENT … pine/e5_radar.pine` |
| C2 | ARCH | C2 · indicadores de Pine y regla de E5 con la ventana de params.yaml | ídem |
| C3 | ARCH | C3 · hi y lo según la señal (contrato con RF-23 S1) | ídem |
| C4 | ARCH | C4 · aviso JSON al cierre confirmado con los 13 campos de RF-30 | ídem |
| C5 | ARCH | C5 · el secreto es un input vacío y el export no lo imprime | ídem |
| C6 | PAR | C6 · el CSV del Pine calza con los fixtures → PASA | `Cannot find module './pine.ts'` |
| C7 | PAR | C7 · indicador fuera de 1e-6 tras el warmup → FALLA | ídem |
| C8 | PAR | C8 · señal exacta ≥ 90 % de las operaciones (RNF-01) | ídem |
| C9 | PAR | C9 · hi/lo del Pine contra el tramo de E5 de la serie | ídem |
| C10 | PAR | C10 · orden mal dada o sin fixtures | ídem |
| C11 | PAR | C11 · time en milisegundos, segundos o ISO | ídem |
| C12 | PAR | C12 · determinista y solo lectura (más el `grep` de la spec) | ídem |

El módulo `./pine.ts` y el archivo `.pine` los crea la spec (§4).

## Comandos corridos y resumen
```
pnpm exec vitest run packages/backtest/src/paridad
  → Test Files 2 failed (2) · Tests 5 failed (5): C1 a C5 con ENOENT; pine.test.ts no carga (falta ./pine.ts)
pnpm typecheck
  → un solo error: pine.test.ts(5,33) TS2307 «Cannot find module './pine.ts'»
```
Antes hubo que correr `pnpm install --frozen-lockfile`: a `node_modules` le faltaba `@sentry/nextjs` (bloque 4).

Control: en una copia del repo en el scratchpad, con un `.pine` y un `pine.ts` desechables, pasan 12/12 y
`tsc --noEmit` de `packages/backtest` sale limpio.

## Cn sin test (se verifican con comando)
| Cn | Cómo se verifica | Estado hoy | Motivo |
|---|---|---|---|
| C13 | `pnpm radar paridad` (código 2) y `pnpm radar otra` (código 1); `scripts.radar` en `package.json` | `Command "radar" not found` | la spec fija comandos; `radar.ts` es la entrada de la CLI y §4 no trae un test para ella |
| C14 | los `grep`, `git diff`, `pnpm deno:check`, `test` y `typecheck` de la spec | el `grep` de `mod.ts` no imprime nada | export, comandos y estado de la rama |

## Para el constructor (lo que el test lee del `.pine`)
- `ventana` se define en una sola línea; las variables se llaman `ventana`, `techo`, `piso`, `s`, `hi`, `lo` y `clave`.
- La plantilla del aviso va escrita como literal en el primer argumento del `str.format(`, y `clave` es un argumento directo.
- Cada `plot(` lleva el título como segundo argumento o como `title=`.
- El `log.info()` no puede usar `clave` ni la variable del mensaje del aviso.

## Candado (el constructor no puede editarlos)
- packages/backtest/src/paridad/pine-archivo.test.ts
- packages/backtest/src/paridad/pine.test.ts
