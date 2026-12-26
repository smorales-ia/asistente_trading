# Mapa de la Spec · generado, no editar a mano

> Generado por `pnpm spec:mapa` (`scripts/brain/spec-mapa.mjs`) desde `docs/_md/Radar_Especificacion_Proyecto_v1_2_12.md`. **No es especificación**: solo
> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.
> Si este mapa no calza con la Spec, el CI falla (`--check`): regenéralo en el mismo commit que cambia la Spec.

- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_12.md` · versión del cuerpo **1.2.12** · 1588 líneas
- **sha256:** `0cf04cf40405d0a3`
- **Portada + historial de versiones:** líneas 1–14; nota metodológica y cambios entre versiones: 15–55.
  Es historia (55 líneas): no la leas para construir; usa la tabla de versiones si necesitas una.

## Secciones

| § | Título | IF | Desde | Hasta | Líneas |
|---|---|---|---:|---:|---:|
| — |   Historial de versiones |  | 15 | 35 | 21 |
| — |   Qué cambió frente a los archivos de origen |  | 36 | 55 | 20 |
| §1 | Visión, alcance, puertas y expectativas |  | 56 | 119 | 64 |
| §1.1 |   Qué es el producto |  | 58 | 75 | 18 |
| §1.2 |   Alcance |  | 76 | 86 | 11 |
| §1.3 |   Puertas |  | 87 | 95 | 9 |
| §1.4 |   Expectativa escrita |  | 96 | 101 | 6 |
| §1.5 |   Reglas del proyecto que ninguna tarea cambia |  | 102 | 119 | 18 |
| §2 | Arquitectura y stack |  | 120 | 243 | 124 |
| §2.1 |   Principios heredados de la Software Factory |  | 122 | 137 | 16 |
| §2.2 |   Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba) |  | 138 | 160 | 23 |
| §2.3 |   Decisiones del equipo (DE-xx) |  | 161 | 181 | 21 |
| §2.4 |   Mapa de componentes |  | 182 | 203 | 22 |
| §2.5 |   Estructura del repositorio |  | 204 | 243 | 40 |
| §3 | Tanda 1 · Backtest (IF-01) | IF-01 | 244 | 347 | 104 |
| §3.1 |   Objetivo | IF-01 | 246 | 254 | 9 |
| §3.2 |   Interfaz IF-01 · Consola de Backtest | IF-01 | 255 | 268 | 14 |
| §3.3 |   Requisitos funcionales | IF-01 | 269 | 294 | 26 |
| §3.4 |   Bloques de la tanda (orden de construcción) | IF-01 | 295 | 310 | 16 |
| §3.5 |   Qué entrega la Tanda 1 a la Tanda 2 | IF-01 | 311 | 320 | 10 |
| §3.6 |   Resultado de la Puerta 1 (24-dic-2026) | IF-01 | 321 | 347 | 27 |
| §4 | Tanda 2 · Radar de Oportunidades (IF-02) | IF-02 | 348 | 621 | 274 |
| §4.1 |   Objetivo | IF-02 | 350 | 355 | 6 |
| §4.2 |   Flujos | IF-02 | 356 | 365 | 10 |
| §4.3 |   Requisitos funcionales | IF-02 | 366 | 390 | 25 |
| §4.4 |   Interfaz IF-02 · Dashboard del Radar | IF-02 | 391 | 396 | 6 |
| §4.5 |   Bloques de la tanda | IF-02 | 397 | 411 | 15 |
| §4.6 |   Respuestas a la fase «solo specs» de la Tanda 2 (25-dic-2026) | IF-02 | 412 | 621 | 210 |
| §5 | Estrategias y reglas de trading |  | 622 | 898 | 277 |
| §5.1 |   Reglas comunes |  | 628 | 651 | 24 |
| §5.2 |   Las estrategias |  | 652 | 762 | 111 |
| §5.3 |   Períodos y pre-registro |  | 763 | 769 | 7 |
| §5.4 |   Matriz de corridas y métricas |  | 770 | 790 | 21 |
| §5.5 |   Criterios de aprobación |  | 791 | 853 | 63 |
| §5.6 |   Guardián |  | 854 | 864 | 11 |
| §5.7 |   Validaciones del radar (código, antes de emitir) |  | 865 | 879 | 15 |
| §5.8 |   Errores que invalidan un backtest |  | 880 | 898 | 19 |
| §6 | Modelo de datos (Supabase · Postgres) |  | 899 | 959 | 61 |
| §6.1 |   Acceso y seguridad (RNF-04) |  | 905 | 913 | 9 |
| §6.2 |   Tablas del backtest (Tanda 1) |  | 914 | 924 | 11 |
| §6.3 |   Tablas del radar (Tanda 2) |  | 925 | 942 | 18 |
| §6.4 |   RPC y crons |  | 943 | 959 | 17 |
| §7 | Integraciones externas |  | 960 | 1038 | 79 |
| §7.1 |   Datos de mercado gratuitos |  | 962 | 977 | 16 |
| §7.2 |   TradingView |  | 978 | 989 | 12 |
| §7.3 |   OANDA Global Markets |  | 990 | 997 | 8 |
| §7.4 |   Resend y Pushover (desde n8n) |  | 998 | 1005 | 8 |
| §7.5 |   Fixtures y puente con Pine |  | 1006 | 1015 | 10 |
| §7.6 |   Calendario macro en vivo (Flujo A) |  | 1016 | 1023 | 8 |
| §7.7 |   Dólar observado e impuestos (journal) |  | 1024 | 1029 | 6 |
| §7.8 |   Claude API |  | 1030 | 1038 | 9 |
| §8 | Interfaz de usuario (v0.dev → Next.js) |  | 1039 | 1116 | 78 |
| §8.1 |   Reglas de interfaz (heredadas de la fábrica) |  | 1041 | 1055 | 15 |
| §8.2 |   Pantallas IF-01 (Tanda 1) | IF-01 | 1056 | 1065 | 10 |
| §8.3 |   Pantallas IF-02 (Tanda 2) | IF-02 | 1066 | 1093 | 28 |
| §8.4 |   Procedimiento v0.dev → repositorio |  | 1094 | 1116 | 23 |
| §9 | Automatización (n8n) |  | 1117 | 1164 | 48 |
| §9.1 |   Rol y límites |  | 1119 | 1125 | 7 |
| §9.2 |   Workflows |  | 1126 | 1137 | 12 |
| §9.3 |   Dónde viven y cómo se prueban |  | 1138 | 1147 | 10 |
| §9.4 |   Despliegue a prd |  | 1148 | 1154 | 7 |
| §9.5 |   Infraestructura |  | 1155 | 1164 | 10 |
| §10 | Requisitos no funcionales |  | 1165 | 1183 | 19 |
| §11 | Restricciones técnicas, de seguridad y regulatorias |  | 1184 | 1203 | 20 |
| §12 | Instalación, ambientes y portabilidad |  | 1204 | 1291 | 88 |
| §12.1 |   Ambientes |  | 1206 | 1217 | 12 |
| §12.2 |   Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía) |  | 1218 | 1236 | 19 |
| §12.3 |   Instalación local (desarrollo) |  | 1237 | 1247 | 11 |
| §12.4 |   Despliegue |  | 1248 | 1256 | 9 |
| §12.5 |   Costos por fase |  | 1257 | 1265 | 9 |
| §12.6 |   Independencia de la fábrica y portabilidad (RNF-11) |  | 1266 | 1291 | 26 |
| §13 | Índice de Reglas de Negocio |  | 1292 | 1345 | 54 |
| §14 | Glosario del dominio |  | 1346 | 1376 | 31 |
| §15 | Puntos pendientes de definición (D-xx) |  | 1377 | 1403 | 27 |
| §16 | Cómo construye la fábrica este proyecto |  | 1404 | 1564 | 161 |
| §16.1 |   `factory.config.json` propuesto |  | 1406 | 1489 | 84 |
| §16.2 |   Las 4 skills de proyecto (nombre fijo; las escribe este repo) |  | 1490 | 1498 | 9 |
| §16.3 |   Orden de puesta en marcha (Fase 0, antes de la Tanda 1) |  | 1499 | 1516 | 18 |
| §16.4 |   Texto de los issues de tanda (listos para pegar) |  | 1517 | 1546 | 30 |
| §16.5 |   Rutinas en la nube |  | 1547 | 1556 | 10 |
| §16.6 |   Lo que la fábrica no decide |  | 1557 | 1564 | 8 |
| §17 | Cronograma con puertas |  | 1565 | 1578 | 14 |
| — | Cierre y trazabilidad documental |  | 1579 | 1588 | 10 |

## Historial de versiones (portada)

| Versión | Fecha | Línea |
|---|---|---:|

## IDs

Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;
**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);
**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–55).
⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes
de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el
repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).


### RF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RF-01 | Indicadores con semilla Pine en `radar-core/src/indicadores/ |  | 276 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-02 | Configuración congelada: `packages/backtest/config/params.ya |  | 277 (§3.3) |  | §1.3 · §3.2 ×2 · §3.3 ×2 · §3.4 · §8.2 · §16.4 | 1 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar <fuente>`):  |  | 278 (§3.3) |  | §3.4 · §10 · §15 ×2 · §16.4 | 1 |
| RF-04 | Construcción de velas (`pnpm backtest velas`): desde 1h, 4h  |  | 279 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-05 | Motor de simulación en `radar-core/src/motor/`: `fills.ts` ( |  | 280 (§3.3) |  | §3.3 · §3.4 · §5.8 · §16.4 | 1 |
| RF-06 | Gestión de posición como variante declarada: `{sin_be, be_1r |  | 281 (§3.3) |  | §3.4 · §16.4 |  |
| RF-07 | Veto macro y fin de semana: sin entradas 24 h antes de FOMC, |  | 282 (§3.3) |  | §3.4 · §16.4 | 3 |
| RF-08 | Estadística en `radar-core/src/estadistica/`: t-stat de la e |  | 283 (§3.3) |  | §3.4 · §16.4 |  |
| RF-09 | Estrategias E1, E2, E3 en `radar-core/src/estrategias/{e1,e2 |  | 284 (§3.3) |  | §3.4 · §16.4 |  |
| RF-10 | Matriz de corridas (`pnpm backtest correr --bloque <base |  | 285 (§3.3) |  | §3.4 · §10 · §16.4 |  |
| RF-11 | Clasificación: `clasificarBacktest()` en `radar-core` aplica |  | 286 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-12 | Registro en Supabase (`pnpm backtest subir <run_id>`): fila  |  | 287 (§3.3) |  | §3.4 · §16.4 |  |
| RF-13 | Informe por estrategia (`pnpm backtest informe`): Markdown e |  | 288 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`): 20 oper |  | 289 (§3.3) |  | §3.4 · §16.4 ×2 |  |
| RF-15 | IF-01 · Corridas y Detalle de corrida (§3.2) en `apps/dashbo |  | 290 (§3.3) |  | §3.4 · §16.4 |  |
| RF-16 | IF-01 · Estrategias y combinaciones (solo lectura) y la RPC  |  | 291 (§3.3) |  | §3.2 ×2 · §3.3 · §3.4 · §8.2 · §16.4 | 1 |
| RF-17 | IF-01 · Pre-registro y Datos |  | 292 (§3.3) |  | §3.4 · §16.4 |  |
| RF-18 | Corrida en GitHub Actions: `.github/workflows/backtest-corri |  | 293 (§3.3) |  | §2.5 · §3.2 · §3.3 · §3.4 · §16.4 · §17 | 2 |
| RF-20 | Esquema del radar (§6.3): `eventos_webhook`, `senales`, `pos |  | 370 (§4.3) |  | §4.5 · §4.6 ×6 · §16.4 |  |
| RF-21 | Edge Function `ingest` (`verify_jwt=false`): valida `k` (sec |  | 371 (§4.3) |  | §4.2 · §4.3 · §4.5 · §4.6 ×6 · §16.4 |  |
| RF-22 | Trigger `after insert` en `eventos_webhook` que llama a `det |  | 372 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-23 | Edge Function `detectar` con radar-core: todo aviso procesad |  | 373 (§4.3) |  | §3.5 · §4.2 · §4.3 · §4.5 · §4.6 ×14 · §16.4 | 1 |
| RF-24 | Edge Function `guardian` (pg_cron 17:10 America/New_York, so |  | 374 (§4.3) |  | §4.2 · §4.5 · §4.6 ×10 · §16.4 |  |
| RF-25 | RPC `decidir_senal(senal_id, decision, precio_real, motivo)` |  | 375 (§4.3) |  | §4.2 · §4.5 · §4.6 ×7 · §16.4 |  |
| RF-26 | RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd,  |  | 376 (§4.3) |  | §4.2 · §4.5 · §4.6 ×8 · §16.4 | 1 |
| RF-27 | Edge Function `redactar` con Claude `claude-haiku-5-5`, `eff |  | 377 (§4.3) |  | §4.2 · §4.5 · §4.6 ×9 · §7.8 · §16.4 |  |
| RF-28 | Informe mensual: vista materializada `metricas_mensuales` po |  | 378 (§4.3) |  | §4.2 · §4.5 · §4.6 ×10 · §7.8 · §13 · §16.4 | 2 |
| RF-29 | Cola `notificaciones` (`pendiente` → `enviada` / `fallida`,  |  | 379 (§4.3) |  | §4.5 · §4.6 ×11 · §6.3 · §8.3 · §16.4 |  |
| RF-30 | Pine v6 `pine/<estrategia>_radar.pine`: `strategy()` con `ca |  | 380 (§4.3) |  | §3.3 · §3.5 · §4.2 · §4.5 · §4.6 ×9 · §16.4 | 2 |
| RF-31 | n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`,  |  | 381 (§4.3) |  | §4.5 ×2 · §4.6 ×19 · §16.4 |  |
| RF-32 | IF-02 · Señales (`/radar`): señal activa con entrada, stop,  |  | 382 (§4.3) |  | §4.4 · §4.5 · §4.6 ×10 · §16.4 |  |
| RF-33 | IF-02 · Posiciones (`/radar/posiciones`): abiertas con riesg |  | 383 (§4.3) |  | §4.4 · §4.5 · §4.6 ×8 · §16.4 | 1 |
| RF-34 | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metric |  | 384 (§4.3) |  | §4.4 · §4.5 · §4.6 ×3 · §16.4 | 1 |
| RF-35 | IF-02 · Sistema (`/radar/sistema`): semáforo de alertas de T |  | 385 (§4.3) |  | §4.4 · §4.5 · §4.6 ×12 · §7.2 · §16.4 |  |
| RF-36 | IF-02 · Parámetros (`/radar/parametros`): fila nueva en `par |  | 386 (§4.3) |  | §4.4 · §4.5 ×2 · §4.6 ×7 · §16.4 | 1 |
| RF-37 | Observabilidad: `jobs_runs` en cada cron y Edge Function; he |  | 387 (§4.3) |  | §4.5 · §4.6 ×7 · §10 · §16.4 |  |
| RF-38 | Simulador `scripts/tv-sim.ts`: envía fixtures al webhook (lo |  | 388 (§4.3) |  | §4.5 · §4.6 ×5 · §12.3 · §16.4 |  |
| RF-39 | Supabase por Actions (`supabase-deploy.yml`): `supabase db p |  | 389 (§4.3) |  | §4.5 · §4.6 ×9 · §12.4 · §16.4 | 3 |

### RN

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RN-01 | Capital simulado y real |  | 632 (§5.1) | 1296 | §15 |  |
| RN-02 | Riesgo por operación con escalera por drawdown |  | 633 (§5.1) | 1297 → §5.1 §5.7 | §5.7 |  |
| RN-03 | Tamaño en pasos del broker |  | 634 (§5.1) | 1298 → §5.1 §5.7 | §5.2 · §5.8 |  |
| RN-04 | Posiciones y clústeres |  | 635 (§5.1) | 1299 → §5.1 §5.7 | §15 |  |
| RN-05 | Timeframe |  | 636 (§5.1) | 1300 → §5.1 | §1.2 · §2.3 · §3.6 · §15 ×2 |  |
| RN-06 | Entrada |  | 637 (§5.1) | 1301 → §5.1 | §5.2 |  |
| RN-07 | Stop inicial |  | 638 (§5.1) | 1302 → §5.1 | §5.2 ×4 | 1 |
| RN-08 | Objetivo |  | 639 (§5.1) | 1303 | §5.2 |  |
| RN-09 | Gestión |  | 640 (§5.1) | 1304 → §5.1 | §3.3 · §5.4 · §5.8 |  |
| RN-10 | Salidas por tiempo |  | 641 (§5.1) | 1305 → §5.1 §5.6 | §3.3 · §5.8 |  |
| RN-11 | Salida de tendencia |  | 642 (§5.1) | 1306 → §5.6 | §3.3 · §5.2 | 1 |
| RN-12 | Fin de semana |  | 643 (§5.1) | 1307 → §5.1 §5.7 | §3.3 | 4 |
| RN-13 | Veto macro |  | 644 (§5.1) | 1308 → §5.1 §5.7 | §3.3 · §5.4 · §5.7 · §7.6 | 1 |
| RN-14 | Dirección |  | 645 (§5.1) | 1309 → §5.1 |  |  |
| RN-15 | Costos por operación |  | 646 (§5.1) | 1310 → §5.1 | §5.8 |  |
| RN-16 | Financiación |  | 647 (§5.1) | 1311 → §5.1 | §5.8 · §15 |  |
| RN-17 | Actualización de tasas |  | 648 (§5.1) | 1312 → §5.1 |  | 1 |
| RN-18 | Indicadores con semilla Pine |  | 649 (§5.1) | 1313 → §5.1 | §3.3 |  |
| RN-19 | Alineación de velas |  | 650 (§5.1) | 1314 → §5.1 | §3.3 · §5.8 |  |
| RN-20 | E1 · Pullback en tendencia |  | 656 (§5.2) | 1315 | §3.3 |  |
| RN-21 | E2 · Ruptura con expansión de rango |  | 670 (§5.2) | 1316 → §5.2 | §3.3 | 1 |
| RN-22 | E3 · Reversión en rango |  | 699 (§5.2) | 1317 | §3.3 |  |
| RN-23 | Lo que ninguna estrategia hace: entrar sin el cierre de la v |  | 760 (§5.2) | 1318 | §5.2 |  |
| RN-24 | Períodos. Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2 |  | 767 (§5.3) | 1319 → §5.3 | §15 |  |
| RN-25 | Pre-registro. Antes de la primera corrida: `params.yaml`, `c |  | 768 (§5.3) | 1320 → §5.3 | §3.3 ×3 · §5.8 · §6.2 · §6.4 | 3 |
| RN-26 | Matriz. Todo corre con un comando; cada corrida queda en `ba |  | 772 (§5.4) | 1321 | §3.3 |  |
| RN-27 | Métricas por corrida: operaciones; profit factor neto; retor |  | 786 (§5.4) | 1322 | §3.2 · §3.3 · §8.2 |  |
| RN-28 | In-sample, agrupando los 5 activos con los mismos parámetros |  | 793 (§5.5) | 1323 | §3.3 ×2 · §3.6 · §5.8 ×2 |  |
| RN-29 | Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas  |  | 810 (§5.5) | 1324 | §3.3 · §3.6 ×2 · §5.5 ×3 · §15 | 5 |
| RN-30 | Decisión final. Por estrategia: `activa` (aprobó diseño, rob |  | 817 (§5.5) | 1325 → §5.5 §1.3 | §1.3 · §3.3 ×3 · §3.6 · §5.5 ×2 | 1 |
| RN-31 | Robustez. Si una variante cercana se desploma (PF < 1,0), la |  | 821 (§5.5) | 1326 → §5.5 | §3.6 · §5.2 · §5.8 · §15 ×2 |  |
| RN-32 | Reglas duras (v1, sin score, sin Claude): cierre diario cont |  | 856 (§5.6) | 1327 | §4.3 | 1 |
| RN-33 | Fase 3 (meses 4–6, en backtest, una regla a la vez; se encie |  | 860 (§5.6) | 1328 → §5.6 | §5.4 · §17 |  |
| RN-34 | Veto macro: sin entradas si hay evento de alto impacto en la |  | 869 (§5.7) | 1329 | §4.2 · §4.3 · §4.6 · §7.6 · §13 | 1 |
| RN-35 | Clústeres: máximo 1 por clúster en la misma dirección; riesg |  | 870 (§5.7) | 1330 | §13 |  |
| RN-36 | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posi |  | 871 (§5.7) | 1331 | §13 |  |
| RN-37 | Fin de semana: índices, oro y plata no se llenan el viernes; |  | 872 (§5.7) | 1332 | §3.3 · §5.1 · §13 | 2 |
| RN-38 | Tamaño ejecutable: riesgo real 0,7–1,1 % y margen ≤ 25 % del |  | 873 (§5.7) | 1333 | §13 |  |
| RN-39 | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas |  | 874 (§5.7) | 1334 → §5.7 | §4.2 ×2 · §4.3 · §13 |  |
| RN-40 | Claude nunca decide: recibe solo el JSON numérico de una señ |  | 875 (§5.7) | 1335 | §1.5 |  |
| RN-41 | Protocolo humano: ventana única 21:05–21:40 Chile; checklist |  | 876 (§5.7) | 1336 → §5.7 | §4.3 · §4.6 · §15 |  |
| RN-42 | E4 · Continuación tras pausa de volatilidad (v1.2.3, decisió |  | 712 (§5.2) | 1337 → §5.2 | §4.6 · §5.7 | 2 |
| RN-43 | E5 · Nuevo máximo o mínimo de 52 semanas (v1.2.5, decisión d |  | 732 (§5.2) | 1338 → §5.2 | §3.6 · §4.6 · §5.5 · §5.7 · §16.4 | 4 |
| RN-44 | Puerta abierta pre-registrada (v1.2.6, decisión de Sergio de |  | 825 (§5.5) | 1339 → §5.5 | §3.6 · §5.3 | 3 |
| RN-45 | (antes RN-42, número que ocupa E4; v1.2.10) Sesgo macro como |  | 877 (§5.7) | 1340 → §5.7 §15 | §4.2 · §4.6 | 1 |
| RN-46 | (antes RN-43, número que ocupa E5; v1.2.10) Pausa determinis |  | 878 (§5.7) | 1341 | §4.2 · §4.3 ×2 · §4.6 ×2 · §6.3 | 3 |
| RN-47 | Intentos nuevos después de E5 (v1.2.11, decisión de Sergio d |  | 845 (§5.5) | 1342 → §5.5 §15 | §15 | 1 |

### RNF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RNF-01 | Equivalencia: `detectar` y el Pine dan la misma señal, entra |  | 1169 (§10) |  | §1.5 |  |
| RNF-02 | Determinismo: misma entrada → misma salida; Monte Carlo con  |  | 1170 (§10) |  |  |  |
| RNF-03 | Idempotencia: webhooks duplicados, reintentos de n8n y re-su |  | 1171 (§10) |  |  |  |
| RNF-04 | Seguridad: RLS en todas las tablas; escrituras solo por RPC  |  | 1172 (§10) |  | §6.1 |  |
| RNF-05 | Latencia: `ingest` < 300 ms; señal persistida y notificada < |  | 1173 (§10) |  |  |  |
| RNF-06 | Observabilidad: `jobs_runs` en todo cron, función y workflow |  | 1174 (§10) |  |  |  |
| RNF-07 | Fechas: todo en UTC en la base; la UI muestra hora de Chile  |  | 1175 (§10) |  |  |  |
| RNF-08 | Reproducibilidad del backtest: manifiesto con sha256 por arc |  | 1176 (§10) |  |  |  |
| RNF-09 | Costo: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 2 |  | 1177 (§10) |  |  |  |
| RNF-10 | Accesibilidad básica: semáforo con texto o icono; contraste  |  | 1178 (§10) |  |  |  |
| RNF-11 | Portabilidad: el producto se instala en otra empresa o servi |  | 1179 (§10) |  | §11 · §12.6 |  |
| RNF-12 | Idioma: toda la interfaz, mensajes, informes y documentación |  | 1180 (§10) |  |  |  |

### RT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RT-01 | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; import |  | 1188 (§11) |  |  |  |
| RT-02 | Las Edge Functions importan `radar-core` por ruta relativa e |  | 1189 (§11) |  |  |  |
| RT-03 | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj |  | 1190 (§11) |  |  |  |
| RT-04 | Supabase Free se pausa tras una semana sin actividad: en sem |  | 1191 (§11) |  |  |  |
| RT-05 | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante |  | 1192 (§11) |  |  |  |
| RT-06 | Pine v6: sin `request.security` con lookahead sin `[1]`; `ca |  | 1193 (§11) |  |  |  |
| RT-07 | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude- |  | 1194 (§11) |  |  |  |
| RT-08 | Nunca se escribe a la base de prd desde tests, scripts o ses |  | 1195 (§11) |  |  |  |
| RT-09 | Broker offshore (BVI) sin fondo de compensación: solo el cap |  | 1196 (§11) |  |  |  |
| RT-10 | Tributario (Chile): el journal guarda fecha, resultado USD,  |  | 1197 (§11) |  |  |  |
| RT-11 | Cripto: BTC solo en v2, solo largos, spot, con exchange insc |  | 1198 (§11) |  | §3.6 · §15 |  |
| RT-12 | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Bi |  | 1199 (§11) |  | §16.4 |  |
| RT-13 | Ningún archivo del producto nombra VProperty, Airtable, Make |  | 1200 (§11) |  | §12.6 |  |

### D

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| D-00 | Archivar los documentos de origen. Resuelto el 25-nov-2026 ( | cerrada | 1384 (§15 · cerrada) |  | §2.5 · §16.3 · Cierre y | 2 |
| D-01 | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, ` | cerrada | 1385 (§15 · cerrada) |  | §3.3 · §4.2 · §5.4 · §5.7 · §7.1 · §13 | 2 |
| D-02 | OANDA vinculada a TradingView: ¿dimensiona en unidades o en  |  | 1386 (§15) |  | §3.6 · §5.1 · §7.3 ×2 · §15 · §16.4 · §17 |  |
| D-03 | Desfase entre la vela cash del backtest (16:00 NY) y la vela |  | 1387 (§15) |  | §5.1 · §5.8 · §7.3 · §15 · §17 |  |
| D-04 | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): no se | cerrada | 1388 (§15 · cerrada) |  | §7.2 ×2 · §17 | 1 |
| D-05 | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): Ver | cerrada | 1389 (§15 · cerrada) |  | §2.2 · §2.3 | 1 |
| D-06 | Fuente del dólar observado |  | 1390 (§15) |  | §7.7 |  |
| D-07 | Tasas de financiación reales de OANDA por instrumento, admin |  | 1391 (§15) |  | §15 · §17 |  |
| D-08 | Capital del primer tramo real: 3.000 o 5.000 USD |  | 1392 (§15) |  |  |  |
| D-09 | Nombre público del producto y del dominio de correo (`radar. |  | 1393 (§15) |  |  |  |
| D-10 | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí d | cerrada | 1394 (§15 · cerrada) |  |  | 2 |
| D-11 | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1 | cerrada | 1395 (§15 · cerrada) |  | §7.1 | 2 |
| D-12 | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo | cerrada | 1396 (§15 · cerrada) |  | §2.2 · §2.3 · §8.4 · §12.2 · §16.4 · §17 | 4 |
| D-13 | BTC 4h en el radar. Resuelto el 24-dic-2026 (v1.2.11): la Ta | cerrada | 1397 (§15 · cerrada) |  | §3.6 · §4.3 · §4.6 · §16.4 | 2 |
| D-14 | Costo real del bróker e instrumento sin financiación. Resuel | cerrada | 1398 (§15 · cerrada) |  | §3.6 | 1 |
| D-15 | Universo ampliado de E5: DAX, USD/JPY, Ethereum y plata. Res | cerrada | 1399 (§15 · cerrada) |  | §3.6 | 1 |
| D-16 | E6 · cambio de mes en índices. Resuelto el 24-dic-2026 (v1.2 | cerrada | 1400 (§15 · cerrada) |  | §3.6 · §5.5 · §13 | 2 |

### IF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| IF-01 |  |  | — |  | §1.1 ×2 · §2.2 · §2.3 ×3 · §2.4 · §2.5 ×2 · §3 · §3.1 · §3.2 · §3.3 ×3 · §3.4 · §8.2 · §8.4 · §14 · §15 · +4 | 2 |
| IF-02 |  |  | — |  | §1.1 ×2 · §2.2 · §2.3 ×2 · §2.5 · §4 · §4.3 ×5 · §4.4 · §4.5 · §7.2 · §8.1 · §8.3 · §8.4 · §10 ×2 · §12.2 · +6 | 4 |

### AT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| AT01 |  |  | — |  | §2.1 |  |
| AT08 |  |  | — |  | §2.1 |  |
