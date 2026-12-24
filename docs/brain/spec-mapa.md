# Mapa de la Spec · generado, no editar a mano

> Generado por `pnpm spec:mapa` (`scripts/brain/spec-mapa.mjs`) desde `docs/_md/Radar_Especificacion_Proyecto_v1_2_7.md`. **No es especificación**: solo
> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.
> Si este mapa no calza con la Spec, el CI falla (`--check`): regenéralo en el mismo commit que cambia la Spec.

- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_7.md` · versión del cuerpo **1.2.7** · 1326 líneas
- **sha256:** `1ce4e3abff481267`
- **Portada + historial de versiones:** líneas 1–14; nota metodológica y cambios entre versiones: 15–50.
  Es historia (50 líneas): no la leas para construir; usa la tabla de versiones si necesitas una.

## Secciones

| § | Título | IF | Desde | Hasta | Líneas |
|---|---|---|---:|---:|---:|
| — |   Historial de versiones |  | 15 | 30 | 16 |
| — |   Qué cambió frente a los archivos de origen |  | 31 | 50 | 20 |
| §1 | Visión, alcance, puertas y expectativas |  | 51 | 114 | 64 |
| §1.1 |   Qué es el producto |  | 53 | 70 | 18 |
| §1.2 |   Alcance |  | 71 | 81 | 11 |
| §1.3 |   Puertas |  | 82 | 90 | 9 |
| §1.4 |   Expectativa escrita |  | 91 | 96 | 6 |
| §1.5 |   Reglas del proyecto que ninguna tarea cambia |  | 97 | 114 | 18 |
| §2 | Arquitectura y stack |  | 115 | 238 | 124 |
| §2.1 |   Principios heredados de la Software Factory |  | 117 | 132 | 16 |
| §2.2 |   Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba) |  | 133 | 155 | 23 |
| §2.3 |   Decisiones del equipo (DE-xx) |  | 156 | 176 | 21 |
| §2.4 |   Mapa de componentes |  | 177 | 198 | 22 |
| §2.5 |   Estructura del repositorio |  | 199 | 238 | 40 |
| §3 | Tanda 1 · Backtest (IF-01) | IF-01 | 239 | 317 | 79 |
| §3.1 |   Objetivo | IF-01 | 241 | 249 | 9 |
| §3.2 |   Interfaz IF-01 · Consola de Backtest | IF-01 | 250 | 263 | 14 |
| §3.3 |   Requisitos funcionales | IF-01 | 264 | 289 | 26 |
| §3.4 |   Bloques de la tanda (orden de construcción) | IF-01 | 290 | 305 | 16 |
| §3.5 |   Qué entrega la Tanda 1 a la Tanda 2 | IF-01 | 306 | 317 | 12 |
| §4 | Tanda 2 · Radar de Oportunidades (IF-02) | IF-02 | 318 | 383 | 66 |
| §4.1 |   Objetivo | IF-02 | 320 | 325 | 6 |
| §4.2 |   Flujos | IF-02 | 326 | 335 | 10 |
| §4.3 |   Requisitos funcionales | IF-02 | 336 | 360 | 25 |
| §4.4 |   Interfaz IF-02 · Dashboard del Radar | IF-02 | 361 | 366 | 6 |
| §4.5 |   Bloques de la tanda | IF-02 | 367 | 383 | 17 |
| §5 | Estrategias y reglas de trading |  | 384 | 645 | 262 |
| §5.1 |   Reglas comunes |  | 390 | 413 | 24 |
| §5.2 |   Las estrategias |  | 414 | 524 | 111 |
| §5.3 |   Períodos y pre-registro |  | 525 | 531 | 7 |
| §5.4 |   Matriz de corridas y métricas |  | 532 | 552 | 21 |
| §5.5 |   Criterios de aprobación |  | 553 | 600 | 48 |
| §5.6 |   Guardián |  | 601 | 611 | 11 |
| §5.7 |   Validaciones del radar (código, antes de emitir) |  | 612 | 626 | 15 |
| §5.8 |   Errores que invalidan un backtest |  | 627 | 645 | 19 |
| §6 | Modelo de datos (Supabase · Postgres) |  | 646 | 706 | 61 |
| §6.1 |   Acceso y seguridad (RNF-04) |  | 652 | 660 | 9 |
| §6.2 |   Tablas del backtest (Tanda 1) |  | 661 | 671 | 11 |
| §6.3 |   Tablas del radar (Tanda 2) |  | 672 | 689 | 18 |
| §6.4 |   RPC y crons |  | 690 | 706 | 17 |
| §7 | Integraciones externas |  | 707 | 783 | 77 |
| §7.1 |   Datos de mercado gratuitos |  | 709 | 724 | 16 |
| §7.2 |   TradingView |  | 725 | 736 | 12 |
| §7.3 |   OANDA Global Markets |  | 737 | 744 | 8 |
| §7.4 |   Resend y Pushover (desde n8n) |  | 745 | 752 | 8 |
| §7.5 |   Fixtures y puente con Pine |  | 753 | 762 | 10 |
| §7.6 |   Calendario macro en vivo (Flujo A) |  | 763 | 768 | 6 |
| §7.7 |   Dólar observado e impuestos (journal) |  | 769 | 774 | 6 |
| §7.8 |   Claude API |  | 775 | 783 | 9 |
| §8 | Interfaz de usuario (v0.dev → Next.js) |  | 784 | 861 | 78 |
| §8.1 |   Reglas de interfaz (heredadas de la fábrica) |  | 786 | 800 | 15 |
| §8.2 |   Pantallas IF-01 (Tanda 1) | IF-01 | 801 | 810 | 10 |
| §8.3 |   Pantallas IF-02 (Tanda 2) | IF-02 | 811 | 838 | 28 |
| §8.4 |   Procedimiento v0.dev → repositorio |  | 839 | 861 | 23 |
| §9 | Automatización (n8n) |  | 862 | 909 | 48 |
| §9.1 |   Rol y límites |  | 864 | 870 | 7 |
| §9.2 |   Workflows |  | 871 | 882 | 12 |
| §9.3 |   Dónde viven y cómo se prueban |  | 883 | 892 | 10 |
| §9.4 |   Despliegue a prd |  | 893 | 899 | 7 |
| §9.5 |   Infraestructura |  | 900 | 909 | 10 |
| §10 | Requisitos no funcionales |  | 910 | 928 | 19 |
| §11 | Restricciones técnicas, de seguridad y regulatorias |  | 929 | 948 | 20 |
| §12 | Instalación, ambientes y portabilidad |  | 949 | 1036 | 88 |
| §12.1 |   Ambientes |  | 951 | 962 | 12 |
| §12.2 |   Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía) |  | 963 | 981 | 19 |
| §12.3 |   Instalación local (desarrollo) |  | 982 | 992 | 11 |
| §12.4 |   Despliegue |  | 993 | 1001 | 9 |
| §12.5 |   Costos por fase |  | 1002 | 1010 | 9 |
| §12.6 |   Independencia de la fábrica y portabilidad (RNF-11) |  | 1011 | 1036 | 26 |
| §13 | Índice de Reglas de Negocio |  | 1037 | 1089 | 53 |
| §14 | Glosario del dominio |  | 1090 | 1120 | 31 |
| §15 | Puntos pendientes de definición (D-xx) |  | 1121 | 1143 | 23 |
| §16 | Cómo construye la fábrica este proyecto |  | 1144 | 1302 | 159 |
| §16.1 |   `factory.config.json` propuesto |  | 1146 | 1229 | 84 |
| §16.2 |   Las 4 skills de proyecto (nombre fijo; las escribe este repo) |  | 1230 | 1238 | 9 |
| §16.3 |   Orden de puesta en marcha (Fase 0, antes de la Tanda 1) |  | 1239 | 1256 | 18 |
| §16.4 |   Texto de los issues de tanda (listos para pegar) |  | 1257 | 1284 | 28 |
| §16.5 |   Rutinas en la nube |  | 1285 | 1294 | 10 |
| §16.6 |   Lo que la fábrica no decide |  | 1295 | 1302 | 8 |
| §17 | Cronograma con puertas |  | 1303 | 1316 | 14 |
| — | Cierre y trazabilidad documental |  | 1317 | 1326 | 10 |

## Historial de versiones (portada)

| Versión | Fecha | Línea |
|---|---|---:|

## IDs

Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;
**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);
**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–50).
⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes
de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el
repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).


### RF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RF-01 | Indicadores con semilla Pine en `radar-core/src/indicadores/ |  | 271 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-02 | Configuración congelada: `packages/backtest/config/params.ya |  | 272 (§3.3) |  | §1.3 · §3.2 ×2 · §3.3 ×2 · §3.4 · §8.2 · §16.4 | 1 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar <fuente>`):  |  | 273 (§3.3) |  | §3.4 · §10 · §15 ×2 · §16.4 |  |
| RF-04 | Construcción de velas (`pnpm backtest velas`): desde 1h, 4h  |  | 274 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-05 | Motor de simulación en `radar-core/src/motor/`: `fills.ts` ( |  | 275 (§3.3) |  | §3.3 · §3.4 · §5.8 · §16.4 | 1 |
| RF-06 | Gestión de posición como variante declarada: `{sin_be, be_1r |  | 276 (§3.3) |  | §3.4 · §16.4 |  |
| RF-07 | Veto macro y fin de semana: sin entradas 24 h antes de FOMC, |  | 277 (§3.3) |  | §3.4 · §16.4 | 3 |
| RF-08 | Estadística en `radar-core/src/estadistica/`: t-stat de la e |  | 278 (§3.3) |  | §3.4 · §16.4 |  |
| RF-09 | Estrategias E1, E2, E3 en `radar-core/src/estrategias/{e1,e2 |  | 279 (§3.3) |  | §3.4 · §16.4 |  |
| RF-10 | Matriz de corridas (`pnpm backtest correr --bloque <base |  | 280 (§3.3) |  | §3.4 · §10 · §16.4 |  |
| RF-11 | Clasificación: `clasificarBacktest()` en `radar-core` aplica |  | 281 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-12 | Registro en Supabase (`pnpm backtest subir <run_id>`): fila  |  | 282 (§3.3) |  | §3.4 · §16.4 |  |
| RF-13 | Informe por estrategia (`pnpm backtest informe`): Markdown e |  | 283 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`): 20 oper |  | 284 (§3.3) |  | §3.4 · §16.4 |  |
| RF-15 | IF-01 · Corridas y Detalle de corrida (§3.2) en `apps/dashbo |  | 285 (§3.3) |  | §3.4 · §16.4 |  |
| RF-16 | IF-01 · Estrategias y combinaciones (solo lectura) y la RPC  |  | 286 (§3.3) |  | §3.2 ×2 · §3.3 · §3.4 · §8.2 · §16.4 | 1 |
| RF-17 | IF-01 · Pre-registro y Datos |  | 287 (§3.3) |  | §3.4 · §16.4 |  |
| RF-18 | Corrida en GitHub Actions: `.github/workflows/backtest-corri |  | 288 (§3.3) |  | §2.5 · §3.2 · §3.3 · §3.4 · §16.4 · §17 | 1 |
| RF-20 | Esquema del radar (§6.3): `eventos_webhook`, `senales`, `pos |  | 340 (§4.3) |  | §4.5 · §16.4 |  |
| RF-21 | Edge Function `ingest` (`verify_jwt=false`): valida `k` (sec |  | 341 (§4.3) |  | §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-22 | Trigger `after insert` en `eventos_webhook` que llama a `det |  | 342 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-23 | Edge Function `detectar` con radar-core: señal «ninguna» → l |  | 343 (§4.3) |  | §3.5 · §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-24 | Edge Function `guardian` (pg_cron 17:10 America/New_York, so |  | 344 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-25 | RPC `decidir_senal(senal_id, decision, precio_real, motivo)` |  | 345 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-26 | RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd,  |  | 346 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-27 | Edge Function `redactar` con Claude `claude-haiku-5-5`, `eff |  | 347 (§4.3) |  | §4.2 · §4.5 · §7.8 · §16.4 |  |
| RF-28 | Informe mensual: vista materializada `metricas_mensuales` po |  | 348 (§4.3) |  | §4.2 · §4.5 · §7.8 · §13 · §16.4 |  |
| RF-29 | Cola `notificaciones` (`pendiente` → `enviada` / `fallida`,  |  | 349 (§4.3) |  | §4.5 · §6.3 · §8.3 · §16.4 |  |
| RF-30 | Pine v6 `pine/<estrategia>_radar.pine`: `strategy()` con `ca |  | 350 (§4.3) |  | §3.3 · §3.5 · §4.2 · §4.5 · §16.4 | 1 |
| RF-31 | n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`,  |  | 351 (§4.3) |  | §4.5 ×2 · §16.4 |  |
| RF-32 | IF-02 · Señales (`/radar`): señal activa con entrada, stop,  |  | 352 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-33 | IF-02 · Posiciones (`/radar/posiciones`): abiertas con riesg |  | 353 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-34 | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metric |  | 354 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-35 | IF-02 · Sistema (`/radar/sistema`): semáforo de alertas de T |  | 355 (§4.3) |  | §4.4 · §4.5 · §7.2 · §16.4 |  |
| RF-36 | IF-02 · Parámetros (`/radar/parametros`): fila nueva en `par |  | 356 (§4.3) |  | §4.4 · §4.5 ×2 · §16.4 |  |
| RF-37 | Observabilidad: `jobs_runs` en cada cron y Edge Function; he |  | 357 (§4.3) |  | §4.5 · §10 · §16.4 |  |
| RF-38 | Simulador `scripts/tv-sim.ts`: envía fixtures al webhook (lo |  | 358 (§4.3) |  | §4.5 · §16.4 |  |
| RF-39 | Supabase por Actions (`supabase-deploy.yml`): `supabase db p |  | 359 (§4.3) |  | §4.5 · §12.4 · §16.4 | 2 |

### RN

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RN-01 | Capital simulado y real |  | 394 (§5.1) | 1041 | §15 |  |
| RN-02 | Riesgo por operación con escalera por drawdown |  | 395 (§5.1) | 1042 → §5.1 §5.7 | §5.7 |  |
| RN-03 | Tamaño en pasos del broker |  | 396 (§5.1) | 1043 → §5.1 §5.7 | §5.2 · §5.8 |  |
| RN-04 | Posiciones y clústeres |  | 397 (§5.1) | 1044 → §5.1 §5.7 |  |  |
| RN-05 | Timeframe |  | 398 (§5.1) | 1045 → §5.1 | §1.2 · §2.3 |  |
| RN-06 | Entrada |  | 399 (§5.1) | 1046 → §5.1 | §5.2 |  |
| RN-07 | Stop inicial |  | 400 (§5.1) | 1047 → §5.1 | §5.2 ×4 | 1 |
| RN-08 | Objetivo |  | 401 (§5.1) | 1048 | §5.2 |  |
| RN-09 | Gestión |  | 402 (§5.1) | 1049 → §5.1 | §3.3 · §5.4 · §5.8 |  |
| RN-10 | Salidas por tiempo |  | 403 (§5.1) | 1050 → §5.1 §5.6 | §3.3 · §5.8 |  |
| RN-11 | Salida de tendencia |  | 404 (§5.1) | 1051 → §5.6 | §3.3 · §5.2 |  |
| RN-12 | Fin de semana |  | 405 (§5.1) | 1052 → §5.1 §5.7 | §3.3 | 4 |
| RN-13 | Veto macro |  | 406 (§5.1) | 1053 → §5.1 §5.7 | §3.3 · §5.4 | 1 |
| RN-14 | Dirección |  | 407 (§5.1) | 1054 → §5.1 |  |  |
| RN-15 | Costos por operación |  | 408 (§5.1) | 1055 → §5.1 | §5.8 |  |
| RN-16 | Financiación |  | 409 (§5.1) | 1056 → §5.1 | §5.8 · §15 |  |
| RN-17 | Actualización de tasas |  | 410 (§5.1) | 1057 → §5.1 |  | 1 |
| RN-18 | Indicadores con semilla Pine |  | 411 (§5.1) | 1058 → §5.1 | §3.3 |  |
| RN-19 | Alineación de velas |  | 412 (§5.1) | 1059 → §5.1 | §3.3 · §5.8 |  |
| RN-20 | E1 · Pullback en tendencia |  | 418 (§5.2) | 1060 | §3.3 |  |
| RN-21 | E2 · Ruptura con expansión de rango |  | 432 (§5.2) | 1061 → §5.2 | §3.3 | 1 |
| RN-22 | E3 · Reversión en rango |  | 461 (§5.2) | 1062 | §3.3 |  |
| RN-23 | Lo que ninguna estrategia hace: entrar sin el cierre de la v |  | 522 (§5.2) | 1063 | §5.2 |  |
| RN-24 | Períodos. Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2 |  | 529 (§5.3) | 1064 → §5.3 |  |  |
| RN-25 | Pre-registro. Antes de la primera corrida: `params.yaml`, `c |  | 530 (§5.3) | 1065 → §5.3 | §3.3 ×2 · §5.8 · §6.2 · §6.4 | 2 |
| RN-26 | Matriz. Todo corre con un comando; cada corrida queda en `ba |  | 534 (§5.4) | 1066 | §3.3 |  |
| RN-27 | Métricas por corrida: operaciones; profit factor neto; retor |  | 548 (§5.4) | 1067 | §3.2 · §3.3 · §8.2 |  |
| RN-28 | In-sample, agrupando los 5 activos con los mismos parámetros |  | 555 (§5.5) | 1068 | §3.3 ×2 · §5.8 ×2 |  |
| RN-29 | Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas  |  | 572 (§5.5) | 1069 | §3.3 · §5.5 ×2 | 4 |
| RN-30 | Decisión final. Por estrategia: `activa` (aprobó diseño, rob |  | 579 (§5.5) | 1070 → §5.5 §1.3 | §1.3 · §3.3 ×3 · §5.5 ×2 | 1 |
| RN-31 | Robustez. Si una variante cercana se desploma (PF < 1,0), la |  | 583 (§5.5) | 1071 → §5.5 | §5.2 · §5.8 |  |
| RN-32 | Reglas duras (v1, sin score, sin Claude): cierre diario cont |  | 603 (§5.6) | 1072 | §4.3 |  |
| RN-33 | Fase 3 (meses 4–6, en backtest, una regla a la vez; se encie |  | 607 (§5.6) | 1073 → §5.6 | §5.4 · §17 |  |
| RN-34 | Veto macro: sin entradas si hay evento de alto impacto en la |  | 616 (§5.7) | 1074 | §4.2 · §4.3 · §13 |  |
| RN-35 | Clústeres: máximo 1 por clúster en la misma dirección; riesg |  | 617 (§5.7) | 1075 | §13 |  |
| RN-36 | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posi |  | 618 (§5.7) | 1076 | §13 |  |
| RN-37 | Fin de semana: índices, oro y plata no se llenan el viernes; |  | 619 (§5.7) | 1077 | §3.3 · §5.1 · §13 | 2 |
| RN-38 | Tamaño ejecutable: riesgo real 0,7–1,1 % y margen ≤ 25 % del |  | 620 (§5.7) | 1078 | §13 |  |
| RN-39 | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas |  | 621 (§5.7) | 1079 → §5.7 | §4.2 ×2 · §4.3 · §13 |  |
| RN-40 | Claude nunca decide: recibe solo el JSON numérico de una señ |  | 622 (§5.7) | 1080 | §1.5 |  |
| RN-41 | Protocolo humano: ventana única 21:05–21:40 Chile; checklist |  | 623 (§5.7) | 1081 → §5.7 |  |  |
| RN-42 ⚠ | E4 · Continuación tras pausa de volatilidad (v1.2.3, decisió |  | 474 (§5.2) · 624 (§5.7) | 1082 1085 → §5.2 §5.7 §15 | §4.2 | 1 |
| RN-43 ⚠ | E5 · Nuevo máximo o mínimo de 52 semanas (v1.2.5, decisión d |  | 494 (§5.2) · 625 (§5.7) | 1083 1086 → §5.2 | §4.2 · §4.3 · §6.3 | 1 |
| RN-44 | Puerta abierta pre-registrada (v1.2.6, decisión de Sergio de |  | 587 (§5.5) | 1084 → §5.5 |  | 1 |

### RNF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RNF-01 | Equivalencia: `detectar` y el Pine dan la misma señal, entra |  | 914 (§10) |  | §1.5 |  |
| RNF-02 | Determinismo: misma entrada → misma salida; Monte Carlo con  |  | 915 (§10) |  |  |  |
| RNF-03 | Idempotencia: webhooks duplicados, reintentos de n8n y re-su |  | 916 (§10) |  |  |  |
| RNF-04 | Seguridad: RLS en todas las tablas; escrituras solo por RPC  |  | 917 (§10) |  | §6.1 |  |
| RNF-05 | Latencia: `ingest` < 300 ms; señal persistida y notificada < |  | 918 (§10) |  |  |  |
| RNF-06 | Observabilidad: `jobs_runs` en todo cron, función y workflow |  | 919 (§10) |  |  |  |
| RNF-07 | Fechas: todo en UTC en la base; la UI muestra hora de Chile  |  | 920 (§10) |  |  |  |
| RNF-08 | Reproducibilidad del backtest: manifiesto con sha256 por arc |  | 921 (§10) |  |  |  |
| RNF-09 | Costo: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 2 |  | 922 (§10) |  |  |  |
| RNF-10 | Accesibilidad básica: semáforo con texto o icono; contraste  |  | 923 (§10) |  |  |  |
| RNF-11 | Portabilidad: el producto se instala en otra empresa o servi |  | 924 (§10) |  | §11 · §12.6 |  |
| RNF-12 | Idioma: toda la interfaz, mensajes, informes y documentación |  | 925 (§10) |  |  |  |

### RT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RT-01 | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; import |  | 933 (§11) |  |  |  |
| RT-02 | Las Edge Functions importan `radar-core` por ruta relativa e |  | 934 (§11) |  |  |  |
| RT-03 | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj |  | 935 (§11) |  |  |  |
| RT-04 | Supabase Free se pausa tras una semana sin actividad: en sem |  | 936 (§11) |  |  |  |
| RT-05 | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante |  | 937 (§11) |  |  |  |
| RT-06 | Pine v6: sin `request.security` con lookahead sin `[1]`; `ca |  | 938 (§11) |  |  |  |
| RT-07 | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude- |  | 939 (§11) |  |  |  |
| RT-08 | Nunca se escribe a la base de prd desde tests, scripts o ses |  | 940 (§11) |  |  |  |
| RT-09 | Broker offshore (BVI) sin fondo de compensación: solo el cap |  | 941 (§11) |  |  |  |
| RT-10 | Tributario (Chile): el journal guarda fecha, resultado USD,  |  | 942 (§11) |  |  |  |
| RT-11 | Cripto: BTC solo en v2, solo largos, spot, con exchange insc |  | 943 (§11) |  |  |  |
| RT-12 | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Bi |  | 944 (§11) |  |  |  |
| RT-13 | Ningún archivo del producto nombra VProperty, Airtable, Make |  | 945 (§11) |  | §12.6 |  |

### D

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| D-00 | Archivar los documentos de origen. Resuelto el 25-nov-2026 ( | cerrada | 1128 (§15 · cerrada) |  | §2.5 · §16.3 · Cierre y | 2 |
| D-01 | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, ` | cerrada | 1129 (§15 · cerrada) |  | §3.3 · §4.2 · §5.4 · §5.7 · §7.1 · §13 | 2 |
| D-02 | OANDA vinculada a TradingView: ¿dimensiona en unidades o en  |  | 1130 (§15) |  | §5.1 · §7.3 ×2 · §17 |  |
| D-03 | Desfase entre la vela cash del backtest (16:00 NY) y la vela |  | 1131 (§15) |  | §5.1 · §5.8 · §7.3 · §17 |  |
| D-04 | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): no se | cerrada | 1132 (§15 · cerrada) |  | §7.2 ×2 · §17 | 1 |
| D-05 | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): Ver | cerrada | 1133 (§15 · cerrada) |  | §2.2 · §2.3 | 1 |
| D-06 | Fuente del dólar observado |  | 1134 (§15) |  | §7.7 |  |
| D-07 | Tasas de financiación reales de OANDA por instrumento, admin |  | 1135 (§15) |  | §17 |  |
| D-08 | Capital del primer tramo real: 3.000 o 5.000 USD |  | 1136 (§15) |  |  |  |
| D-09 | Nombre público del producto y del dominio de correo (`radar. |  | 1137 (§15) |  |  |  |
| D-10 | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí d | cerrada | 1138 (§15 · cerrada) |  |  | 2 |
| D-11 | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1 | cerrada | 1139 (§15 · cerrada) |  | §7.1 | 2 |
| D-12 | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo |  | 1140 (§15) |  | §2.2 · §2.3 · §8.4 · §12.2 · §16.4 · §17 | 2 |

### IF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| IF-01 |  |  | — |  | §1.1 ×2 · §2.2 · §2.3 ×3 · §2.4 · §2.5 ×2 · §3 · §3.1 · §3.2 · §3.3 ×3 · §3.4 · §8.2 · §8.4 · §14 · §15 · +4 | 2 |
| IF-02 |  |  | — |  | §1.1 ×2 · §2.2 · §2.3 ×2 · §2.5 · §4 · §4.3 ×5 · §4.4 · §4.5 · §7.2 · §8.1 · §8.3 · §8.4 · §10 ×2 · §12.2 · +6 | 2 |

### AT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| AT01 |  |  | — |  | §2.1 |  |
| AT08 |  |  | — |  | §2.1 |  |
