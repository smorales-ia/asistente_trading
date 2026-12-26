# Mapa de la Spec · generado, no editar a mano

> Generado por `pnpm spec:mapa` (`scripts/brain/spec-mapa.mjs`) desde `docs/_md/Radar_Especificacion_Proyecto_v1_2_13.md`. **No es especificación**: solo
> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.
> Si este mapa no calza con la Spec, el CI falla (`--check`): regenéralo en el mismo commit que cambia la Spec.

- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_13.md` · versión del cuerpo **1.2.13** · 1657 líneas
- **sha256:** `e574b937d0ebe0e1`
- **Portada + historial de versiones:** líneas 1–14; nota metodológica y cambios entre versiones: 15–56.
  Es historia (56 líneas): no la leas para construir; usa la tabla de versiones si necesitas una.

## Secciones

| § | Título | IF | Desde | Hasta | Líneas |
|---|---|---|---:|---:|---:|
| — |   Historial de versiones |  | 15 | 36 | 22 |
| — |   Qué cambió frente a los archivos de origen |  | 37 | 56 | 20 |
| §1 | Visión, alcance, puertas y expectativas |  | 57 | 120 | 64 |
| §1.1 |   Qué es el producto |  | 59 | 76 | 18 |
| §1.2 |   Alcance |  | 77 | 87 | 11 |
| §1.3 |   Puertas |  | 88 | 96 | 9 |
| §1.4 |   Expectativa escrita |  | 97 | 102 | 6 |
| §1.5 |   Reglas del proyecto que ninguna tarea cambia |  | 103 | 120 | 18 |
| §2 | Arquitectura y stack |  | 121 | 244 | 124 |
| §2.1 |   Principios heredados de la Software Factory |  | 123 | 138 | 16 |
| §2.2 |   Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba) |  | 139 | 161 | 23 |
| §2.3 |   Decisiones del equipo (DE-xx) |  | 162 | 182 | 21 |
| §2.4 |   Mapa de componentes |  | 183 | 204 | 22 |
| §2.5 |   Estructura del repositorio |  | 205 | 244 | 40 |
| §3 | Tanda 1 · Backtest (IF-01) | IF-01 | 245 | 348 | 104 |
| §3.1 |   Objetivo | IF-01 | 247 | 255 | 9 |
| §3.2 |   Interfaz IF-01 · Consola de Backtest | IF-01 | 256 | 269 | 14 |
| §3.3 |   Requisitos funcionales | IF-01 | 270 | 295 | 26 |
| §3.4 |   Bloques de la tanda (orden de construcción) | IF-01 | 296 | 311 | 16 |
| §3.5 |   Qué entrega la Tanda 1 a la Tanda 2 | IF-01 | 312 | 321 | 10 |
| §3.6 |   Resultado de la Puerta 1 (24-dic-2026) | IF-01 | 322 | 348 | 27 |
| §4 | Tanda 2 · Radar de Oportunidades (IF-02) | IF-02 | 349 | 675 | 327 |
| §4.1 |   Objetivo | IF-02 | 351 | 356 | 6 |
| §4.2 |   Flujos | IF-02 | 357 | 366 | 10 |
| §4.3 |   Requisitos funcionales | IF-02 | 367 | 391 | 25 |
| §4.4 |   Interfaz IF-02 · Dashboard del Radar | IF-02 | 392 | 397 | 6 |
| §4.5 |   Bloques de la tanda | IF-02 | 398 | 412 | 15 |
| §4.6 |   Respuestas a la fase «solo specs» de la Tanda 2 (25-dic-2026) | IF-02 | 413 | 620 | 208 |
| §4.7 |   Tanda 3 · Ajustes del radar | IF-02 | 621 | 675 | 55 |
| §5 | Estrategias y reglas de trading |  | 676 | 952 | 277 |
| §5.1 |   Reglas comunes |  | 682 | 705 | 24 |
| §5.2 |   Las estrategias |  | 706 | 816 | 111 |
| §5.3 |   Períodos y pre-registro |  | 817 | 823 | 7 |
| §5.4 |   Matriz de corridas y métricas |  | 824 | 844 | 21 |
| §5.5 |   Criterios de aprobación |  | 845 | 907 | 63 |
| §5.6 |   Guardián |  | 908 | 918 | 11 |
| §5.7 |   Validaciones del radar (código, antes de emitir) |  | 919 | 933 | 15 |
| §5.8 |   Errores que invalidan un backtest |  | 934 | 952 | 19 |
| §6 | Modelo de datos (Supabase · Postgres) |  | 953 | 1013 | 61 |
| §6.1 |   Acceso y seguridad (RNF-04) |  | 959 | 967 | 9 |
| §6.2 |   Tablas del backtest (Tanda 1) |  | 968 | 978 | 11 |
| §6.3 |   Tablas del radar (Tanda 2) |  | 979 | 996 | 18 |
| §6.4 |   RPC y crons |  | 997 | 1013 | 17 |
| §7 | Integraciones externas |  | 1014 | 1092 | 79 |
| §7.1 |   Datos de mercado gratuitos |  | 1016 | 1031 | 16 |
| §7.2 |   TradingView |  | 1032 | 1043 | 12 |
| §7.3 |   OANDA Global Markets |  | 1044 | 1051 | 8 |
| §7.4 |   Resend y Pushover (desde n8n) |  | 1052 | 1059 | 8 |
| §7.5 |   Fixtures y puente con Pine |  | 1060 | 1069 | 10 |
| §7.6 |   Calendario macro en vivo (Flujo A) |  | 1070 | 1077 | 8 |
| §7.7 |   Dólar observado e impuestos (journal) |  | 1078 | 1083 | 6 |
| §7.8 |   Claude API |  | 1084 | 1092 | 9 |
| §8 | Interfaz de usuario (v0.dev → Next.js) |  | 1093 | 1170 | 78 |
| §8.1 |   Reglas de interfaz (heredadas de la fábrica) |  | 1095 | 1109 | 15 |
| §8.2 |   Pantallas IF-01 (Tanda 1) | IF-01 | 1110 | 1119 | 10 |
| §8.3 |   Pantallas IF-02 (Tanda 2) | IF-02 | 1120 | 1147 | 28 |
| §8.4 |   Procedimiento v0.dev → repositorio |  | 1148 | 1170 | 23 |
| §9 | Automatización (n8n) |  | 1171 | 1218 | 48 |
| §9.1 |   Rol y límites |  | 1173 | 1179 | 7 |
| §9.2 |   Workflows |  | 1180 | 1191 | 12 |
| §9.3 |   Dónde viven y cómo se prueban |  | 1192 | 1201 | 10 |
| §9.4 |   Despliegue a prd |  | 1202 | 1208 | 7 |
| §9.5 |   Infraestructura |  | 1209 | 1218 | 10 |
| §10 | Requisitos no funcionales |  | 1219 | 1237 | 19 |
| §11 | Restricciones técnicas, de seguridad y regulatorias |  | 1238 | 1257 | 20 |
| §12 | Instalación, ambientes y portabilidad |  | 1258 | 1345 | 88 |
| §12.1 |   Ambientes |  | 1260 | 1271 | 12 |
| §12.2 |   Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía) |  | 1272 | 1290 | 19 |
| §12.3 |   Instalación local (desarrollo) |  | 1291 | 1301 | 11 |
| §12.4 |   Despliegue |  | 1302 | 1310 | 9 |
| §12.5 |   Costos por fase |  | 1311 | 1319 | 9 |
| §12.6 |   Independencia de la fábrica y portabilidad (RNF-11) |  | 1320 | 1345 | 26 |
| §13 | Índice de Reglas de Negocio |  | 1346 | 1399 | 54 |
| §14 | Glosario del dominio |  | 1400 | 1430 | 31 |
| §15 | Puntos pendientes de definición (D-xx) |  | 1431 | 1457 | 27 |
| §16 | Cómo construye la fábrica este proyecto |  | 1458 | 1633 | 176 |
| §16.1 |   `factory.config.json` propuesto |  | 1460 | 1543 | 84 |
| §16.2 |   Las 4 skills de proyecto (nombre fijo; las escribe este repo) |  | 1544 | 1552 | 9 |
| §16.3 |   Orden de puesta en marcha (Fase 0, antes de la Tanda 1) |  | 1553 | 1570 | 18 |
| §16.4 |   Texto de los issues de tanda (listos para pegar) |  | 1571 | 1615 | 45 |
| §16.5 |   Rutinas en la nube |  | 1616 | 1625 | 10 |
| §16.6 |   Lo que la fábrica no decide |  | 1626 | 1633 | 8 |
| §17 | Cronograma con puertas |  | 1634 | 1647 | 14 |
| — | Cierre y trazabilidad documental |  | 1648 | 1657 | 10 |

## Historial de versiones (portada)

| Versión | Fecha | Línea |
|---|---|---:|

## IDs

Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;
**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);
**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–56).
⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes
de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el
repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).


### RF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RF-01 | Indicadores con semilla Pine en `radar-core/src/indicadores/ |  | 277 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-02 | Configuración congelada: `packages/backtest/config/params.ya |  | 278 (§3.3) |  | §1.3 · §3.2 ×2 · §3.3 ×2 · §3.4 · §8.2 · §16.4 | 1 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar <fuente>`):  |  | 279 (§3.3) |  | §3.4 · §10 · §15 ×2 · §16.4 | 1 |
| RF-04 | Construcción de velas (`pnpm backtest velas`): desde 1h, 4h  |  | 280 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-05 | Motor de simulación en `radar-core/src/motor/`: `fills.ts` ( |  | 281 (§3.3) |  | §3.3 · §3.4 · §5.8 · §16.4 | 1 |
| RF-06 | Gestión de posición como variante declarada: `{sin_be, be_1r |  | 282 (§3.3) |  | §3.4 · §16.4 |  |
| RF-07 | Veto macro y fin de semana: sin entradas 24 h antes de FOMC, |  | 283 (§3.3) |  | §3.4 · §16.4 | 3 |
| RF-08 | Estadística en `radar-core/src/estadistica/`: t-stat de la e |  | 284 (§3.3) |  | §3.4 · §16.4 |  |
| RF-09 | Estrategias E1, E2, E3 en `radar-core/src/estrategias/{e1,e2 |  | 285 (§3.3) |  | §3.4 · §16.4 |  |
| RF-10 | Matriz de corridas (`pnpm backtest correr --bloque <base |  | 286 (§3.3) |  | §3.4 · §10 · §16.4 |  |
| RF-11 | Clasificación: `clasificarBacktest()` en `radar-core` aplica |  | 287 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-12 | Registro en Supabase (`pnpm backtest subir <run_id>`): fila  |  | 288 (§3.3) |  | §3.4 · §16.4 |  |
| RF-13 | Informe por estrategia (`pnpm backtest informe`): Markdown e |  | 289 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`): 20 oper |  | 290 (§3.3) |  | §3.4 · §16.4 ×2 |  |
| RF-15 | IF-01 · Corridas y Detalle de corrida (§3.2) en `apps/dashbo |  | 291 (§3.3) |  | §3.4 · §16.4 |  |
| RF-16 | IF-01 · Estrategias y combinaciones (solo lectura) y la RPC  |  | 292 (§3.3) |  | §3.2 ×2 · §3.3 · §3.4 · §8.2 · §16.4 | 1 |
| RF-17 | IF-01 · Pre-registro y Datos |  | 293 (§3.3) |  | §3.4 · §16.4 |  |
| RF-18 | Corrida en GitHub Actions: `.github/workflows/backtest-corri |  | 294 (§3.3) |  | §2.5 · §3.2 · §3.3 · §3.4 · §16.4 · §17 | 2 |
| RF-20 ⚠ | Esquema del radar (§6.3): `eventos_webhook`, `senales`, `pos |  | 371 (§4.3) · 646 (§4.7) |  | §4.5 · §4.6 ×6 · §4.7 · §16.4 ×2 |  |
| RF-21 | Edge Function `ingest` (`verify_jwt=false`): valida `k` (sec |  | 372 (§4.3) |  | §4.2 · §4.3 · §4.5 · §4.6 ×6 · §4.7 ×2 · §16.4 ×2 |  |
| RF-22 | Trigger `after insert` en `eventos_webhook` que llama a `det |  | 373 (§4.3) |  | §4.2 · §4.5 · §4.7 · §16.4 |  |
| RF-23 | Edge Function `detectar` con radar-core: todo aviso procesad |  | 374 (§4.3) |  | §3.5 · §4.2 · §4.3 · §4.5 · §4.6 ×14 · §4.7 ×2 · §16.4 ×2 | 1 |
| RF-24 ⚠ | Edge Function `guardian` (pg_cron 17:10 America/New_York, so |  | 375 (§4.3) · 649 (§4.7) |  | §4.2 · §4.5 · §4.6 ×10 · §4.7 · §16.4 ×2 |  |
| RF-25 | RPC `decidir_senal(senal_id, decision, precio_real, motivo)` |  | 376 (§4.3) |  | §4.2 · §4.5 · §4.6 ×7 · §4.7 · §16.4 |  |
| RF-26 ⚠ | RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd,  |  | 377 (§4.3) · 647 (§4.7) |  | §4.2 · §4.5 · §4.6 ×8 · §4.7 · §16.4 ×2 | 1 |
| RF-27 | Edge Function `redactar` con Claude `claude-haiku-5-5`, `eff |  | 378 (§4.3) |  | §4.2 · §4.5 · §4.6 ×9 · §4.7 ×2 · §7.8 · §16.4 ×2 |  |
| RF-28 ⚠ | Informe mensual: vista materializada `metricas_mensuales` po |  | 379 (§4.3) · 652 (§4.7) |  | §4.2 · §4.5 · §4.6 ×11 · §4.7 ×3 · §7.8 · §13 · §16.4 ×3 | 3 |
| RF-29 ⚠ | Cola `notificaciones` (`pendiente` → `enviada` / `fallida`,  |  | 380 (§4.3) · 650 (§4.7) |  | §4.5 · §4.6 ×11 · §4.7 ×2 · §6.3 · §8.3 · §16.4 ×2 |  |
| RF-30 ⚠ | Pine v6 `pine/<estrategia>_radar.pine`: `strategy()` con `ca |  | 381 (§4.3) · 653 (§4.7) |  | §3.3 · §3.5 · §4.2 · §4.5 · §4.6 ×9 · §4.7 · §16.4 ×2 | 2 |
| RF-31 | n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`,  |  | 382 (§4.3) |  | §4.5 ×2 · §4.6 ×19 · §4.7 ×2 · §16.4 ×2 |  |
| RF-32 | IF-02 · Señales (`/radar`): señal activa con entrada, stop,  |  | 383 (§4.3) |  | §4.4 · §4.5 · §4.6 ×10 · §4.7 ×2 · §16.4 ×2 |  |
| RF-33 ⚠ | IF-02 · Posiciones (`/radar/posiciones`): abiertas con riesg |  | 384 (§4.3) · 655 (§4.7) |  | §4.4 · §4.5 · §4.6 ×8 · §4.7 ×2 · §16.4 ×2 | 1 |
| RF-34 ⚠ | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metric |  | 385 (§4.3) · 656 (§4.7) |  | §4.4 · §4.5 · §4.6 ×3 · §4.7 · §16.4 ×2 | 1 |
| RF-35 | IF-02 · Sistema (`/radar/sistema`): semáforo de alertas de T |  | 386 (§4.3) |  | §4.4 · §4.5 · §4.6 ×12 · §4.7 · §7.2 · §16.4 |  |
| RF-36 ⚠ | IF-02 · Parámetros (`/radar/parametros`): fila nueva en `par |  | 387 (§4.3) · 657 (§4.7) |  | §4.4 · §4.5 ×2 · §4.6 ×7 · §4.7 ×2 · §16.4 ×2 | 1 |
| RF-37 | Observabilidad: `jobs_runs` en cada cron y Edge Function; he |  | 388 (§4.3) |  | §4.5 · §4.6 ×7 · §4.7 ×3 · §10 · §16.4 ×2 |  |
| RF-38 | Simulador `scripts/tv-sim.ts`: envía fixtures al webhook (lo |  | 389 (§4.3) |  | §4.5 · §4.6 ×5 · §4.7 · §12.3 · §16.4 |  |
| RF-39 | Supabase por Actions (`supabase-deploy.yml`): `supabase db p |  | 390 (§4.3) |  | §4.5 · §4.6 ×10 · §4.7 · §12.4 · §16.4 | 3 |

### RN

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RN-01 | Capital simulado y real |  | 686 (§5.1) | 1350 | §15 |  |
| RN-02 | Riesgo por operación con escalera por drawdown |  | 687 (§5.1) | 1351 → §5.1 §5.7 | §5.7 |  |
| RN-03 | Tamaño en pasos del broker |  | 688 (§5.1) | 1352 → §5.1 §5.7 | §5.2 · §5.8 |  |
| RN-04 | Posiciones y clústeres |  | 689 (§5.1) | 1353 → §5.1 §5.7 | §15 |  |
| RN-05 | Timeframe |  | 690 (§5.1) | 1354 → §5.1 | §1.2 · §2.3 · §3.6 · §15 ×2 |  |
| RN-06 | Entrada |  | 691 (§5.1) | 1355 → §5.1 | §5.2 |  |
| RN-07 | Stop inicial |  | 692 (§5.1) | 1356 → §5.1 | §5.2 ×4 | 1 |
| RN-08 | Objetivo |  | 693 (§5.1) | 1357 | §5.2 |  |
| RN-09 | Gestión |  | 694 (§5.1) | 1358 → §5.1 | §3.3 · §5.4 · §5.8 |  |
| RN-10 | Salidas por tiempo |  | 695 (§5.1) | 1359 → §5.1 §5.6 | §3.3 · §5.8 |  |
| RN-11 | Salida de tendencia |  | 696 (§5.1) | 1360 → §5.6 | §3.3 · §5.2 | 1 |
| RN-12 | Fin de semana |  | 697 (§5.1) | 1361 → §5.1 §5.7 | §3.3 | 4 |
| RN-13 | Veto macro |  | 698 (§5.1) | 1362 → §5.1 §5.7 | §3.3 · §5.4 · §5.7 · §7.6 | 1 |
| RN-14 | Dirección |  | 699 (§5.1) | 1363 → §5.1 |  |  |
| RN-15 | Costos por operación |  | 700 (§5.1) | 1364 → §5.1 | §5.8 |  |
| RN-16 | Financiación |  | 701 (§5.1) | 1365 → §5.1 | §5.8 · §15 |  |
| RN-17 | Actualización de tasas |  | 702 (§5.1) | 1366 → §5.1 |  | 1 |
| RN-18 | Indicadores con semilla Pine |  | 703 (§5.1) | 1367 → §5.1 | §3.3 |  |
| RN-19 | Alineación de velas |  | 704 (§5.1) | 1368 → §5.1 | §3.3 · §5.8 |  |
| RN-20 | E1 · Pullback en tendencia |  | 710 (§5.2) | 1369 | §3.3 |  |
| RN-21 | E2 · Ruptura con expansión de rango |  | 724 (§5.2) | 1370 → §5.2 | §3.3 | 1 |
| RN-22 | E3 · Reversión en rango |  | 753 (§5.2) | 1371 | §3.3 |  |
| RN-23 | Lo que ninguna estrategia hace: entrar sin el cierre de la v |  | 814 (§5.2) | 1372 | §5.2 |  |
| RN-24 | Períodos. Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2 |  | 821 (§5.3) | 1373 → §5.3 | §15 |  |
| RN-25 | Pre-registro. Antes de la primera corrida: `params.yaml`, `c |  | 822 (§5.3) | 1374 → §5.3 | §3.3 ×3 · §5.8 · §6.2 · §6.4 | 3 |
| RN-26 | Matriz. Todo corre con un comando; cada corrida queda en `ba |  | 826 (§5.4) | 1375 | §3.3 |  |
| RN-27 | Métricas por corrida: operaciones; profit factor neto; retor |  | 840 (§5.4) | 1376 | §3.2 · §3.3 · §8.2 |  |
| RN-28 | In-sample, agrupando los 5 activos con los mismos parámetros |  | 847 (§5.5) | 1377 | §3.3 ×2 · §3.6 · §5.8 ×2 |  |
| RN-29 | Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas  |  | 864 (§5.5) | 1378 | §3.3 · §3.6 ×2 · §5.5 ×3 · §15 | 5 |
| RN-30 | Decisión final. Por estrategia: `activa` (aprobó diseño, rob |  | 871 (§5.5) | 1379 → §5.5 §1.3 | §1.3 · §3.3 ×3 · §3.6 · §5.5 ×2 | 1 |
| RN-31 | Robustez. Si una variante cercana se desploma (PF < 1,0), la |  | 875 (§5.5) | 1380 → §5.5 | §3.6 · §5.2 · §5.8 · §15 ×2 |  |
| RN-32 | Reglas duras (v1, sin score, sin Claude): cierre diario cont |  | 910 (§5.6) | 1381 | §4.3 | 1 |
| RN-33 | Fase 3 (meses 4–6, en backtest, una regla a la vez; se encie |  | 914 (§5.6) | 1382 → §5.6 | §5.4 · §17 |  |
| RN-34 | Veto macro: sin entradas si hay evento de alto impacto en la |  | 923 (§5.7) | 1383 | §4.2 · §4.3 · §4.6 · §4.7 · §7.6 · §13 | 1 |
| RN-35 | Clústeres: máximo 1 por clúster en la misma dirección; riesg |  | 924 (§5.7) | 1384 | §13 |  |
| RN-36 | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posi |  | 925 (§5.7) | 1385 | §13 |  |
| RN-37 | Fin de semana: índices, oro y plata no se llenan el viernes; |  | 926 (§5.7) | 1386 | §3.3 · §5.1 · §13 | 2 |
| RN-38 | Tamaño ejecutable: riesgo real 0,7–1,1 % y margen ≤ 25 % del |  | 927 (§5.7) | 1387 | §13 |  |
| RN-39 | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas |  | 928 (§5.7) | 1388 → §5.7 | §4.2 ×2 · §4.3 · §13 |  |
| RN-40 | Claude nunca decide: recibe solo el JSON numérico de una señ |  | 929 (§5.7) | 1389 | §1.5 |  |
| RN-41 | Protocolo humano: ventana única 21:05–21:40 Chile; checklist |  | 930 (§5.7) | 1390 → §5.7 | §4.3 · §4.6 · §15 |  |
| RN-42 | E4 · Continuación tras pausa de volatilidad (v1.2.3, decisió |  | 766 (§5.2) | 1391 → §5.2 | §4.6 · §5.7 | 2 |
| RN-43 | E5 · Nuevo máximo o mínimo de 52 semanas (v1.2.5, decisión d |  | 786 (§5.2) | 1392 → §5.2 | §3.6 · §4.6 · §5.5 · §5.7 · §16.4 | 4 |
| RN-44 | Puerta abierta pre-registrada (v1.2.6, decisión de Sergio de |  | 879 (§5.5) | 1393 → §5.5 | §3.6 · §5.3 | 3 |
| RN-45 | (antes RN-42, número que ocupa E4; v1.2.10) Sesgo macro como |  | 931 (§5.7) | 1394 → §5.7 §15 | §4.2 · §4.6 | 1 |
| RN-46 | (antes RN-43, número que ocupa E5; v1.2.10) Pausa determinis |  | 932 (§5.7) | 1395 | §4.2 · §4.3 ×2 · §4.6 ×2 · §4.7 ×2 · §6.3 · §16.4 | 3 |
| RN-47 | Intentos nuevos después de E5 (v1.2.11, decisión de Sergio d |  | 899 (§5.5) | 1396 → §5.5 §15 | §15 | 1 |

### RNF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RNF-01 | Equivalencia: `detectar` y el Pine dan la misma señal, entra |  | 1223 (§10) |  | §1.5 |  |
| RNF-02 | Determinismo: misma entrada → misma salida; Monte Carlo con  |  | 1224 (§10) |  |  |  |
| RNF-03 | Idempotencia: webhooks duplicados, reintentos de n8n y re-su |  | 1225 (§10) |  |  |  |
| RNF-04 | Seguridad: RLS en todas las tablas; escrituras solo por RPC  |  | 1226 (§10) |  | §6.1 |  |
| RNF-05 | Latencia: `ingest` < 300 ms; señal persistida y notificada < |  | 1227 (§10) |  |  |  |
| RNF-06 | Observabilidad: `jobs_runs` en todo cron, función y workflow |  | 1228 (§10) |  |  |  |
| RNF-07 | Fechas: todo en UTC en la base; la UI muestra hora de Chile  |  | 1229 (§10) |  |  |  |
| RNF-08 | Reproducibilidad del backtest: manifiesto con sha256 por arc |  | 1230 (§10) |  |  |  |
| RNF-09 | Costo: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 2 |  | 1231 (§10) |  |  |  |
| RNF-10 | Accesibilidad básica: semáforo con texto o icono; contraste  |  | 1232 (§10) |  |  |  |
| RNF-11 | Portabilidad: el producto se instala en otra empresa o servi |  | 1233 (§10) |  | §11 · §12.6 |  |
| RNF-12 | Idioma: toda la interfaz, mensajes, informes y documentación |  | 1234 (§10) |  |  |  |

### RT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RT-01 | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; import |  | 1242 (§11) |  |  |  |
| RT-02 | Las Edge Functions importan `radar-core` por ruta relativa e |  | 1243 (§11) |  |  |  |
| RT-03 | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj |  | 1244 (§11) |  |  |  |
| RT-04 | Supabase Free se pausa tras una semana sin actividad: en sem |  | 1245 (§11) |  |  |  |
| RT-05 | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante |  | 1246 (§11) |  |  |  |
| RT-06 | Pine v6: sin `request.security` con lookahead sin `[1]`; `ca |  | 1247 (§11) |  |  |  |
| RT-07 | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude- |  | 1248 (§11) |  |  |  |
| RT-08 | Nunca se escribe a la base de prd desde tests, scripts o ses |  | 1249 (§11) |  |  |  |
| RT-09 | Broker offshore (BVI) sin fondo de compensación: solo el cap |  | 1250 (§11) |  |  |  |
| RT-10 | Tributario (Chile): el journal guarda fecha, resultado USD,  |  | 1251 (§11) |  |  |  |
| RT-11 | Cripto: BTC solo en v2, solo largos, spot, con exchange insc |  | 1252 (§11) |  | §3.6 · §15 |  |
| RT-12 | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Bi |  | 1253 (§11) |  | §16.4 |  |
| RT-13 | Ningún archivo del producto nombra VProperty, Airtable, Make |  | 1254 (§11) |  | §12.6 |  |

### D

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| D-00 | Archivar los documentos de origen. Resuelto el 25-nov-2026 ( | cerrada | 1438 (§15 · cerrada) |  | §2.5 · §16.3 · Cierre y | 2 |
| D-01 | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, ` | cerrada | 1439 (§15 · cerrada) |  | §3.3 · §4.2 · §5.4 · §5.7 · §7.1 · §13 | 2 |
| D-02 | OANDA vinculada a TradingView: ¿dimensiona en unidades o en  |  | 1440 (§15) |  | §3.6 · §5.1 · §7.3 ×2 · §15 · §16.4 · §17 |  |
| D-03 | Desfase entre la vela cash del backtest (16:00 NY) y la vela |  | 1441 (§15) |  | §5.1 · §5.8 · §7.3 · §15 · §17 |  |
| D-04 | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): no se | cerrada | 1442 (§15 · cerrada) |  | §7.2 ×2 · §17 | 1 |
| D-05 | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): Ver | cerrada | 1443 (§15 · cerrada) |  | §2.2 · §2.3 | 1 |
| D-06 | Fuente del dólar observado |  | 1444 (§15) |  | §7.7 |  |
| D-07 | Tasas de financiación reales de OANDA por instrumento, admin |  | 1445 (§15) |  | §15 · §17 |  |
| D-08 | Capital del primer tramo real: 3.000 o 5.000 USD |  | 1446 (§15) |  |  |  |
| D-09 | Nombre público del producto y del dominio de correo (`radar. |  | 1447 (§15) |  |  |  |
| D-10 | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí d | cerrada | 1448 (§15 · cerrada) |  |  | 2 |
| D-11 | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1 | cerrada | 1449 (§15 · cerrada) |  | §7.1 | 2 |
| D-12 | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo | cerrada | 1450 (§15 · cerrada) |  | §2.2 · §2.3 · §8.4 · §12.2 · §16.4 · §17 | 4 |
| D-13 | BTC 4h en el radar. Resuelto el 24-dic-2026 (v1.2.11): la Ta | cerrada | 1451 (§15 · cerrada) |  | §3.6 · §4.3 · §4.6 · §16.4 | 2 |
| D-14 | Costo real del bróker e instrumento sin financiación. Resuel | cerrada | 1452 (§15 · cerrada) |  | §3.6 | 1 |
| D-15 | Universo ampliado de E5: DAX, USD/JPY, Ethereum y plata. Res | cerrada | 1453 (§15 · cerrada) |  | §3.6 | 1 |
| D-16 | E6 · cambio de mes en índices. Resuelto el 24-dic-2026 (v1.2 | cerrada | 1454 (§15 · cerrada) |  | §3.6 · §5.5 · §13 | 2 |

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
