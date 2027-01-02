# Construcción · tarea 41 · vuelta 1
BLOQUEADO: el único archivo de la spec (`factory.config.json`) está en `FIJAS` del candado (`.claude/hooks/candado.mjs` línea 114, «configuración de la factory: solo con el OK del responsable del proyecto (ADR-028)») y no hay llave de tanda (la cabecera de `issue.md` no trae «Llave de tanda»). Lo aplica Sergio o una sesión manual con su OK escrito (spec §6 y P1).

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| factory.config.json | — (sin tocar) | la fila nueva va en `riesgo.reglas_proyecto`; el candado cierra el archivo a todo agente |

Ningún archivo del producto ni de la fábrica cambió en esta vuelta; solo este informe y la captura de aprendizajes.

## Lo que hay que aplicar (listo para pegar)
En `factory.config.json`, justo después de la línea 84 (la fila `packages/radar-core/src/estrategias/**`), con la misma sangría de 6 espacios:

```
      { "nivel": "medio", "patron": "packages/backtest/src/velas/origen.ts", "motivo": "cambia de qué fuente salen las velas del backtest", "excepto_tests": true },
```

## Premisa medida (FA-48), en este turno
- `factory.config.json` líneas 76–87: 10 filas en `riesgo.reglas_proyecto`; ninguna cubre `packages/backtest/src/**`. No está hecho.
- `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/velas/origen.ts` → `"nivel": "bajo"`, `"motivos": []`.

## Criterios → cómo se verifican (todos por comando, spec §5; sin test de vitest, 02-pruebas.md)
- C1 → `node scripts/fabrica/riesgo.mjs --archivos packages/backtest/src/velas/origen.ts` (hoy `bajo`, se espera `medio` con el motivo literal). Rojo hasta aplicar la fila.
- C2 → mismo script con `origen.test.ts` → `bajo`, `[]` (ya verde; debe seguirlo).
- C3 → mismo script con `construir.ts` → `bajo`, `[]` (ya verde; debe seguirlo).
- C4 → `git diff --numstat origin/dev...HEAD -- factory.config.json ':(exclude).fabrica'` → `1	0	factory.config.json`. Rojo hasta aplicar la fila.
- C5 → el `node -e` de la spec → `11 [{…}]`. Rojo hasta aplicar la fila.
- C6 → `node scripts/fabrica/config.mjs validar` y `node --test scripts/fabrica/{config,riesgo,herramientas}.check.mjs` (ya verdes según 02-pruebas.md; deben seguirlo).

## Pendientes del aprobador (vuelta 2 o 3)
- Ninguno (vuelta 1).

## Desvíos
- Ninguno: no se construyó nada porque el candado lo impide; no se rodeó (ni Bash, ni script, ni otra ruta).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno (la tarea no tiene tests del candado).
