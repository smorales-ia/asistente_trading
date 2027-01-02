# Pruebas en rojo · tarea 41 · vuelta 0

No hay test de vitest que escribir (spec §6). El cambio es una fila en `factory.config.json`: no tiene test
co-ubicado, un `.test.ts` nuevo se saldría del alcance (CE1: solo §4 y `<T>/`) y los `scripts/fabrica/*.check.mjs`
están cerrados a todo agente (sin modo tanda). La spec deja C1–C6 verificables por comando.

## Cn sin test · verificación por comando (medido antes del cambio)

| Cn | Comando | Hoy | Estado |
|---|---|---|---|
| C1 | `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/velas/origen.ts` | `"nivel": "bajo"`, `"motivos": []` (se espera `medio` y un motivo) | falla por la razón correcta: falta la fila |
| C2 | mismo script con `.../velas/origen.test.ts` | `"nivel": "bajo"`, `"motivos": []` | pasa ya; guarda contra olvidar `excepto_tests` |
| C3 | mismo script con `.../velas/construir.ts` | `"nivel": "bajo"`, `"motivos": []` | pasa ya; guarda contra ampliar el patrón |
| C4 | `git diff --numstat origin/dev...HEAD -- factory.config.json ':(exclude).fabrica'` | salida vacía (se espera `1 0 factory.config.json`) | falla: no hay cambio |
| C5 | `node -e "…reglas_proyecto…"` (spec §5) | `10 []` (se espera `11 [{…}]`) | falla: falta la fila |
| C6 | `node scripts/fabrica/config.mjs validar` · `node --test scripts/fabrica/{config,riesgo,herramientas}.check.mjs` | `OK · factory.config.json válido` (salida 0) · 77 tests, 70 pasados, 0 fallidos, 7 saltados | pasa ya; guarda contra romper la config |

C2, C3 y C6 son gemelos que deben seguir en verde después del cambio.

## Comandos corridos
Los de la tabla, desde la raíz. No se corrió `vitest` (no hay archivos de test propios).
`pnpm typecheck`: falla en `apps/dashboard/instrumentation.ts(5,25)`, `TS2307: Cannot find module '@sentry/nextjs'`.
No es de esta tarea (no se tocó ningún archivo de la app); no se investigó la causa. El gate del constructor
puede toparse con lo mismo en este entorno.

## Candado
Ninguno: no se creó ni tocó ningún archivo de test.

## Aviso para la construcción
`factory.config.json` está en `FIJAS` del candado (spec §6 y P1): el constructor no puede escribirlo.
