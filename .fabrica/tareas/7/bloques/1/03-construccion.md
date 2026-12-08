# Construcción · tarea 7 · bloque 1/9 (RF-01, RF-02) · vuelta 1
Estado: LISTA

## Archivos
| Ruta | A/M/D | Qué y por qué |
|---|---|---|
| `package.json` | M | solo `devDependencies.deno` `2.9.6` exacta (RF-01 S2): deja el binario en `node_modules/.bin` y `pnpm deno:check` corre de verdad |
| `pnpm-lock.yaml` | M | importadores `packages/radar-core` y `packages/backtest`; `deno@2.9.6`, `yaml@2.8.1`, `@types/node@22.20.7` (`pnpm install --lockfile-only` + `--frozen-lockfile`) |
| `packages/radar-core/package.json` | A | `radar-core`, `private`, `type: module`, `exports` → `./src/mod.ts`, scripts `typecheck`/`test`, sin `dependencies`; devDependencies solo `typescript` 5.7.3 y `vitest` 4.1.10 |
| `packages/radar-core/tsconfig.json` | A | extiende la base; `include` `src` y los JSON de `fixtures` |
| `packages/radar-core/src/mod.ts` | A | reexporta los seis indicadores, el tipo `Bandas`, `canonicalHash` y `canonicalJson` (imports relativos `.ts`) |
| `packages/radar-core/src/indicadores/indicadores.ts` | A | `sma`, `ema`, `rma`, `rsi`, `atr`, `bollinger` con semilla Pine (RN-18); `NaN` sin valor; no mutan la entrada |
| `packages/radar-core/src/hash/canonical.ts` | A | JSON canónico (claves ordenadas, sin espacios) + sha256 hex por Web Crypto de `globalThis` (sin `node:*`) |
| `packages/radar-core/fixtures/indicadores/{spx,ndx,xauusd,eurusd,btcusd}.json` | A | 300 velas sintéticas por activo (`origen: "sintetica"`, semilla 1001–1005) + las 8 series esperadas |
| `scripts/producto/referencia-indicadores.mjs` | A | generador independiente (fórmulas vela a vela del manual de Pine v6, azar mulberry32, sin funciones trascendentes); `--verificar [--dir]` compara byte a byte |
| `packages/backtest/package.json` | A | `backtest`, script `cli` = `node src/cli.ts` (Node 22 quita los tipos solo), `yaml` 2.8.1, `radar-core` `workspace:*`; dev: `@types/node` 22.20.7 (lo exige `typecheck` por `node:fs`), `typescript`, `vitest` |
| `packages/backtest/tsconfig.json` | A | extiende la base, `types: ["node"]`, `include: ["src"]` |
| `packages/backtest/src/cli.ts` | A | `pnpm backtest <orden>`; hoy solo `prereg` (descarta el `--` que agrega pnpm) |
| `packages/backtest/src/config.ts` | A | `leerConfiguracion(carpeta)` y `CARPETA_CONFIG`: parsea los tres yaml y lee `prereg.md` |
| `packages/backtest/src/prereg.ts` | A | `hashPrereg`, `sinLineaHash`, `ejecutarPrereg` (contrato de `02-pruebas.md`): `--solo-archivo`; si no, exige las 2 variables, GET del vigente, POST si no hay; nunca imprime la clave ni el cuerpo |
| `packages/backtest/config/params.yaml` | A | valores de C5 con su RN en cada línea; `riesgo.escalera.3.riesgo_pct: null` + pendiente |
| `packages/backtest/config/criteria.yaml` | A | umbrales de C7 (RN-05, RN-28…RN-31) |
| `packages/backtest/config/instruments.yaml` | A | 9 activos de C8 con `clase`, `fuente_datos`, `session_close_utc`; lo que la Spec no da en `null` + pendiente |
| `packages/backtest/config/prereg.md` | A | Reglas, Variantes permitidas, Criterios, Expectativa a 6 meses, Pendientes (todas las rutas null + los 4 supuestos) y `canonical_hash: f8a711ef686720b9582f533ee5dc73fe431717d2faf671f450adabdf9579d35b` |
| `supabase/migrations/0003_preregistros.sql` | A | tabla `preregistros` (§6.2), check del hash, índice único parcial de un solo `vigente`, RLS + `preregistros_leer`, permisos; `firmar_preregistro(p_id, p_firmado_por, p_tag_git)` `security definer`, `search_path = ''`, solo `service_role` |
| `supabase/tests/0003_preregistros.test.sql` | A | pgTAP de C18–C21 (36 pruebas); el probador no lo creó (02-pruebas.md: «fuera de lo que puedo editar») y está en §4 de la spec |

