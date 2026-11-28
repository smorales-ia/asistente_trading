# Pruebas en rojo · bloque 6/9 · RF-12, RF-13, RF-14 (tarea 7)

Estado: ROJO (los 7 archivos fallan; ninguna de las tres RF está construida)

## Comando y resumen
`pnpm --filter backtest exec vitest run src/subir.test.ts src/informe src/equivalencia`
→ **Test Files 7 failed (7) · Tests: no tests** (ningún caso llega a correr).

Razón del rojo: cada archivo falla en su primer `import` con `Cannot find module './<modulo>.ts'`
(`./subir.ts`, `./datos.ts`, `./criterios.ts`, `./markdown.ts`, `./informe.ts`, `./fixtures.ts`, `./comparar.ts`).
Es la razón correcta: los módulos los crea la spec (§4 de cada RF) y los archivos de test parsean y transforman sin error.
Al existir los módulos, cada caso falla por su aserción (la CLI no tiene `subir`, `informe` ni `fixtures`, etc.).

`pnpm exec tsc --noEmit -p .` (en `packages/backtest`): los únicos errores de mis archivos son `TS2307` (módulo por crear)
y los `TS7006` en cascada de `criterios.test.ts` y `markdown.test.ts` (el tipo de retorno de `evaluarEstrategia` y de
`escribirInforme` aún no existe); desaparecen al crear los módulos. Sin otros errores de tipos.

## Contratos de API que fijan los tests (la spec no nombra las funciones)
| Módulo | Contrato |
|---|---|
| `src/subir.ts` | `ejecutarSubir({ argv, results, config, env, fetch }): Promise<{ codigo, stdout, stderr }>`; `argv = [run_id]`; `results` = carpeta que contiene `<run_id>/`; `config` = carpeta con `params.yaml` e `instruments.yaml`. Debe haber `case 'subir'` e import de `./subir` en `cli.ts` |
| `src/informe/datos.ts` | `reunirDatos({ results, estrategia, agrupar, pfPorCombinacion })` → `{ estrategia, diseno: {codigo, metrics}\|null, pfPorCombinacion\|null, robustez[], noVistos: {corridas[], agrupado\|null}, portafolio\|null, prueba: {corridas[], agrupado\|null} }` (síncrona o promesa). `agrupar(codigos[], results)`; `pfPorCombinacion(carpeta)` |
| `src/informe/criterios.ts` | `evaluarEstrategia(datos, criterios)` → `{ filas: {ruta, corrida, valor, umbral, cumple}[], decision: 'activa'\|'descartada' }`; `umbral` es texto con operador (`'>= 300'`); `corrida` = `'no_vistos agrupado'`, `'prueba agrupado'` o `'—'` |
| `src/informe/markdown.ts` | `escribirInforme(datos, evaluacion): string` |
| `src/informe/informe.ts` | `ejecutarInforme({ argv, raiz, env, fetch, agrupar?, pfPorCombinacion? })`; `raiz` = carpeta con `config/` y `results/`; debe importar de `../matriz/`; `case 'informe'` e import de `./informe/informe` en `cli.ts` |
| `src/equivalencia/fixtures.ts` | `ejecutarFixtures({ raizBacktest, raizRadarCore, env, fetch })`; importa de `radar-core`; `case 'fixtures'` e import de `./equivalencia/fixtures` en `cli.ts` |
| `src/equivalencia/comparar.ts` | `compararFixtures({ raizBacktest, raizRadarCore }): { pares: number, diferencias: string[] }` |

