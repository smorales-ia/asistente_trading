# Recepción · tarea 32 · empalme de BTC (SC-24)

**Interfaz:** IF-01 (Backtest) · **Tipo:** feat · **Scope:** backtest

## Requisitos
- **RF-03** · Descarga reproducible (`pnpm backtest descargar <fuente>`) · Spec §3.3, línea 265 (en el mapa, cita §3.4 · §10 · §15 · §16.4).
- **§7.1** · Datos de mercado gratuitos · Spec línea 618, 16 líneas (ya lista Bitstamp como fuente, según el issue).
- **RN-24** · Períodos (in-sample del diseño) · Spec §5.3, línea 457 (el mapa lo lista en la línea 973 como §5.3). Con el empalme, el BTC arranca en 2017-08-17 con Binance: el redactor debe comprobar que el período de §5.3 para BTC no choca.
- **Origen del pedido:** SC-24 de `docs/_planes/RESPUESTAS_TANDA1-20261128.md` §3 (línea 236) y la fila de la tabla de respuestas (línea 78, ítem «RF-04 · P4», que es un ID de ese plan y no la RF-04 de la Spec; la RF-04 de la Spec es construcción de velas, línea 266).
- Regla de la fase: el empalme cambia resultados; el issue pide que esté antes de la primera corrida.

## Archivos probables
| Ruta | Estado | Por qué |
|---|---|---|
| `packages/backtest/src/datos/fuentes.ts` | existe | lista de fuentes y su origen por activo; ahí va el empalme Bitstamp → Binance |
| `packages/backtest/src/datos/bitstamp.ts` | existe | descarga Bitstamp BTCUSD (`step=14400`) |
| `packages/backtest/src/datos/binance.ts` | existe | descarga Binance BTCUSDT desde 2017-08-17 |
| `packages/backtest/src/datos/manifiesto.ts` | existe | `RUTA_MANIFIESTO = 'data/manifest.json'`; ahí se anota la costura |
| `packages/backtest/src/datos/descargar.ts` | existe | orquesta la descarga por fuente |
| `packages/backtest/src/corrida/datos-mercado.ts` | existe | lee los datos que consume la corrida |
| tests co-ubicados `*.test.ts` de esos archivos | existen | fixtures congelados (`datos/__fixtures__/bitstamp-btcusd-ohlc.json`), sin red (DE-12) |

No se toca `packages/backtest/config/**` (pre-registro, riesgo alto).

## Riesgo previsible
- Ninguna ruta de nivel alto o medio del contrato de riesgo. `packages/backtest/src/datos/**` no está en la lista de la referencia.
- Cambia el resultado de la corrida de BTC: el auditor debe verificar que la costura queda en el manifiesto y que no se tocó la configuración pre-registrada.
- No requiere llave de tanda (no es una tanda).

## Pedidos hermanos
| #N o «sin número» | qué se le deja | cita |
|---|---|---|
| sin número | «se firma al entrar el PR #20» (el issue menciona el PR #20 como momento de firma, no como alcance de esta tarea) | issue.md línea 20 |

## Dudas
1. **Nombre de RF.** El issue cita «RF-03 y §7.1» y el plan cita «RF-04 · P4». El plan usa RF-04 como ID propio de su tabla de respuestas; la RF-04 de la Spec es otra cosa. El redactor trabaja con RF-03 de la Spec y con SC-24 del plan.
2. **Período de BTC.** RN-24 (Spec §5.3) define el período in-sample; el mapa lo muestra truncado. El redactor debe leer §5.3 y confirmar que el empalme no contradice el período de BTC (el issue dice que la EMA200 caliente en 2018 con el empalme).
3. **§7.1.** El issue dice que Bitstamp ya figura como fuente en §7.1. Solo vi la fila del mapa (línea 618, 16 líneas); el redactor debe confirmarlo leyendo el tramo.
4. **Orden con PR #20.** El issue dice que la firma entra con el PR #20. No es decisión de producto; lo anoto para el director.

No hay decisión de producto pendiente: el empalme ya lo respondió `<responsable>` en el plan (SC-24 y la fila de respuestas).

## Adjuntos
No hay adjuntos en esta tarea.