## Criterios → test que lo cubre
- RF-01 · C1–C8 → `packages/radar-core/src/indicadores/indicadores.test.ts` (C1–C5 y los 15 casos C6–C8 de los 5 activos): verde con `pnpm exec vitest run packages/radar-core packages/backtest` (4 archivos, 36 casos).
- RF-01 · C9 → `node scripts/producto/referencia-indicadores.mjs --verificar` código 0; con una copia en un temporal y un número de `esperado.ema20` de `ndx.json` cambiado, `--verificar --dir <temporal>` código 1 y nombra `ndx.json`.
- RF-01 · C10 → el grep sobre el generador: salida vacía.
- RF-01 · C11 → los dos grep sobre `packages/radar-core/src`: salida vacía (código 1).
- RF-01 · C12 → el `node -e` sobre `packages/radar-core/package.json`: código 0.
- RF-01 · C13 → `pnpm deno:check`: imprime `gate-paso deno:check: deno check packages/radar-core/src/mod.ts`, sin `AVISO`, código 0.
- RF-01 · C14 → `pnpm typecheck` y `pnpm test` código 0; ambos recorren `packages/radar-core` y `packages/backtest` (23 + 13 casos en verde).
- RF-02 · C1–C3 → `packages/radar-core/src/hash/canonical.test.ts`, verde.
- RF-02 · C4 → grep sin salida (código 1) · `grep -c '"dependencies"' packages/radar-core/package.json` = `0` · `pnpm deno:check` código 0.
- RF-02 · C5–C10 → `packages/backtest/src/config.test.ts`, verde.
- RF-02 · C11–C17 → `packages/backtest/src/prereg.test.ts`, verde; además `pnpm backtest prereg --solo-archivo && git diff --exit-code -- packages/backtest/config/prereg.md ':(exclude).fabrica'` código 0.
- RF-02 · C18–C21 → `supabase/tests/0003_preregistros.test.sql`: **NO VERIFICABLE aquí** (no hay Docker: `docker ps` no conecta; spec S9). `node scripts/producto/supabase-validar.mjs` código 0 (3 migraciones, RLS en la misma migración, sin secretos).
- Estándar: `node scripts/fabrica/alcance.mjs verificar 7` → CE1, CE2, CE3 OK; `base-vigente.mjs revisar` código 0 (sin plantillas); `pnpm brain:check`, `pnpm spec:check` y `pnpm portabilidad:check` en verde.

## Pendientes del aprobador (vuelta 2 o 3)
- No aplica: vuelta 1.

## Desvíos
- **Fixtures escritos por el generador, no con Write.** Los 5 JSON (~78 KB cada uno, 300 velas y 10 series de 300 números) los escribe `node scripts/producto/referencia-indicadores.mjs`, que es el generador que pide la spec («el mismo generador recalcula `esperado`»); escribirlos a mano con Write era impracticable y daría el mismo byte a byte que `--verificar` comprueba. Lo demás, con Write y Edit.
- **`mod.ts` exporta también `canonicalJson` y el tipo `Bandas`** (además de lo que piden RF-01 y RF-02): `canonicalJson` es la mitad de `canonicalHash` y deja ver el texto que se hashea. Si el revisor lo prefiere privado, se saca sin tocar tests.
- **`instruments.yaml` no trae `instrumento_vivo`, `broker`, `horario_mercado`, `spread_costo` ni `cluster`** de §6.2: la Spec no da sus valores por activo (serían `null` sin criterio), el clúster vive en `params.yaml` (S11) y `costo_por_operacion` hace de `spread_costo`. Lo sincroniza RF-12; si su spec los necesita, entran ahí como `null` + pendiente.
- **`firmar_preregistro()` no llama `es_dueno()`:** la ejecuta solo `service_role` (S3: el workflow, sin sesión de usuario); `anon` y `authenticated` no tienen `execute` (42501). La skill `plataforma-datos` pide validar al que llama; aquí la validación es el permiso, porque ninguna persona firma.
- `vigente` es `not null default false` (la Spec solo dice boolean): el POST de `prereg` lo manda en `true`.
- Versiones elegidas (la spec deja la de deno y @types/node al constructor): `deno` 2.9.6 (la `latest` del registro) y `@types/node` 22.20.7 (la última de la línea 22, igual a Node 22).

## Tests que creo mal (no los toqué: decide el aprobador)
- Ninguno.

## Notas para el director (fuera de alcance, FA-128)
- El pgTAP de 0003 usa `set local role service_role | authenticated | anon` como en la documentación de Supabase; sin Docker no lo pude correr. Lo prueba el job de Supabase del CI o una base local.
- `pnpm brain:check` sale 0 pero avisa `[tamano]` de tres agentes en `.claude/agents/` (61 líneas, máximo 60): ya estaba en la rama, no es de este bloque.
- Pendiente del PR para Sergio (RF-01 S1): cambiar las velas sintéticas por 300 reales por activo bajadas en Actions o en el PC; el generador recalcula `esperado`. Y los `null` + pendientes de `prereg.md`: si el PR se mergea así, quedan firmados así (RF-02 P1).
