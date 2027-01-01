# Mapa de la Spec · generado, no editar a mano

> Generado por `pnpm spec:mapa` (`scripts/brain/spec-mapa.mjs`) desde `docs/_md/Radar_Especificacion_Proyecto_v1_2_15.md`. **No es especificación**: solo
> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.
> Si este mapa no calza con la Spec, el CI falla (`--check`): regenéralo en el mismo commit que cambia la Spec.

- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_15.md` · versión del cuerpo **1.2.15** · 1684 líneas
- **sha256:** `b9911cfd894944c2`
- **Portada + historial de versiones:** líneas 1–14; nota metodológica y cambios entre versiones: 15–58.
  Es historia (58 líneas): no la leas para construir; usa la tabla de versiones si necesitas una.

## Secciones

| § | Título | IF | Desde | Hasta | Líneas |
|---|---|---|---:|---:|---:|
| — |   Historial de versiones |  | 15 | 38 | 24 |
| — |   Qué cambió frente a los archivos de origen |  | 39 | 58 | 20 |
| §1 | Visión, alcance, puertas y expectativas |  | 59 | 122 | 64 |
| §1.1 |   Qué es el producto |  | 61 | 78 | 18 |
| §1.2 |   Alcance |  | 79 | 89 | 11 |
| §1.3 |   Puertas |  | 90 | 98 | 9 |
| §1.4 |   Expectativa escrita |  | 99 | 104 | 6 |
| §1.5 |   Reglas del proyecto que ninguna tarea cambia |  | 105 | 122 | 18 |
| §2 | Arquitectura y stack |  | 123 | 246 | 124 |
| §2.1 |   Principios heredados de la Software Factory |  | 125 | 140 | 16 |
| §2.2 |   Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba) |  | 141 | 163 | 23 |
| §2.3 |   Decisiones del equipo (DE-xx) |  | 164 | 184 | 21 |
| §2.4 |   Mapa de componentes |  | 185 | 206 | 22 |
| §2.5 |   Estructura del repositorio |  | 207 | 246 | 40 |
| §3 | Tanda 1 · Backtest (IF-01) | IF-01 | 247 | 350 | 104 |
| §3.1 |   Objetivo | IF-01 | 249 | 257 | 9 |
| §3.2 |   Interfaz IF-01 · Consola de Backtest | IF-01 | 258 | 271 | 14 |
| §3.3 |   Requisitos funcionales | IF-01 | 272 | 297 | 26 |
| §3.4 |   Bloques de la tanda (orden de construcción) | IF-01 | 298 | 313 | 16 |
| §3.5 |   Qué entrega la Tanda 1 a la Tanda 2 | IF-01 | 314 | 323 | 10 |
| §3.6 |   Resultado de la Puerta 1 (24-dic-2026) | IF-01 | 324 | 350 | 27 |
| §4 | Tanda 2 · Radar de Oportunidades (IF-02) | IF-02 | 351 | 702 | 352 |
| §4.1 |   Objetivo | IF-02 | 353 | 358 | 6 |
| §4.2 |   Flujos | IF-02 | 359 | 368 | 10 |
| §4.3 |   Requisitos funcionales | IF-02 | 369 | 393 | 25 |
| §4.4 |   Interfaz IF-02 · Dashboard del Radar | IF-02 | 394 | 399 | 6 |
| §4.5 |   Bloques de la tanda | IF-02 | 400 | 414 | 15 |
| §4.6 |   Respuestas a la fase «solo specs» de la Tanda 2 (25-dic-2026) | IF-02 | 415 | 647 | 233 |
| §4.7 |   Tanda 3 · Ajustes del radar | IF-02 | 648 | 702 | 55 |
| §5 | Estrategias y reglas de trading |  | 703 | 979 | 277 |
| §5.1 |   Reglas comunes |  | 709 | 732 | 24 |
| §5.2 |   Las estrategias |  | 733 | 843 | 111 |
| §5.3 |   Períodos y pre-registro |  | 844 | 850 | 7 |
| §5.4 |   Matriz de corridas y métricas |  | 851 | 871 | 21 |
| §5.5 |   Criterios de aprobación |  | 872 | 934 | 63 |
| §5.6 |   Guardián |  | 935 | 945 | 11 |
| §5.7 |   Validaciones del radar (código, antes de emitir) |  | 946 | 960 | 15 |
| §5.8 |   Errores que invalidan un backtest |  | 961 | 979 | 19 |
| §6 | Modelo de datos (Supabase · Postgres) |  | 980 | 1040 | 61 |
| §6.1 |   Acceso y seguridad (RNF-04) |  | 986 | 994 | 9 |
| §6.2 |   Tablas del backtest (Tanda 1) |  | 995 | 1005 | 11 |
| §6.3 |   Tablas del radar (Tanda 2) |  | 1006 | 1023 | 18 |
| §6.4 |   RPC y crons |  | 1024 | 1040 | 17 |
| §7 | Integraciones externas |  | 1041 | 1119 | 79 |
| §7.1 |   Datos de mercado gratuitos |  | 1043 | 1058 | 16 |
| §7.2 |   TradingView |  | 1059 | 1070 | 12 |
| §7.3 |   OANDA Global Markets |  | 1071 | 1078 | 8 |
| §7.4 |   Resend y Pushover (desde n8n) |  | 1079 | 1086 | 8 |
| §7.5 |   Fixtures y puente con Pine |  | 1087 | 1096 | 10 |
| §7.6 |   Calendario macro en vivo (Flujo A) |  | 1097 | 1104 | 8 |
| §7.7 |   Dólar observado e impuestos (journal) |  | 1105 | 1110 | 6 |
| §7.8 |   Claude API |  | 1111 | 1119 | 9 |
| §8 | Interfaz de usuario (v0.dev → Next.js) |  | 1120 | 1197 | 78 |
| §8.1 |   Reglas de interfaz (heredadas de la fábrica) |  | 1122 | 1136 | 15 |
| §8.2 |   Pantallas IF-01 (Tanda 1) | IF-01 | 1137 | 1146 | 10 |
| §8.3 |   Pantallas IF-02 (Tanda 2) | IF-02 | 1147 | 1174 | 28 |
| §8.4 |   Procedimiento v0.dev → repositorio |  | 1175 | 1197 | 23 |
| §9 | Automatización (n8n) |  | 1198 | 1245 | 48 |
| §9.1 |   Rol y límites |  | 1200 | 1206 | 7 |
| §9.2 |   Workflows |  | 1207 | 1218 | 12 |
| §9.3 |   Dónde viven y cómo se prueban |  | 1219 | 1228 | 10 |
| §9.4 |   Despliegue a prd |  | 1229 | 1235 | 7 |
| §9.5 |   Infraestructura |  | 1236 | 1245 | 10 |
| §10 | Requisitos no funcionales |  | 1246 | 1264 | 19 |
| §11 | Restricciones técnicas, de seguridad y regulatorias |  | 1265 | 1284 | 20 |
| §12 | Instalación, ambientes y portabilidad |  | 1285 | 1372 | 88 |
| §12.1 |   Ambientes |  | 1287 | 1298 | 12 |
| §12.2 |   Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía) |  | 1299 | 1317 | 19 |
| §12.3 |   Instalación local (desarrollo) |  | 1318 | 1328 | 11 |
| §12.4 |   Despliegue |  | 1329 | 1337 | 9 |
| §12.5 |   Costos por fase |  | 1338 | 1346 | 9 |
| §12.6 |   Independencia de la fábrica y portabilidad (RNF-11) |  | 1347 | 1372 | 26 |
| §13 | Índice de Reglas de Negocio |  | 1373 | 1426 | 54 |
| §14 | Glosario del dominio |  | 1427 | 1457 | 31 |
| §15 | Puntos pendientes de definición (D-xx) |  | 1458 | 1484 | 27 |
| §16 | Cómo construye la fábrica este proyecto |  | 1485 | 1660 | 176 |
| §16.1 |   `factory.config.json` propuesto |  | 1487 | 1570 | 84 |
| §16.2 |   Las 4 skills de proyecto (nombre fijo; las escribe este repo) |  | 1571 | 1579 | 9 |
| §16.3 |   Orden de puesta en marcha (Fase 0, antes de la Tanda 1) |  | 1580 | 1597 | 18 |
| §16.4 |   Texto de los issues de tanda (listos para pegar) |  | 1598 | 1642 | 45 |
| §16.5 |   Rutinas en la nube |  | 1643 | 1652 | 10 |
| §16.6 |   Lo que la fábrica no decide |  | 1653 | 1660 | 8 |
| §17 | Cronograma con puertas |  | 1661 | 1674 | 14 |
| — | Cierre y trazabilidad documental |  | 1675 | 1684 | 10 |

## Historial de versiones (portada)

| Versión | Fecha | Línea |
|---|---|---:|

## IDs

Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;
**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);
**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–58).
⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes
de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el
repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).


### RF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RF-01 | Indicadores con semilla Pine en `radar-core/src/indicadores/ |  | 279 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-02 | Configuración congelada: `packages/backtest/config/params.ya |  | 280 (§3.3) |  | §1.3 · §3.2 ×2 · §3.3 ×2 · §3.4 · §8.2 · §16.4 | 1 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar <fuente>`):  |  | 281 (§3.3) |  | §3.4 · §10 · §15 ×2 · §16.4 | 1 |
| RF-04 | Construcción de velas (`pnpm backtest velas`): desde 1h, 4h  |  | 282 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-05 | Motor de simulación en `radar-core/src/motor/`: `fills.ts` ( |  | 283 (§3.3) |  | §3.3 · §3.4 · §5.8 · §16.4 | 1 |
| RF-06 | Gestión de posición como variante declarada: `{sin_be, be_1r |  | 284 (§3.3) |  | §3.4 · §16.4 |  |
| RF-07 | Veto macro y fin de semana: sin entradas 24 h antes de FOMC, |  | 285 (§3.3) |  | §3.4 · §16.4 | 3 |
| RF-08 | Estadística en `radar-core/src/estadistica/`: t-stat de la e |  | 286 (§3.3) |  | §3.4 · §16.4 |  |
| RF-09 | Estrategias E1, E2, E3 en `radar-core/src/estrategias/{e1,e2 |  | 287 (§3.3) |  | §3.4 · §16.4 |  |
| RF-10 | Matriz de corridas (`pnpm backtest correr --bloque <base |  | 288 (§3.3) |  | §3.4 · §10 · §16.4 |  |
| RF-11 | Clasificación: `clasificarBacktest()` en `radar-core` aplica |  | 289 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-12 | Registro en Supabase (`pnpm backtest subir <run_id>`): fila  |  | 290 (§3.3) |  | §3.4 · §16.4 |  |
| RF-13 | Informe por estrategia (`pnpm backtest informe`): Markdown e |  | 291 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`): 20 oper |  | 292 (§3.3) |  | §3.4 · §16.4 ×2 |  |
| RF-15 | IF-01 · Corridas y Detalle de corrida (§3.2) en `apps/dashbo |  | 293 (§3.3) |  | §3.4 · §16.4 |  |
| RF-16 | IF-01 · Estrategias y combinaciones (solo lectura) y la RPC  |  | 294 (§3.3) |  | §3.2 ×2 · §3.3 · §3.4 · §8.2 · §16.4 | 1 |
| RF-17 | IF-01 · Pre-registro y Datos |  | 295 (§3.3) |  | §3.4 · §16.4 |  |
| RF-18 | Corrida en GitHub Actions: `.github/workflows/backtest-corri |  | 296 (§3.3) |  | §2.5 · §3.2 · §3.3 · §3.4 · §16.4 · §17 | 2 |
| RF-20 ⚠ | Esquema del radar (§6.3): `eventos_webhook`, `senales`, `pos |  | 373 (§4.3) · 673 (§4.7) |  | §4.5 · §4.6 ×6 · §4.7 · §16.4 ×2 |  |
| RF-21 | Edge Function `ingest` (`verify_jwt=false`): valida `k` (sec |  | 374 (§4.3) |  | §4.2 · §4.3 · §4.5 · §4.6 ×6 · §4.7 ×2 · §16.4 ×2 |  |
| RF-22 | Trigger `after insert` en `eventos_webhook` que llama a `det |  | 375 (§4.3) |  | §4.2 · §4.5 · §4.7 · §16.4 |  |
| RF-23 | Edge Function `detectar` con radar-core: todo aviso procesad |  | 376 (§4.3) |  | §3.5 · §4.2 · §4.3 · §4.5 · §4.6 ×14 · §4.7 ×2 · §16.4 ×2 | 1 |
| RF-24 ⚠ | Edge Function `guardian` (pg_cron 17:10 America/New_York, so |  | 377 (§4.3) · 676 (§4.7) |  | §4.2 · §4.5 · §4.6 ×10 · §4.7 · §16.4 ×2 |  |
| RF-25 | RPC `decidir_senal(senal_id, decision, precio_real, motivo)` |  | 378 (§4.3) |  | §4.2 · §4.5 · §4.6 ×7 · §4.7 · §16.4 |  |
| RF-26 ⚠ | RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd,  |  | 379 (§4.3) · 674 (§4.7) |  | §4.2 · §4.5 · §4.6 ×8 · §4.7 · §16.4 ×2 | 1 |
| RF-27 | Edge Function `redactar` con Claude `claude-haiku-5-5`, `eff |  | 380 (§4.3) |  | §4.2 · §4.5 · §4.6 ×9 · §4.7 ×2 · §7.8 · §16.4 ×2 |  |
| RF-28 ⚠ | Informe mensual: vista materializada `metricas_mensuales` po |  | 381 (§4.3) · 679 (§4.7) |  | §4.2 · §4.5 · §4.6 ×13 · §4.7 ×3 · §7.8 · §13 · §16.4 ×3 | 4 |
| RF-29 ⚠ | Cola `notificaciones` (`pendiente` → `enviada` / `fallida`,  |  | 382 (§4.3) · 677 (§4.7) |  | §4.5 · §4.6 ×11 · §4.7 ×2 · §6.3 · §8.3 · §16.4 ×2 |  |
| RF-30 ⚠ | Pine v6 `pine/<estrategia>_radar.pine`: `strategy()` con `ca |  | 383 (§4.3) · 680 (§4.7) |  | §3.3 · §3.5 · §4.2 · §4.5 · §4.6 ×9 · §4.7 · §16.4 ×2 | 2 |
| RF-31 | n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`,  |  | 384 (§4.3) |  | §4.5 ×2 · §4.6 ×19 · §4.7 ×2 · §16.4 ×2 |  |
| RF-32 | IF-02 · Señales (`/radar`): señal activa con entrada, stop,  |  | 385 (§4.3) |  | §4.4 · §4.5 · §4.6 ×10 · §4.7 ×2 · §16.4 ×2 |  |
| RF-33 ⚠ | IF-02 · Posiciones (`/radar/posiciones`): abiertas con riesg |  | 386 (§4.3) · 682 (§4.7) |  | §4.4 · §4.5 · §4.6 ×8 · §4.7 ×2 · §16.4 ×2 | 1 |
| RF-34 ⚠ | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metric |  | 387 (§4.3) · 683 (§4.7) |  | §4.4 · §4.5 · §4.6 ×3 · §4.7 · §16.4 ×2 | 1 |
| RF-35 | IF-02 · Sistema (`/radar/sistema`): semáforo de alertas de T |  | 388 (§4.3) |  | §4.4 · §4.5 · §4.6 ×12 · §4.7 · §7.2 · §16.4 |  |
| RF-36 ⚠ | IF-02 · Parámetros (`/radar/parametros`): fila nueva en `par |  | 389 (§4.3) · 684 (§4.7) |  | §4.4 · §4.5 ×2 · §4.6 ×7 · §4.7 ×2 · §16.4 ×2 | 1 |
| RF-37 | Observabilidad: `jobs_runs` en cada cron y Edge Function; he |  | 390 (§4.3) |  | §4.5 · §4.6 ×7 · §4.7 ×3 · §10 · §16.4 ×2 |  |
| RF-38 | Simulador `scripts/tv-sim.ts`: envía fixtures al webhook (lo |  | 391 (§4.3) |  | §4.5 · §4.6 ×5 · §4.7 · §12.3 · §16.4 |  |
| RF-39 | Supabase por Actions (`supabase-deploy.yml`): `supabase db p |  | 392 (§4.3) |  | §4.5 · §4.6 ×10 · §4.7 · §12.4 · §16.4 | 3 |

### RN

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RN-01 | Capital simulado y real |  | 713 (§5.1) | 1377 | §15 |  |
| RN-02 | Riesgo por operación con escalera por drawdown |  | 714 (§5.1) | 1378 → §5.1 §5.7 | §4.6 · §5.1 · §5.7 | 2 |
| RN-03 | Tamaño en pasos del broker |  | 715 (§5.1) | 1379 → §5.1 §5.7 | §5.2 · §5.7 · §5.8 | 1 |
| RN-04 | Posiciones y clústeres |  | 716 (§5.1) | 1380 → §5.1 §5.7 | §15 |  |
| RN-05 | Timeframe |  | 717 (§5.1) | 1381 → §5.1 | §1.2 · §2.3 · §3.6 · §15 ×2 |  |
| RN-06 | Entrada |  | 718 (§5.1) | 1382 → §5.1 | §5.2 |  |
| RN-07 | Stop inicial |  | 719 (§5.1) | 1383 → §5.1 | §5.2 ×4 | 1 |
| RN-08 | Objetivo |  | 720 (§5.1) | 1384 | §5.2 |  |
| RN-09 | Gestión |  | 721 (§5.1) | 1385 → §5.1 | §3.3 · §5.4 · §5.8 |  |
| RN-10 | Salidas por tiempo |  | 722 (§5.1) | 1386 → §5.1 §5.6 | §3.3 · §5.8 |  |
| RN-11 | Salida de tendencia |  | 723 (§5.1) | 1387 → §5.6 | §3.3 · §5.2 | 1 |
| RN-12 | Fin de semana |  | 724 (§5.1) | 1388 → §5.1 §5.7 | §3.3 | 4 |
| RN-13 | Veto macro |  | 725 (§5.1) | 1389 → §5.1 §5.7 | §3.3 · §5.4 · §5.7 · §7.6 | 1 |
| RN-14 | Dirección |  | 726 (§5.1) | 1390 → §5.1 |  |  |
| RN-15 | Costos por operación |  | 727 (§5.1) | 1391 → §5.1 | §5.8 |  |
| RN-16 | Financiación |  | 728 (§5.1) | 1392 → §5.1 | §5.8 · §15 |  |
| RN-17 | Actualización de tasas |  | 729 (§5.1) | 1393 → §5.1 |  | 1 |
| RN-18 | Indicadores con semilla Pine |  | 730 (§5.1) | 1394 → §5.1 | §3.3 |  |
| RN-19 | Alineación de velas |  | 731 (§5.1) | 1395 → §5.1 | §3.3 · §5.8 |  |
| RN-20 | E1 · Pullback en tendencia |  | 737 (§5.2) | 1396 | §3.3 |  |
| RN-21 | E2 · Ruptura con expansión de rango |  | 751 (§5.2) | 1397 → §5.2 | §3.3 | 1 |
| RN-22 | E3 · Reversión en rango |  | 780 (§5.2) | 1398 | §3.3 |  |
| RN-23 | Lo que ninguna estrategia hace: entrar sin el cierre de la v |  | 841 (§5.2) | 1399 | §5.2 |  |
| RN-24 | Períodos. Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2 |  | 848 (§5.3) | 1400 → §5.3 | §3.6 · §5.4 · §15 | 1 |
| RN-25 | Pre-registro. Antes de la primera corrida: `params.yaml`, `c |  | 849 (§5.3) | 1401 → §5.3 | §3.3 ×3 · §5.8 · §6.2 · §6.4 | 3 |
| RN-26 | Matriz. Todo corre con un comando; cada corrida queda en `ba |  | 853 (§5.4) | 1402 | §3.3 | 1 |
| RN-27 | Métricas por corrida: operaciones; profit factor neto; retor |  | 867 (§5.4) | 1403 | §3.2 · §3.3 · §8.2 |  |
| RN-28 | In-sample, agrupando los 5 activos con los mismos parámetros |  | 874 (§5.5) | 1404 | §3.3 ×2 · §3.6 · §5.8 ×2 |  |
| RN-29 | Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas  |  | 891 (§5.5) | 1405 | §3.3 · §3.6 ×2 · §5.5 ×3 · §15 | 5 |
| RN-30 | Decisión final. Por estrategia: `activa` (aprobó diseño, rob |  | 898 (§5.5) | 1406 → §5.5 §1.3 | §1.3 · §3.3 ×3 · §3.6 · §5.5 ×2 | 1 |
| RN-31 | Robustez. Si una variante cercana se desploma (PF < 1,0), la |  | 902 (§5.5) | 1407 → §5.5 | §3.6 · §5.2 · §5.8 · §15 ×2 |  |
| RN-32 | Reglas duras (v1, sin score, sin Claude): cierre diario cont |  | 937 (§5.6) | 1408 | §4.3 | 1 |
| RN-33 | Fase 3 (meses 4–6, en backtest, una regla a la vez; se encie |  | 941 (§5.6) | 1409 → §5.6 | §5.4 · §17 |  |
| RN-34 | Veto macro: sin entradas si hay evento de alto impacto en la |  | 950 (§5.7) | 1410 | §4.2 · §4.3 · §4.6 · §4.7 · §7.6 · §13 | 1 |
| RN-35 | Clústeres: máximo 1 por clúster en la misma dirección; riesg |  | 951 (§5.7) | 1411 | §13 |  |
| RN-36 | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posi |  | 952 (§5.7) | 1412 | §13 |  |
| RN-37 | Fin de semana: índices, oro y plata no se llenan el viernes; |  | 953 (§5.7) | 1413 | §3.3 · §5.1 · §13 | 2 |
| RN-38 | Tamaño ejecutable: riesgo real 0,7–1,1 % (70 %–110 % del rie |  | 954 (§5.7) | 1414 | §13 | 1 |
| RN-39 | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas |  | 955 (§5.7) | 1415 → §5.7 | §4.2 ×2 · §4.3 · §13 |  |
| RN-40 | Claude nunca decide: recibe solo el JSON numérico de una señ |  | 956 (§5.7) | 1416 | §1.5 |  |
| RN-41 | Protocolo humano: ventana única 21:05–21:40 Chile; checklist |  | 957 (§5.7) | 1417 → §5.7 | §4.3 · §4.6 · §15 |  |
| RN-42 | E4 · Continuación tras pausa de volatilidad (v1.2.3, decisió |  | 793 (§5.2) | 1418 → §5.2 | §4.6 · §5.7 | 2 |
| RN-43 | E5 · Nuevo máximo o mínimo de 52 semanas (v1.2.5, decisión d |  | 813 (§5.2) | 1419 → §5.2 | §3.6 · §4.6 · §5.5 · §5.7 · §16.4 | 4 |
| RN-44 | Puerta abierta pre-registrada (v1.2.6, decisión de Sergio de |  | 906 (§5.5) | 1420 → §5.5 | §3.6 · §5.3 | 3 |
| RN-45 | (antes RN-42, número que ocupa E4; v1.2.10) Sesgo macro como |  | 958 (§5.7) | 1421 → §5.7 §15 | §4.2 · §4.6 | 1 |
| RN-46 | (antes RN-43, número que ocupa E5; v1.2.10) Pausa determinis |  | 959 (§5.7) | 1422 | §4.2 · §4.3 ×2 · §4.6 ×4 · §4.7 ×2 · §6.3 · §16.4 | 6 |
| RN-47 | Intentos nuevos después de E5 (v1.2.11, decisión de Sergio d |  | 926 (§5.5) | 1423 → §5.5 §15 | §15 | 1 |

### RNF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RNF-01 | Equivalencia: `detectar` y el Pine dan la misma señal, entra |  | 1250 (§10) |  | §1.5 |  |
| RNF-02 | Determinismo: misma entrada → misma salida; Monte Carlo con  |  | 1251 (§10) |  |  |  |
| RNF-03 | Idempotencia: webhooks duplicados, reintentos de n8n y re-su |  | 1252 (§10) |  |  |  |
| RNF-04 | Seguridad: RLS en todas las tablas; escrituras solo por RPC  |  | 1253 (§10) |  | §6.1 |  |
| RNF-05 | Latencia: `ingest` < 300 ms; señal persistida y notificada < |  | 1254 (§10) |  |  |  |
| RNF-06 | Observabilidad: `jobs_runs` en todo cron, función y workflow |  | 1255 (§10) |  |  |  |
| RNF-07 | Fechas: todo en UTC en la base; la UI muestra hora de Chile  |  | 1256 (§10) |  |  |  |
| RNF-08 | Reproducibilidad del backtest: manifiesto con sha256 por arc |  | 1257 (§10) |  |  |  |
| RNF-09 | Costo: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 2 |  | 1258 (§10) |  |  |  |
| RNF-10 | Accesibilidad básica: semáforo con texto o icono; contraste  |  | 1259 (§10) |  |  |  |
| RNF-11 | Portabilidad: el producto se instala en otra empresa o servi |  | 1260 (§10) |  | §11 · §12.6 |  |
| RNF-12 | Idioma: toda la interfaz, mensajes, informes y documentación |  | 1261 (§10) |  |  |  |

### RT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RT-01 | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; import |  | 1269 (§11) |  |  |  |
| RT-02 | Las Edge Functions importan `radar-core` por ruta relativa e |  | 1270 (§11) |  |  |  |
| RT-03 | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj |  | 1271 (§11) |  |  |  |
| RT-04 | Supabase Free se pausa tras una semana sin actividad: en sem |  | 1272 (§11) |  |  |  |
| RT-05 | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante |  | 1273 (§11) |  |  |  |
| RT-06 | Pine v6: sin `request.security` con lookahead sin `[1]`; `ca |  | 1274 (§11) |  |  |  |
| RT-07 | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude- |  | 1275 (§11) |  |  |  |
| RT-08 | Nunca se escribe a la base de prd desde tests, scripts o ses |  | 1276 (§11) |  |  |  |
| RT-09 | Broker offshore (BVI) sin fondo de compensación: solo el cap |  | 1277 (§11) |  |  |  |
| RT-10 | Tributario (Chile): el journal guarda fecha, resultado USD,  |  | 1278 (§11) |  |  |  |
| RT-11 | Cripto: BTC solo en v2, solo largos, spot, con exchange insc |  | 1279 (§11) |  | §3.6 · §15 |  |
| RT-12 | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Bi |  | 1280 (§11) |  | §16.4 |  |
| RT-13 | Ningún archivo del producto nombra VProperty, Airtable, Make |  | 1281 (§11) |  | §12.6 |  |

### D

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| D-00 | Archivar los documentos de origen. Resuelto el 25-nov-2026 ( | cerrada | 1465 (§15 · cerrada) |  | §2.5 · §16.3 · Cierre y | 2 |
| D-01 | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, ` | cerrada | 1466 (§15 · cerrada) |  | §3.3 · §4.2 · §5.4 · §5.7 · §7.1 · §13 | 2 |
| D-02 | OANDA vinculada a TradingView: ¿dimensiona en unidades o en  |  | 1467 (§15) |  | §3.6 · §5.1 · §7.3 ×2 · §15 · §16.4 · §17 |  |
| D-03 | Desfase entre la vela cash del backtest (16:00 NY) y la vela |  | 1468 (§15) |  | §5.1 · §5.8 · §7.3 · §15 · §17 |  |
| D-04 | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): no se | cerrada | 1469 (§15 · cerrada) |  | §7.2 ×2 · §17 | 1 |
| D-05 | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): Ver | cerrada | 1470 (§15 · cerrada) |  | §2.2 · §2.3 | 1 |
| D-06 | Fuente del dólar observado |  | 1471 (§15) |  | §7.7 |  |
| D-07 | Tasas de financiación reales de OANDA por instrumento, admin |  | 1472 (§15) |  | §15 · §17 |  |
| D-08 | Capital del primer tramo real: 3.000 o 5.000 USD |  | 1473 (§15) |  |  |  |
| D-09 | Nombre público del producto y del dominio de correo (`radar. |  | 1474 (§15) |  |  |  |
| D-10 | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí d | cerrada | 1475 (§15 · cerrada) |  |  | 2 |
| D-11 | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1 | cerrada | 1476 (§15 · cerrada) |  | §7.1 | 2 |
| D-12 | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo | cerrada | 1477 (§15 · cerrada) |  | §2.2 · §2.3 · §8.4 · §12.2 · §16.4 · §17 | 4 |
| D-13 | BTC 4h en el radar. Resuelto el 24-dic-2026 (v1.2.11): la Ta | cerrada | 1478 (§15 · cerrada) |  | §3.6 · §4.3 · §4.6 · §16.4 | 2 |
| D-14 | Costo real del bróker e instrumento sin financiación. Resuel | cerrada | 1479 (§15 · cerrada) |  | §3.6 | 1 |
| D-15 | Universo ampliado de E5: DAX, USD/JPY, Ethereum y plata. Res | cerrada | 1480 (§15 · cerrada) |  | §3.6 | 1 |
| D-16 | E6 · cambio de mes en índices. Resuelto el 24-dic-2026 (v1.2 | cerrada | 1481 (§15 · cerrada) |  | §3.6 · §5.5 · §13 | 2 |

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
