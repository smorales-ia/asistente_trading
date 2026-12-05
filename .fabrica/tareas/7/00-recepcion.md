# Recepción · tarea #7 · Tanda: Radar A · backtest completo con su consola (IF-01)

- **Interfaz:** IF-01 (Backtest) · **Tipo:** feat · **Scope:** backtest
- **Modo:** tanda con llave `radar-tanda1-20261125`, bloque A. Fase actual: specs.

## Requisitos
Son los RF-01 a RF-18 de la Spec §3.3, con el orden de bloques de la Spec §3.4. Mapa (`docs/brain/spec-mapa.md`), línea de la definición:

| ID | Título corto | Línea | § |
|---|---|---:|---|
| RF-01 | Indicadores con semilla Pine (`radar-core/src/indicadores/`) | 263 | §3.3 |
| RF-02 | Configuración congelada y `canonicalHash()` (`packages/backtest/config/`) | 264 | §3.3 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar`) | 265 | §3.3 |
| RF-04 | Construcción de velas y eventos macro (`pnpm backtest velas`) | 266 | §3.3 |
| RF-05 | Motor de simulación (`radar-core/src/motor/`) | 267 | §3.3 |
| RF-06 | Gestión de posición como variante declarada | 268 | §3.3 |
| RF-07 | Veto macro y fin de semana | 269 | §3.3 |
| RF-08 | Estadística (`radar-core/src/estadistica/`) | 270 | §3.3 |
| RF-09 | Estrategias E1, E2, E3 (`radar-core/src/estrategias/`) | 271 | §3.3 |
| RF-10 | Matriz de corridas (`pnpm backtest correr`) | 272 | §3.3 |
| RF-11 | Clasificación TS y SQL (`clasificar_backtest()`) | 273 | §3.3 |
| RF-12 | Registro en Supabase (`pnpm backtest subir`) | 274 | §3.3 |
| RF-13 | Informe por estrategia (`pnpm backtest informe`) | 275 | §3.3 |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`) | 276 | §3.3 |
| RF-15 | IF-01 · Corridas y Detalle de corrida | 277 | §3.3 |
| RF-16 | IF-01 · Estrategias y combinaciones y RPC `decidir_combinacion` | 278 | §3.3 |
| RF-17 | IF-01 · Pre-registro y Datos | 279 | §3.3 |
| RF-18 | Corrida en GitHub Actions (`backtest-corrida.yml`) | 280 | §3.3 |

Sin ⚠ en el mapa para RF-01 a RF-18. Las RN que citan los RF (RN-09 a RN-13, RN-18 a RN-30) quedan para el redactor; no las interpreto aquí.

## Bloques de la tanda

| k | Bloque | RF | Base |
|---|---|---|---|
| 1 | cimientos: monorepo, radar-core, indicadores, config | RF-01, RF-02 | sí |
| 2 | datos: descargas, velas alineadas, eventos macro, manifiesto | RF-03, RF-04 | sí |
| 3 | motor: simulación, costos, tamaño, escalera, vetos | RF-05, RF-06, RF-07 | sí |
| 4 | estrategias E1, E2, E3 y estadística | RF-08, RF-09 | no |
| 5 | matriz de corridas y clasificación | RF-10, RF-11 | no |
| 6 | Supabase: esquema, Storage, subida, informe, fixtures | RF-12, RF-13, RF-14 | no |
| 7 | IF-01: corridas, detalle, combinaciones, pre-registro, datos | RF-15, RF-16, RF-17 | no |
| 8 | corrida en GitHub Actions | RF-18 | no |
| 9 | integración | INT-1 | no |

## Archivos probables
- `packages/radar-core/` → a crear (no existe). Indicadores, motor, estrategias, estadística, `canonicalHash`.
- `packages/backtest/` → a crear (no existe). CLI y `config/{params,criteria,instruments}.yaml`, `prereg.md`; riesgo alto.
- `apps/dashboard/app/backtest/**` → a crear (no existe). RF-15 a RF-17.
- `supabase/migrations/0002_backtest.sql` → existe; hoy solo crea `estrategias` y `activos`. Faltan `backtests`, `combinaciones`, `preregistros`, `criterios` y la RPC `decidir_combinacion`: van en una migración nueva (no se edita una ya aplicada en dev).
- `supabase/tests/0002_backtest.test.sql` → existe; pgTAP de RF-11 y RF-16.
- `package.json` → existe (scripts `backtest`); riesgo alto. `pnpm-workspace.yaml` → no lo comprobé (ver Dudas).
- `.github/workflows/backtest-corrida.yml` → a crear (no existe) para RF-18.
- `docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md` → existe (plan de la llave); lo cita el issue, no lo leí.

## Riesgo previsible
- **Alto:** `packages/backtest/config/**` (pre-registro, RF-02), `package.json` y lockfile, `.github/workflows/backtest-corrida.yml` (`.github/**`), `supabase/migrations/**` (riesgo del proyecto, `riesgo.reglas_proyecto`).
- **Medio:** `packages/radar-core/src/motor/**` si cambia la semántica de una transición (lo valora el revisor-riesgo).
- **Candado:** `.github/**` es del candado por agente salvo lo que la llave abra. La llave misma (`.fabrica/llave.json`) y el núcleo (`gate.yml`, `auto-merge.yml`, hooks, `settings.json`) no se tocan desde aquí. Si el candado niega `backtest-corrida.yml`, la tarea queda BLOQUEADO más adelante; no lo rodeo.

## Pedidos hermanos
| Número | Qué se le deja | Cita |
|---|---|---|
| Tanda 2 (sin número de issue aún) | RF-30 comparación de indicadores con velas exportadas de TradingView (no entra en RF-01) | Spec §3.3 RF-01 «Listo cuando»; issue, sección Respuestas (RF-01) |
| Tanda 2 (solo tras Puerta 1) | RF-20 a RF-39 (radar, IF-02) | Spec §16.4 y §4.5; el issue no las pide |

Ambos tienen número de RF en la Spec. No hay alcance sin dueño: no se bloquea.

## Dudas
1. **Fixtures reales para RF-01.** El «Listo cuando» pide 300 velas reales por activo congeladas en `packages/radar-core/fixtures/indicadores/`. Esas velas solo se bajan en Actions o en el PC (RT-12); la nube no las puede descargar. Supuesto conservador: el redactor deja esos fixtures como pendiente de la descarga y no inventa velas. Lo decide `<responsable>` (quién baja y cuándo).
2. **RF-02 y la firma.** El test «los yaml no difieren de la fila `preregistros` vigente» necesita una base real. Supuesto: en la construcción se prueba con una fila de fixture; la firma real es el merge (Respuestas, RF-02).
3. **`pnpm-workspace.yaml` y `package.json`.** Son los de la Spec §2.5 y la skill `stack-app`, pero no verifiqué su contenido actual. Lo comprueba el redactor.
4. **Tanda, no se parte.** Son 18 RF en un PR por modo tanda, como lo pide la Spec §16.4. No aplica «una RF por tarea».
5. **Sin decisión de producto pendiente.** Las decisiones de Sergio del 25-nov-2026 están en Respuestas y en la Spec 1.1.0. No hay `BLOQUEADO: decisión de producto`.

## Adjuntos
No hay `adjuntos/` en la tarea.