## Cn → test → falla con
| Cn | Archivo de test | Caso | Falla con |
|---|---|---|---|
| RF-12 · C1 | `packages/backtest/src/subir.test.ts` | C1 · sin variables de la base no escribe nada | Cannot find module './subir.ts' |
| RF-12 · C2 | ídem | C2 · carpeta de la corrida incompleta | ídem |
| RF-12 · C3 | ídem | C3 · run_id inválido | ídem |
| RF-12 · C4 | ídem | C4 · sin pre-registro vigente no sube | ídem |
| RF-12 · C5 | ídem | C5 · activos espejo de instruments.yaml | ídem |
| RF-12 · C6 | ídem | C6 · estrategias.params_base desde params.yaml | ídem |
| RF-12 · C7 | ídem | C7 · falta un activo en la base | ídem |
| RF-12 · C8 | ídem | C8 · sube CSV y curva y escribe la fila con enlaces | ídem |
| RF-12 · C9 | ídem | C9 · corrida agrupada con activo y timeframe nulos | ídem |
| RF-12 · C10 | ídem | C10 · curva en PNG | ídem |
| RF-12 · C11 | ídem | C11 · re-subir repite el mismo upsert | ídem |
| RF-12 · C12 | ídem | C12 · error de Storage sin secretos ni cuerpo | ídem |
| RF-12 · C13 | ídem | C13 · error al escribir la fila sin secretos ni cuerpo | ídem |
| RF-12 · C14 | ídem | C14 · no escribe combinaciones, criterios, pre-registro ni clasificación (incluye el grep sobre `subir.ts`) | ídem |
| RF-12 · C15 | ídem | C15 · cli.ts registra la orden y la importa de ./subir (grep) | ídem |
| RF-13 · C3 | `packages/backtest/src/informe/datos.test.ts` | C3 · elige el diseño agrupado y separa las secciones | Cannot find module './datos.ts' |
| RF-13 · C4 | ídem | C4 · agrupa no vistos y fuera de muestra | ídem |
| RF-13 · C5 | `packages/backtest/src/informe/criterios.test.ts` | C5 · criterios del diseño con valor y umbral (incluye igualdad con el motivo de `clasificarBacktest`) | Cannot find module './criterios.ts' |
| RF-13 · C6 | ídem | C6 · duración media > 10 días exige 0,35R | ídem |
| RF-13 · C7 | ídem | C7 · activos con PF ≥ 1,0 | ídem |
| RF-13 · C8 | ídem | C8 · robustez por variante con su desplome | ídem |
| RF-13 · C9 | ídem | C9 · no vistos y fuera de muestra agrupados | ídem |
| RF-13 · C10 | ídem | C10 · decisión activa o descartada | ídem |
| RF-13 · C11 | `packages/backtest/src/informe/markdown.test.ts` | C11 · secciones en orden | Cannot find module './criterios.ts' |
| RF-13 · C12 | ídem | C12 · tablas, criterios con valor y umbral, y decisión | ídem |
| RF-13 · C13 | ídem | C13 · sin recomendaciones | ídem |
| RF-13 · C1 | `packages/backtest/src/informe/informe.test.ts` | C1 · sin variables de la base no escribe nada | Cannot find module './informe.ts' |
| RF-13 · C2 | ídem | C2 · sin corridas no hay informe | ídem |
| RF-13 · C14 | ídem | C14 · tres informes, mismos bytes, sin subir (incluye el grep de `Date.now`/`new Date(`) | ídem |
| RF-13 · C15 | ídem | C15 · sube los tres informes a Storage | ídem |
| RF-13 · C16 | ídem | C16 · re-subir repite el mismo upsert | ídem |
| RF-13 · C17 | ídem | C17 · error de Storage sin secretos ni cuerpo | ídem |
| RF-13 · C18 | ídem | C18 · solo Storage, nunca la base (incluye el grep) | ídem |
| RF-13 · C19 | ídem | C19 · informe está registrada en cli.ts y cableada a ../matriz/ (grep) | ídem |
| RF-14 · C1 | `packages/backtest/src/equivalencia/fixtures.test.ts` | C1 · sin variables de la base no hace nada | Cannot find module './fixtures.ts' |
| RF-14 · C2 | ídem | C2 · solo lee combinaciones activas (incluye el grep) | ídem |
| RF-14 · C3 | ídem | C3 · error de la base sin secretos ni cuerpo | ídem |
| RF-14 · C4 | ídem | C4 · sin estrategia aprobada no escribe nada | ídem |
| RF-14 · C5 | ídem | C5 · las 20 operaciones más recientes de la combinación, columnas de §7.5 | ídem |
| RF-14 · C6 | ídem | C6 · espejo JSON de las operaciones | ídem |
| RF-14 · C7 | ídem | C7 · corrida, hash, cantidad o combinación incompleta: no escribe nada | ídem |
| RF-14 · C8 | ídem | C8 · serie completa con radar-core y warmup en las primeras 2.000 velas | ídem |
| RF-14 · C9 | ídem | C9 · una serie por activo y timeframe de las combinaciones activas | ídem |
| RF-14 · C10 | ídem | C10 · misma entrada, mismos bytes | ídem |
| RF-14 · C13 | ídem | C13 · usa radar-core y está registrada en cli.ts (greps) | ídem |
| RF-14 · C11 | `packages/backtest/src/equivalencia/comparar.test.ts` | C11 · el comparador detecta diferencias y excluye el warmup | Cannot find module './comparar.ts' |
| RF-14 · C12 | ídem | C12 · los fixtures del repo: CSV y JSON iguales | ídem |

Notas de datos: los casos arman carpetas temporales con datos inventados y no dependen de los archivos de
`src/__fixtures__/subir/` que crea el constructor (RF-12 §4); `fetch` siempre es un doble y `globalThis.fetch` lanza
«red prohibida en tests». Los casos que solo piden «sin escribir ningún archivo» comprueban la lista completa de archivos bajo las dos carpetas de fixtures.

## Cn sin test de Vitest
| Cn | Motivo | Verificación |
|---|---|---|
| RF-12 · C16 (pgTAP: `timeframe` nulo y unicidad) | El candado de `probador-rojo` solo deja escribir `*.test.ts`/`*.test.tsx`: `supabase/tests/0005_backtests_storage.test.sql` fue negado por el candado (`.claude/hooks/candado.mjs`). No se rodea | `pnpm supabase test db` contra la base local (requiere Docker: NO VERIFICABLE en la nube, S8). **Lo debe escribir quien tenga permiso (el constructor no puede editar tests de la etapa 2; queda como pendiente para `<responsable>`)** |
| RF-12 · C17 (pgTAP: bucket privado y lectura solo de lector) | Mismo candado | ídem |
| RF-12 · C18 (migración `0005`) | Es una revisión de SQL, no de Vitest | los `grep -c` y `node scripts/producto/supabase-validar.mjs` de la spec |

## Candado (archivos de test que creé; el constructor no puede editarlos)
- `packages/backtest/src/subir.test.ts`
- `packages/backtest/src/informe/datos.test.ts`
- `packages/backtest/src/informe/criterios.test.ts`
- `packages/backtest/src/informe/markdown.test.ts`
- `packages/backtest/src/informe/informe.test.ts`
- `packages/backtest/src/equivalencia/fixtures.test.ts`
- `packages/backtest/src/equivalencia/comparar.test.ts`
