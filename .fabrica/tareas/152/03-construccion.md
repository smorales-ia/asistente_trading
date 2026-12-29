# Construcción · tarea 152 · bloque 2/7 «ingesta y detección» (RF-21, RF-23) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| packages/radar-core/src/radar/detectar.ts | M | `venceEn` en 4h = primer 21:40:00 de Chile (`America/Santiago`, con `Intl.DateTimeFormat`, sin dependencias) estrictamente posterior a `t`, en UTC (RF-23 P4 · D-13 · RN-41). 1d sin cambio. Helpers privados `paredChile`, `desfaseChile`, `finProximaVentana`; sin `Date.now`, sin `new Date()` vacío |
| supabase/functions/detectar/procesar.ts | M | (1) latido en `alertas_tv` con todo aviso que tiene payload válido y una única combinación activa: un solo upsert, justo después de armar y validar `alert_name`, antes de separar `ninguna`/señal (RF-23 P9 · RF-35 P2 · §6.3); (2) `clase` desde `activos.clase` (`claseDe`, fuera de las 5 clases → `activo_sin_clase`) y tope desde `activos.stop_tope_pct` (`topeStopDe`: en cripto nulo = sin tope; en otra clase nulo o no numérico → `activo_incompleto`) (RF-23 P8); se quitan `CLASE_POR_ACTIVO` y `TOPE_STOP_PCT`. `UNIDAD_COSTO` queda (spec §3 NO) |

Sin cambios en `ingest` (RF-21: el código ya cumplía; el test lo agregó el probador-rojo).

## Criterios → test que lo cubre
Corrida: `pnpm exec vitest run supabase/functions/ingest packages/radar-core/src/radar/detectar.test.ts supabase/functions/detectar supabase/functions/_integracion` → 5 archivos, **50 pasados, 0 fallidos** (antes 9 rojos).
- RF-21 · C1 → `supabase/functions/ingest/ingest.test.ts` › «RF-21 · C1 · contrato del aviso de §4.6 …» (verde).
- RF-21 · C2 → comandos: `4`, `1`, los tres `Deno.env.get` (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `TV_SECRET`), grep de `e5_|toLowerCase|combinacion` vacío; vitest de `ingest` en verde.
- RF-21 · C3 → `node --test scripts/producto/gate-paso.check.mjs`: pass 2, fail 0; `decidir` trae el `deno check` de `ingest` y `vitest run --dir supabase/functions`.
- RF-21 · C4 → la rama no toca `ingest.ts`, `index.ts`, `deno.json` de `ingest` ni `supabase/config.toml` (`git diff --name-only origin/dev...HEAD`); vitest de `ingest` e `_integracion` en verde.
- RF-23 · C1 → `detectar.test.ts` › «Tanda 3 · C1 · 4h vence a las 21:40 de Chile de la próxima ventana» (verde).
- RF-23 · C2 → `detectar.test.ts` › «Tanda 3 · C2 · BTC corto → sin_corto; …» (verde); `pnpm --filter radar-core test`: 31 archivos, 193 pasados.
- RF-23 · C3 → grep de reloj/azar/imports en `detectar.ts` vacío; `pnpm deno:check` código 0.
- RF-23 · C4 a C11 → `procesar.test.ts` › «Tanda 3 · C4» … «Tanda 3 · C11» (verdes, incluidas las ampliaciones de C7 y C10 de `02-pruebas.md`).
- RF-23 · C12 → grep de `CLASE_POR_ACTIVO|TOPE_STOP_PCT|xauusd: '|indice: 2\.5` vacío; vitest de `detectar` e `_integracion` en verde; `pnpm exec deno check --config supabase/functions/detectar/deno.json supabase/functions/detectar/index.ts` código 0.

Además: `pnpm typecheck` código 0; `pnpm exec vitest run packages/backtest supabase/functions` 514 pasados, 1 omitido (la equivalencia backtest↔radar sigue verde); `node scripts/fabrica/base-vigente.mjs revisar --spec …` → «SIN PLANTILLAS», código 0. En Deno, `venceEn` da lo mismo que en Node y cruza bien los cambios de hora de Chile de 2026 (5-abr y 6-sep).

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica (vuelta 1).

## Desvíos
- Ninguno respecto de la spec. Decisión de construcción: el latido va en un solo punto, tras validar la combinación (spec S4). Por eso también lo dejan un aviso con estrategia sin detector (`estrategia_sin_detector`, hoy solo E5) y un aviso que después falla por datos del radar (`activo_sin_clase`, `sin_parametros`, base caída): la alerta de TradingView sí llegó. Los cuatro casos sin latido de la spec (`payload_invalido`, `combinacion_inactiva`, `combinacion_ambigua`, `ya_procesado`) siguen sin él (C7).
- El tope de stop se valida solo en el activo de la señal: el `Instrumento` de radar-core no lleva tope y las posiciones de otros activos no lo usan. La `clase`, en cambio, se valida en todos (C10 «posición sin clase»).

## Notas para el PR (fuera del alcance, FA-128)
- Orden de despliegue (spec RF-23 §6): `detectar` exige `activos.clase` y `stop_tope_pct`; en `iapro-dev` deben llegar antes la migración 0023 y un `pnpm backtest subir` (ya copia las dos columnas: `packages/backtest/src/subir.ts:50`). Si no, falla en cerrado con `activo_sin_clase`/`activo_incompleto`.
- `supabase/functions/detectar/deno.lock` aparece sin seguimiento en la carpeta de trabajo; ya estaba antes de esta vuelta (lo deja `deno check`). No lo toqué ni va al commit.

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.
