# Recepción · tarea 29 (SC-04)

**Interfaz:** IF-01 (Consola de Backtest)
**Tipo:** `fix` · **scope:** `backtest`

## Requisitos

| Requisito | Fila del mapa | Qué pide |
|---|---|---|
| RF-10 | `docs/brain/spec-mapa.md` l. 126 (§3.3 en Spec línea 272) | Matriz de corridas `pnpm backtest correr --bloque base`: el bloque no cae por una combinación sin datos |
| RN-26 | l. 185 (§5.4, Spec línea 462) | Todo corre con un comando; cada corrida queda registrada |
| RN-05 | l. 164 (§5.1, Spec línea 390) | Timeframe (1d / 4h) |
| §7.1 | l. 57 (Spec línea 618, 16 líneas) | Datos de mercado gratuitos: índices sin 4h en Yahoo |
| D-11 | l. 254 (§15, Spec línea 1045) | Fuente de índices diarios, resuelta el 25-nov-2026 |

Mapa: sin ⚠ en estas filas. Fuente del pedido: `docs/_planes/RESPUESTAS_TANDA1-20261128.md` filas «RF-04 · P3» (l. 77) y «RF-10 · P5» (l. 139), y SC-04 (l. 209).

**Decisión ya tomada por Sergio** (issue, 5-dic-2026, pregunta 2 = A): índices S&P y Nasdaq solo en `1d`; el `4h` de índices queda «sin datos» y no hace caer el bloque. No es una decisión de producto abierta.

## Archivos probables

| Ruta | Estado | Por qué |
|---|---|---|
| `packages/backtest/src/matriz/plan.ts` | existe | Arma las combinaciones del bloque; debe omitir `4h` de índices |
| `packages/backtest/src/matriz/plan.test.ts` | existe | Prueba nueva: sin velas 4h de índices, el plan no las incluye y `base` sigue con el resto |
| `packages/backtest/src/matriz/correr.ts` | existe, revisar | Consume el plan; confirmar cómo registra la corrida «sin datos» |

No toca `packages/backtest/config/**` (pre-registro `b38febbd…ca20`, riesgo alto). Ninguna ruta de `.claude/`, `.github/` ni `*.check.mjs`.

## Riesgo previsible

Bajo por contrato. `packages/backtest/src/matriz/plan.ts` no está en la lista de alto ni de medio. Si el cambio toca más de `frenos.limite_lineas_riesgo` líneas de código, sube a medio. No se espera tocar la pre-registro.

## Pedidos hermanos

| #N o «sin número» | qué se le deja | cita |
|---|---|---|
| sin número | Velas 4h de `^GSPC` y `^NDX` (Dukascopy 1h desde 2011, agregado a 4h) | `RESPUESTAS_TANDA1-20261128.md` l. 261 y l. 77: se descartó con la pregunta 2 = A |

No hay alcance de la Spec sin dueño: la Spec §7.1 y RF-10 se cumplen con «sin datos» para índices 4h.

## Dudas

1. **Registro de la combinación omitida:** RN-26 dice que cada corrida queda registrada. El issue dice que el 4h de índices «queda sin datos». Pregunta para el redactor: ¿se omite del plan sin fila, o se registra como `sin datos` en `backtests`? El issue no lo dice. Decidir en la spec sin cambiar números.
2. **Conteo de la base:** el issue dice «base = 26 corridas». El probador debe verificarlo contra `plan.test.ts` y `params`; no lo comprobé aquí.
3. **RF-04 en la fuente:** la fila «RF-04 · P3» está citada. Si la tarea incluye velas 4h de índices (RF-04), es otro alcance; el issue dice que no. Se toma como no incluido.
4. **Una RF por tarea:** el issue nombra RF-10 como principal; RF-04, RN-05, RN-26 y D-11 solo como fuente. No se propone partir.

Ninguna pregunta bloquea. No hay `BLOQUEADO`.
