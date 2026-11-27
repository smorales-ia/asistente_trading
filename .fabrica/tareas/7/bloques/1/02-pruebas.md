# Pruebas · tarea 7 · bloque 1/9 (RF-01, RF-02)

## Cn → test → falla con
Todos fallan hoy por falta del módulo o de la dependencia que la spec crea (no hay `packages/`): es la razón
esperada en rojo; el comportamiento queda cubierto en cuanto existan.

| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| RF-01 · C1–C4 | `packages/radar-core/src/indicadores/indicadores.test.ts` | «C1 · sma y ema…», «C2 · rma…», «C3 · atr…», «C4 · bollinger…» | `Cannot find module './indicadores.ts'` (lo crea la spec) |
| RF-01 · C5 | ídem | «C5 · funciones puras…» | ídem |
| RF-01 · C6–C8 | ídem | «C6 · <activo> coincide…», «C7 · la semilla pandas no pasa contra <activo>», «C8 · forma del fixture <activo>» (spx, ndx, xauusd, eurusd, btcusd) | ídem; además los 5 `fixtures/indicadores/*.json` aún no existen |
| RF-02 · C1–C3 | `packages/radar-core/src/hash/canonical.test.ts` | «C1 · no cambia con el orden de claves», «C2 · cambia si cambia cualquier valor», «C3 · vector conocido de JSON canónico» | `Cannot find module './canonical.ts'` |
| RF-02 · C5–C8 | `packages/backtest/src/config.test.ts` | «C5…», «C6…», «C7…», «C8…» | `Cannot find package 'yaml'` (dependencia que crea la spec; luego faltan los yaml) |
| RF-02 · C9–C10 | ídem | «C9 · cada valor con su cita y cada null en Pendientes», «C10 · prereg.md…» | ídem |
| RF-02 · C11–C12 | `packages/backtest/src/prereg.test.ts` | «C11 · el hash escrito coincide con los archivos», «C12 · el hash sigue a los valores y no al orden» | `Cannot find package 'yaml'` / `./prereg.ts` |
| RF-02 · C13–C17 | ídem | «C13…» a «C17…» | ídem |

## Comando y resultado
`pnpm exec vitest run packages/radar-core packages/backtest` → 4 archivos fallidos, 0 casos ejecutados (error de import en los 4).
`pnpm typecheck`: sin paquetes aún no revisa nada; los errores de tipos de los tests por módulos inexistentes desaparecen al crearlos.

## Contrato de API que fijan los tests (la spec no nombra estas funciones)
- `packages/radar-core/src/indicadores/indicadores.ts`: `sma, ema, rma, rsi, atr, bollinger` (firmas de la spec; `NaN` sin valor).
- `packages/radar-core/src/hash/canonical.ts`: `canonicalHash(valor): Promise<string>`.
- `packages/backtest/src/prereg.ts`: `hashPrereg(carpeta): Promise<string>` y
  `ejecutarPrereg({ argv, carpeta, env, fetch }): Promise<{ codigo, stdout, stderr }>`; `argv` admite `--solo-archivo`;
  la salida (stdout o stderr) lleva el hash (C11), los nombres de variables faltantes (C13), ambos hashes (C16) y «500» sin clave ni cuerpo (C17).
- `fixtures/indicadores/<activo>.json` con el formato de §4 de RF-01; el de BTC se llama `btcusd.json`.
- El test de config parsea los yaml directamente con `yaml`; `config.ts` no queda atado a un nombre.
- Los tests importan `yaml` (dependencia exacta `2.8.1` de `packages/backtest`).

## Cn sin test de Vitest (comandos de la spec)
- RF-01 · C9 (`referencia-indicadores.mjs --verificar`, dos corridas), C10, C11, C12, C13 (`pnpm deno:check`), C14 (`pnpm typecheck` y `pnpm test`): comandos de la spec; el generador vive fuera de `radar-core`.
- RF-02 · C4 (grep sin salida, sin `dependencies`, `pnpm deno:check`).
- RF-02 · C18–C21: pgTAP en `supabase/tests/0003_preregistros.test.sql` (no es `.test.ts`; fuera de lo que puedo editar); base local (`pnpm supabase test db`) y `node scripts/producto/supabase-validar.mjs`.

## Candado (archivos de test creados; el constructor no los edita)
- `packages/radar-core/src/indicadores/indicadores.test.ts`
- `packages/radar-core/src/hash/canonical.test.ts`
- `packages/backtest/src/config.test.ts`
- `packages/backtest/src/prereg.test.ts`
