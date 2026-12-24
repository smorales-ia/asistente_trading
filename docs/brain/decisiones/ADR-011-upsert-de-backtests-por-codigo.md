# ADR-011 · El upsert de `backtests` resuelve por `codigo`, no por el índice de seis columnas

- **Fecha:** 23-dic-2026
- **Estado:** aceptada
- **Contexto:** RNF-03 · Spec §6.2 · RF-11 · corrida 51413661040

## El problema

La corrida 51413661040 simuló el bloque base completo —32 corridas, cuatro estrategias— y murió al guardar:

```
subir: la base respondió 409 al escribir la fila en backtests
corrida: automatica: «subir base-e1-btcusdt-1d-base» terminó con código 1; la corrida se detuvo ahí
```

`public.backtests` tiene **dos** reglas de unicidad:

| Regla | Columnas | Dónde |
|---|---|---|
| `backtests_codigo_key` | `codigo` | `0004_backtests.sql:24` (`codigo text not null unique`) |
| `backtests_corrida_unica` | `estrategia_id, activo_id, timeframe, periodo, variante, params_hash` | `0004_backtests.sql:65` |

`subir` hacía `on_conflict` sobre la segunda. Un `ON CONFLICT` resuelve **una** regla; las demás siguen siendo
restricciones que el INSERT puede violar. Y las dos no coinciden: el índice incluye `params_hash`, pero `codigo` se
arma con cinco dimensiones y **sin** el hash (`plan.ts:138`):

```
`${bloque}-${estrategia}-${activo}-${timeframe}-${variante}`
```

Así que al cambiar los parámetros —agregar E4 a `params.yaml`— el índice de seis vio una corrida nueva, el INSERT
salió, y chocó con `codigo`, que seguía siendo el mismo. Postgres no lo resolvió y PostgREST devolvió 409.

**Esto no era del E4.** Los parámetros se versionan una vez al mes por diseño, así que el defecto habría aparecido en
la primera corrida posterior a cualquier cambio de parámetros, y siempre después de simular, que es lo más caro.

## La decisión

`UNICIDAD = 'codigo'`.

Se eligió `codigo` y no el índice de seis porque **todo el resto del sistema ya trata el código como la identidad de
la corrida, y ya sobrescribe lo anterior**:

- la pantalla de detalle vive en `/backtest/corridas/[codigo]` y consulta con `.eq('codigo', …)` esperando **una**
  fila: dos filas con el mismo código la romperían;
- los objetos del bucket son `<codigo>/trades.csv` y `<codigo>/equity.svg`, subidos con `x-upsert`;
- la carpeta local es `results/<codigo>/`, que la corrida reescribe.

La pieza que discrepaba era ese índice. Resolver por `codigo` las hace coincidir: una corrida es un código, y volver
a correrla actualiza sus métricas.

## Lo que se descartó

- **Quitar el `unique` de `codigo`.** Deja que convivan varias filas por código, una por versión de parámetros, y
  conserva el histórico. Se descartó porque **rompe la pantalla de detalle**: su consulta espera una sola fila.
- **Meter el `params_hash` en el `codigo`.** Conceptualmente lo más correcto —una corrida con otros parámetros es
  otra corrida— y conserva el histórico sin romper la unicidad. Se descartó por invasiva: cambia los nombres de las
  carpetas de `results/`, las rutas del bucket, los informes y las URLs de la pantalla, sin que nada de eso lo pida
  un requisito.

## Lo que esto cuesta

**El histórico por versión de parámetros no se guarda:** la corrida nueva pisa las métricas de la anterior para el
mismo código. En la práctica ya era así —el CSV y la curva del bucket se sobrescribían con `x-upsert`, y `results/`
también—, así que la decisión alinea la tabla con lo que ya ocurría; no empeora nada, pero tampoco arregla eso.

**Queda una pregunta de producto para Sergio:** si en algún momento quiere comparar la misma combinación bajo dos
versiones de parámetros, hay que meter el `params_hash` en el `codigo` (la opción descartada arriba) y el histórico
empieza desde ese cambio, no antes. Hoy nada en la Spec lo pide.

## Cómo se evita que vuelva

Tres tests en `subir.test.ts` fijan el target, comprueban que `codigo` está declarada única en una migración (sin
eso, el `on_conflict` ni siquiera se puede inferir) y que el índice de seis columnas sigue existiendo, para que la
idempotencia que nombra la Spec §6.2 no se pierda de pasada. La trampa —que un upsert resuelve una sola de varias
reglas únicas— queda escrita arriba de ellos.

## Relacionadas

- [ADR-010](ADR-010-e4-continuacion-tras-pausa-de-volatilidad.md) · E4, cuya incorporación cambió el `params_hash` y
  destapó esto
