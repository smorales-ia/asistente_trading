# Mapa de la Spec · generado, no editar a mano

> Generado por `pnpm spec:mapa` (`scripts/brain/spec-mapa.mjs`) desde `docs/_md/Radar_Especificacion_Proyecto_v1_2_8.md`. **No es especificación**: solo
> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.
> Si este mapa no calza con la Spec, el CI falla (`--check`): regenéralo en el mismo commit que cambia la Spec.

- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_8.md` · versión del cuerpo **1.2.8** · 1333 líneas
- **sha256:** `baad03a3358fd6d9`
- **Portada + historial de versiones:** líneas 1–14; nota metodológica y cambios entre versiones: 15–51.
  Es historia (51 líneas): no la leas para construir; usa la tabla de versiones si necesitas una.

## Secciones

| § | Título | IF | Desde | Hasta | Líneas |
|---|---|---|---:|---:|---:|
| — |   Historial de versiones |  | 15 | 31 | 17 |
| — |   Qué cambió frente a los archivos de origen |  | 32 | 51 | 20 |
| §1 | Visión, alcance, puertas y expectativas |  | 52 | 115 | 64 |
| §1.1 |   Qué es el producto |  | 54 | 71 | 18 |
| §1.2 |   Alcance |  | 72 | 82 | 11 |
| §1.3 |   Puertas |  | 83 | 91 | 9 |
| §1.4 |   Expectativa escrita |  | 92 | 97 | 6 |
| §1.5 |   Reglas del proyecto que ninguna tarea cambia |  | 98 | 115 | 18 |
| §2 | Arquitectura y stack |  | 116 | 239 | 124 |
| §2.1 |   Principios heredados de la Software Factory |  | 118 | 133 | 16 |
| §2.2 |   Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba) |  | 134 | 156 | 23 |
| §2.3 |   Decisiones del equipo (DE-xx) |  | 157 | 177 | 21 |
| §2.4 |   Mapa de componentes |  | 178 | 199 | 22 |
| §2.5 |   Estructura del repositorio |  | 200 | 239 | 40 |
| §3 | Tanda 1 · Backtest (IF-01) | IF-01 | 240 | 318 | 79 |
| §3.1 |   Objetivo | IF-01 | 242 | 250 | 9 |
| §3.2 |   Interfaz IF-01 · Consola de Backtest | IF-01 | 251 | 264 | 14 |
| §3.3 |   Requisitos funcionales | IF-01 | 265 | 290 | 26 |
| §3.4 |   Bloques de la tanda (orden de construcción) | IF-01 | 291 | 306 | 16 |
| §3.5 |   Qué entrega la Tanda 1 a la Tanda 2 | IF-01 | 307 | 318 | 12 |
| §4 | Tanda 2 · Radar de Oportunidades (IF-02) | IF-02 | 319 | 384 | 66 |
| §4.1 |   Objetivo | IF-02 | 321 | 326 | 6 |
| §4.2 |   Flujos | IF-02 | 327 | 336 | 10 |
| §4.3 |   Requisitos funcionales | IF-02 | 337 | 361 | 25 |
| §4.4 |   Interfaz IF-02 · Dashboard del Radar | IF-02 | 362 | 367 | 6 |
| §4.5 |   Bloques de la tanda | IF-02 | 368 | 384 | 17 |
| §5 | Estrategias y reglas de trading |  | 385 | 652 | 268 |
| §5.1 |   Reglas comunes |  | 391 | 414 | 24 |
| §5.2 |   Las estrategias |  | 415 | 525 | 111 |
| §5.3 |   Períodos y pre-registro |  | 526 | 532 | 7 |
| §5.4 |   Matriz de corridas y métricas |  | 533 | 553 | 21 |
| §5.5 |   Criterios de aprobación |  | 554 | 607 | 54 |
| §5.6 |   Guardián |  | 608 | 618 | 11 |
| §5.7 |   Validaciones del radar (código, antes de emitir) |  | 619 | 633 | 15 |
| §5.8 |   Errores que invalidan un backtest |  | 634 | 652 | 19 |
| §6 | Modelo de datos (Supabase · Postgres) |  | 653 | 713 | 61 |
| §6.1 |   Acceso y seguridad (RNF-04) |  | 659 | 667 | 9 |
| §6.2 |   Tablas del backtest (Tanda 1) |  | 668 | 678 | 11 |
| §6.3 |   Tablas del radar (Tanda 2) |  | 679 | 696 | 18 |
| §6.4 |   RPC y crons |  | 697 | 713 | 17 |
| §7 | Integraciones externas |  | 714 | 790 | 77 |
| §7.1 |   Datos de mercado gratuitos |  | 716 | 731 | 16 |
| §7.2 |   TradingView |  | 732 | 743 | 12 |
| §7.3 |   OANDA Global Markets |  | 744 | 751 | 8 |
| §7.4 |   Resend y Pushover (desde n8n) |  | 752 | 759 | 8 |
| §7.5 |   Fixtures y puente con Pine |  | 760 | 769 | 10 |
| §7.6 |   Calendario macro en vivo (Flujo A) |  | 770 | 775 | 6 |
| §7.7 |   Dólar observado e impuestos (journal) |  | 776 | 781 | 6 |
| §7.8 |   Claude API |  | 782 | 790 | 9 |
| §8 | Interfaz de usuario (v0.dev → Next.js) |  | 791 | 868 | 78 |
| §8.1 |   Reglas de interfaz (heredadas de la fábrica) |  | 793 | 807 | 15 |
| §8.2 |   Pantallas IF-01 (Tanda 1) | IF-01 | 808 | 817 | 10 |
| §8.3 |   Pantallas IF-02 (Tanda 2) | IF-02 | 818 | 845 | 28 |
| §8.4 |   Procedimiento v0.dev → repositorio |  | 846 | 868 | 23 |
| §9 | Automatización (n8n) |  | 869 | 916 | 48 |
| §9.1 |   Rol y límites |  | 871 | 877 | 7 |
| §9.2 |   Workflows |  | 878 | 889 | 12 |
| §9.3 |   Dónde viven y cómo se prueban |  | 890 | 899 | 10 |
| §9.4 |   Despliegue a prd |  | 900 | 906 | 7 |
| §9.5 |   Infraestructura |  | 907 | 916 | 10 |
| §10 | Requisitos no funcionales |  | 917 | 935 | 19 |
| §11 | Restricciones técnicas, de seguridad y regulatorias |  | 936 | 955 | 20 |
| §12 | Instalación, ambientes y portabilidad |  | 956 | 1043 | 88 |
| §12.1 |   Ambientes |  | 958 | 969 | 12 |
| §12.2 |   Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía) |  | 970 | 988 | 19 |
| §12.3 |   Instalación local (desarrollo) |  | 989 | 999 | 11 |
| §12.4 |   Despliegue |  | 1000 | 1008 | 9 |
| §12.5 |   Costos por fase |  | 1009 | 1017 | 9 |
| §12.6 |   Independencia de la fábrica y portabilidad (RNF-11) |  | 1018 | 1043 | 26 |
| §13 | Índice de Reglas de Negocio |  | 1044 | 1096 | 53 |
| §14 | Glosario del dominio |  | 1097 | 1127 | 31 |
| §15 | Puntos pendientes de definición (D-xx) |  | 1128 | 1150 | 23 |
| §16 | Cómo construye la fábrica este proyecto |  | 1151 | 1309 | 159 |
| §16.1 |   `factory.config.json` propuesto |  | 1153 | 1236 | 84 |
| §16.2 |   Las 4 skills de proyecto (nombre fijo; las escribe este repo) |  | 1237 | 1245 | 9 |
| §16.3 |   Orden de puesta en marcha (Fase 0, antes de la Tanda 1) |  | 1246 | 1263 | 18 |
| §16.4 |   Texto de los issues de tanda (listos para pegar) |  | 1264 | 1291 | 28 |
| §16.5 |   Rutinas en la nube |  | 1292 | 1301 | 10 |
| §16.6 |   Lo que la fábrica no decide |  | 1302 | 1309 | 8 |
| §17 | Cronograma con puertas |  | 1310 | 1323 | 14 |
| — | Cierre y trazabilidad documental |  | 1324 | 1333 | 10 |

## Historial de versiones (portada)

| Versión | Fecha | Línea |
|---|---|---:|

## IDs

Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;
**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);
**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–51).
⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes
de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el
repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).


### RF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RF-01 | Indicadores con semilla Pine en `radar-core/src/indicadores/ |  | 272 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-02 | Configuración congelada: `packages/backtest/config/params.ya |  | 273 (§3.3) |  | §1.3 · §3.2 ×2 · §3.3 ×2 · §3.4 · §8.2 · §16.4 | 1 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar <fuente>`):  |  | 274 (§3.3) |  | §3.4 · §10 · §15 ×2 · §16.4 |  |
| RF-04 | Construcción de velas (`pnpm backtest velas`): desde 1h, 4h  |  | 275 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-05 | Motor de simulación en `radar-core/src/motor/`: `fills.ts` ( |  | 276 (§3.3) |  | §3.3 · §3.4 · §5.8 · §16.4 | 1 |
| RF-06 | Gestión de posición como variante declarada: `{sin_be, be_1r |  | 277 (§3.3) |  | §3.4 · §16.4 |  |
| RF-07 | Veto macro y fin de semana: sin entradas 24 h antes de FOMC, |  | 278 (§3.3) |  | §3.4 · §16.4 | 3 |
| RF-08 | Estadística en `radar-core/src/estadistica/`: t-stat de la e |  | 279 (§3.3) |  | §3.4 · §16.4 |  |
| RF-09 | Estrategias E1, E2, E3 en `radar-core/src/estrategias/{e1,e2 |  | 280 (§3.3) |  | §3.4 · §16.4 |  |
| RF-10 | Matriz de corridas (`pnpm backtest correr --bloque <base |  | 281 (§3.3) |  | §3.4 · §10 · §16.4 |  |
| RF-11 | Clasificación: `clasificarBacktest()` en `radar-core` aplica |  | 282 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-12 | Registro en Supabase (`pnpm backtest subir <run_id>`): fila  |  | 283 (§3.3) |  | §3.4 · §16.4 |  |
| RF-13 | Informe por estrategia (`pnpm backtest informe`): Markdown e |  | 284 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`): 20 oper |  | 285 (§3.3) |  | §3.4 · §16.4 |  |
| RF-15 | IF-01 · Corridas y Detalle de corrida (§3.2) en `apps/dashbo |  | 286 (§3.3) |  | §3.4 · §16.4 |  |
| RF-16 | IF-01 · Estrategias y combinaciones (solo lectura) y la RPC  |  | 287 (§3.3) |  | §3.2 ×2 · §3.3 · §3.4 · §8.2 · §16.4 | 1 |
| RF-17 | IF-01 · Pre-registro y Datos |  | 288 (§3.3) |  | §3.4 · §16.4 |  |
| RF-18 | Corrida en GitHub Actions: `.github/workflows/backtest-corri |  | 289 (§3.3) |  | §2.5 · §3.2 · §3.3 · §3.4 · §16.4 · §17 | 1 |
| RF-20 | Esquema del radar (§6.3): `eventos_webhook`, `senales`, `pos |  | 341 (§4.3) |  | §4.5 · §16.4 |  |
| RF-21 | Edge Function `ingest` (`verify_jwt=false`): valida `k` (sec |  | 342 (§4.3) |  | §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-22 | Trigger `after insert` en `eventos_webhook` que llama a `det |  | 343 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-23 | Edge Function `detectar` con radar-core: señal «ninguna» → l |  | 344 (§4.3) |  | §3.5 · §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-24 | Edge Function `guardian` (pg_cron 17:10 America/New_York, so |  | 345 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-25 | RPC `decidir_senal(senal_id, decision, precio_real, motivo)` |  | 346 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-26 | RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd,  |  | 347 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-27 | Edge Function `redactar` con Claude `claude-haiku-5-5`, `eff |  | 348 (§4.3) |  | §4.2 · §4.5 · §7.8 · §16.4 |  |
| RF-28 | Informe mensual: vista materializada `metricas_mensuales` po |  | 349 (§4.3) |  | §4.2 · §4.5 · §7.8 · §13 · §16.4 |  |
| RF-29 | Cola `notificaciones` (`pendiente` → `enviada` / `fallida`,  |  | 350 (§4.3) |  | §4.5 · §6.3 · §8.3 · §16.4 |  |
| RF-30 | Pine v6 `pine/<estrategia>_radar.pine`: `strategy()` con `ca |  | 351 (§4.3) |  | §3.3 · §3.5 · §4.2 · §4.5 · §16.4 | 1 |
| RF-31 | n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`,  |  | 352 (§4.3) |  | §4.5 ×2 · §16.4 |  |
| RF-32 | IF-02 · Señales (`/radar`): señal activa con entrada, stop,  |  | 353 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-33 | IF-02 · Posiciones (`/radar/posiciones`): abiertas con riesg |  | 354 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-34 | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metric |  | 355 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-35 | IF-02 · Sistema (`/radar/sistema`): semáforo de alertas de T |  | 356 (§4.3) |  | §4.4 · §4.5 · §7.2 · §16.4 |  |
| RF-36 | IF-02 · Parámetros (`/radar/parametros`): fila nueva en `par |  | 357 (§4.3) |  | §4.4 · §4.5 ×2 · §16.4 |  |
| RF-37 | Observabilidad: `jobs_runs` en cada cron y Edge Function; he |  | 358 (§4.3) |  | §4.5 · §10 · §16.4 |  |
| RF-38 | Simulador `scripts/tv-sim.ts`: envía fixtures al webhook (lo |  | 359 (§4.3) |  | §4.5 · §16.4 |  |
| RF-39 | Supabase por Actions (`supabase-deploy.yml`): `supabase db p |  | 360 (§4.3) |  | §4.5 · §12.4 · §16.4 | 2 |

### RN

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RN-01 | Capital simulado y real |  | 395 (§5.1) | 1048 | §15 |  |
| RN-02 | Riesgo por operación con escalera por drawdown |  | 396 (§5.1) | 1049 → §5.1 §5.7 | §5.7 |  |
| RN-03 | Tamaño en pasos del broker |  | 397 (§5.1) | 1050 → §5.1 §5.7 | §5.2 · §5.8 |  |
| RN-04 | Posiciones y clústeres |  | 398 (§5.1) | 1051 → §5.1 §5.7 |  |  |
| RN-05 | Timeframe |  | 399 (§5.1) | 1052 → §5.1 | §1.2 · §2.3 |  |
| RN-06 | Entrada |  | 400 (§5.1) | 1053 → §5.1 | §5.2 |  |
| RN-07 | Stop inicial |  | 401 (§5.1) | 1054 → §5.1 | §5.2 ×4 | 1 |
| RN-08 | Objetivo |  | 402 (§5.1) | 1055 | §5.2 |  |
| RN-09 | Gestión |  | 403 (§5.1) | 1056 → §5.1 | §3.3 · §5.4 · §5.8 |  |
| RN-10 | Salidas por tiempo |  | 404 (§5.1) | 1057 → §5.1 §5.6 | §3.3 · §5.8 |  |
| RN-11 | Salida de tendencia |  | 405 (§5.1) | 1058 → §5.6 | §3.3 · §5.2 |  |
| RN-12 | Fin de semana |  | 406 (§5.1) | 1059 → §5.1 §5.7 | §3.3 | 4 |
| RN-13 | Veto macro |  | 407 (§5.1) | 1060 → §5.1 §5.7 | §3.3 · §5.4 | 1 |
| RN-14 | Dirección |  | 408 (§5.1) | 1061 → §5.1 |  |  |
| RN-15 | Costos por operación |  | 409 (§5.1) | 1062 → §5.1 | §5.8 |  |
| RN-16 | Financiación |  | 410 (§5.1) | 1063 → §5.1 | §5.8 · §15 |  |
| RN-17 | Actualización de tasas |  | 411 (§5.1) | 1064 → §5.1 |  | 1 |
| RN-18 | Indicadores con semilla Pine |  | 412 (§5.1) | 1065 → §5.1 | §3.3 |  |
| RN-19 | Alineación de velas |  | 413 (§5.1) | 1066 → §5.1 | §3.3 · §5.8 |  |
| RN-20 | E1 · Pullback en tendencia |  | 419 (§5.2) | 1067 | §3.3 |  |
| RN-21 | E2 · Ruptura con expansión de rango |  | 433 (§5.2) | 1068 → §5.2 | §3.3 | 1 |
| RN-22 | E3 · Reversión en rango |  | 462 (§5.2) | 1069 | §3.3 |  |
| RN-23 | Lo que ninguna estrategia hace: entrar sin el cierre de la v |  | 523 (§5.2) | 1070 | §5.2 |  |
| RN-24 | Períodos. Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2 |  | 530 (§5.3) | 1071 → §5.3 |  |  |
| RN-25 | Pre-registro. Antes de la primera corrida: `params.yaml`, `c |  | 531 (§5.3) | 1072 → §5.3 | §3.3 ×2 · §5.8 · §6.2 · §6.4 | 3 |
| RN-26 | Matriz. Todo corre con un comando; cada corrida queda en `ba |  | 535 (§5.4) | 1073 | §3.3 |  |
| RN-27 | Métricas por corrida: operaciones; profit factor neto; retor |  | 549 (§5.4) | 1074 | §3.2 · §3.3 · §8.2 |  |
| RN-28 | In-sample, agrupando los 5 activos con los mismos parámetros |  | 556 (§5.5) | 1075 | §3.3 ×2 · §5.8 ×2 |  |
| RN-29 | Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas  |  | 573 (§5.5) | 1076 | §3.3 · §5.5 ×3 | 5 |
| RN-30 | Decisión final. Por estrategia: `activa` (aprobó diseño, rob |  | 580 (§5.5) | 1077 → §5.5 §1.3 | §1.3 · §3.3 ×3 · §5.5 ×2 | 1 |
| RN-31 | Robustez. Si una variante cercana se desploma (PF < 1,0), la |  | 584 (§5.5) | 1078 → §5.5 | §5.2 · §5.8 |  |
| RN-32 | Reglas duras (v1, sin score, sin Claude): cierre diario cont |  | 610 (§5.6) | 1079 | §4.3 |  |
| RN-33 | Fase 3 (meses 4–6, en backtest, una regla a la vez; se encie |  | 614 (§5.6) | 1080 → §5.6 | §5.4 · §17 |  |
| RN-34 | Veto macro: sin entradas si hay evento de alto impacto en la |  | 623 (§5.7) | 1081 | §4.2 · §4.3 · §13 |  |
| RN-35 | Clústeres: máximo 1 por clúster en la misma dirección; riesg |  | 624 (§5.7) | 1082 | §13 |  |
| RN-36 | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posi |  | 625 (§5.7) | 1083 | §13 |  |
| RN-37 | Fin de semana: índices, oro y plata no se llenan el viernes; |  | 626 (§5.7) | 1084 | §3.3 · §5.1 · §13 | 2 |
| RN-38 | Tamaño ejecutable: riesgo real 0,7–1,1 % y margen ≤ 25 % del |  | 627 (§5.7) | 1085 | §13 |  |
| RN-39 | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas |  | 628 (§5.7) | 1086 → §5.7 | §4.2 ×2 · §4.3 · §13 |  |
| RN-40 | Claude nunca decide: recibe solo el JSON numérico de una señ |  | 629 (§5.7) | 1087 | §1.5 |  |
| RN-41 | Protocolo humano: ventana única 21:05–21:40 Chile; checklist |  | 630 (§5.7) | 1088 → §5.7 |  |  |
| RN-42 ⚠ | E4 · Continuación tras pausa de volatilidad (v1.2.3, decisió |  | 475 (§5.2) · 631 (§5.7) | 1089 1092 → §5.2 §5.7 §15 | §4.2 | 1 |
| RN-43 ⚠ | E5 · Nuevo máximo o mínimo de 52 semanas (v1.2.5, decisión d |  | 495 (§5.2) · 632 (§5.7) | 1090 1093 → §5.2 | §4.2 · §4.3 · §6.3 | 1 |
| RN-44 | Puerta abierta pre-registrada (v1.2.6, decisión de Sergio de |  | 588 (§5.5) | 1091 → §5.5 | §5.3 | 3 |

### RNF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RNF-01 | Equivalencia: `detectar` y el Pine dan la misma señal, entra |  | 921 (§10) |  | §1.5 |  |
| RNF-02 | Determinismo: misma entrada → misma salida; Monte Carlo con  |  | 922 (§10) |  |  |  |
| RNF-03 | Idempotencia: webhooks duplicados, reintentos de n8n y re-su |  | 923 (§10) |  |  |  |
| RNF-04 | Seguridad: RLS en todas las tablas; escrituras solo por RPC  |  | 924 (§10) |  | §6.1 |  |
| RNF-05 | Latencia: `ingest` < 300 ms; señal persistida y notificada < |  | 925 (§10) |  |  |  |
| RNF-06 | Observabilidad: `jobs_runs` en todo cron, función y workflow |  | 926 (§10) |  |  |  |
| RNF-07 | Fechas: todo en UTC en la base; la UI muestra hora de Chile  |  | 927 (§10) |  |  |  |
| RNF-08 | Reproducibilidad del backtest: manifiesto con sha256 por arc |  | 928 (§10) |  |  |  |
| RNF-09 | Costo: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 2 |  | 929 (§10) |  |  |  |
| RNF-10 | Accesibilidad básica: semáforo con texto o icono; contraste  |  | 930 (§10) |  |  |  |
| RNF-11 | Portabilidad: el producto se instala en otra empresa o servi |  | 931 (§10) |  | §11 · §12.6 |  |
| RNF-12 | Idioma: toda la interfaz, mensajes, informes y documentación |  | 932 (§10) |  |  |  |

### RT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RT-01 | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; import |  | 940 (§11) |  |  |  |
| RT-02 | Las Edge Functions importan `radar-core` por ruta relativa e |  | 941 (§11) |  |  |  |
| RT-03 | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj |  | 942 (§11) |  |  |  |
| RT-04 | Supabase Free se pausa tras una semana sin actividad: en sem |  | 943 (§11) |  |  |  |
| RT-05 | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante |  | 944 (§11) |  |  |  |
| RT-06 | Pine v6: sin `request.security` con lookahead sin `[1]`; `ca |  | 945 (§11) |  |  |  |
| RT-07 | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude- |  | 946 (§11) |  |  |  |
| RT-08 | Nunca se escribe a la base de prd desde tests, scripts o ses |  | 947 (§11) |  |  |  |
| RT-09 | Broker offshore (BVI) sin fondo de compensación: solo el cap |  | 948 (§11) |  |  |  |
| RT-10 | Tributario (Chile): el journal guarda fecha, resultado USD,  |  | 949 (§11) |  |  |  |
| RT-11 | Cripto: BTC solo en v2, solo largos, spot, con exchange insc |  | 950 (§11) |  |  |  |
| RT-12 | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Bi |  | 951 (§11) |  |  |  |
| RT-13 | Ningún archivo del producto nombra VProperty, Airtable, Make |  | 952 (§11) |  | §12.6 |  |

### D

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| D-00 | Archivar los documentos de origen. Resuelto el 25-nov-2026 ( | cerrada | 1135 (§15 · cerrada) |  | §2.5 · §16.3 · Cierre y | 2 |
| D-01 | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, ` | cerrada | 1136 (§15 · cerrada) |  | §3.3 · §4.2 · §5.4 · §5.7 · §7.1 · §13 | 2 |
| D-02 | OANDA vinculada a TradingView: ¿dimensiona en unidades o en  |  | 1137 (§15) |  | §5.1 · §7.3 ×2 · §17 |  |
| D-03 | Desfase entre la vela cash del backtest (16:00 NY) y la vela |  | 1138 (§15) |  | §5.1 · §5.8 · §7.3 · §17 |  |
| D-04 | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): no se | cerrada | 1139 (§15 · cerrada) |  | §7.2 ×2 · §17 | 1 |
| D-05 | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): Ver | cerrada | 1140 (§15 · cerrada) |  | §2.2 · §2.3 | 1 |
| D-06 | Fuente del dólar observado |  | 1141 (§15) |  | §7.7 |  |
| D-07 | Tasas de financiación reales de OANDA por instrumento, admin |  | 1142 (§15) |  | §17 |  |
| D-08 | Capital del primer tramo real: 3.000 o 5.000 USD |  | 1143 (§15) |  |  |  |
| D-09 | Nombre público del producto y del dominio de correo (`radar. |  | 1144 (§15) |  |  |  |
| D-10 | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí d | cerrada | 1145 (§15 · cerrada) |  |  | 2 |
| D-11 | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1 | cerrada | 1146 (§15 · cerrada) |  | §7.1 | 2 |
| D-12 | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo |  | 1147 (§15) |  | §2.2 · §2.3 · §8.4 · §12.2 · §16.4 · §17 | 2 |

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
