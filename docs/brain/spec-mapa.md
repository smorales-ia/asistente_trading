# Mapa de la Spec · generado, no editar a mano

> Generado por `pnpm spec:mapa` (`scripts/brain/spec-mapa.mjs`) desde `docs/_md/Radar_Especificacion_Proyecto_v1_2_10.md`. **No es especificación**: solo
> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.
> Si este mapa no calza con la Spec, el CI falla (`--check`): regenéralo en el mismo commit que cambia la Spec.

- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_10.md` · versión del cuerpo **1.2.10** · 1358 líneas
- **sha256:** `1fa2430ed1d4ff3a`
- **Portada + historial de versiones:** líneas 1–14; nota metodológica y cambios entre versiones: 15–53.
  Es historia (53 líneas): no la leas para construir; usa la tabla de versiones si necesitas una.

## Secciones

| § | Título | IF | Desde | Hasta | Líneas |
|---|---|---|---:|---:|---:|
| — |   Historial de versiones |  | 15 | 33 | 19 |
| — |   Qué cambió frente a los archivos de origen |  | 34 | 53 | 20 |
| §1 | Visión, alcance, puertas y expectativas |  | 54 | 117 | 64 |
| §1.1 |   Qué es el producto |  | 56 | 73 | 18 |
| §1.2 |   Alcance |  | 74 | 84 | 11 |
| §1.3 |   Puertas |  | 85 | 93 | 9 |
| §1.4 |   Expectativa escrita |  | 94 | 99 | 6 |
| §1.5 |   Reglas del proyecto que ninguna tarea cambia |  | 100 | 117 | 18 |
| §2 | Arquitectura y stack |  | 118 | 241 | 124 |
| §2.1 |   Principios heredados de la Software Factory |  | 120 | 135 | 16 |
| §2.2 |   Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba) |  | 136 | 158 | 23 |
| §2.3 |   Decisiones del equipo (DE-xx) |  | 159 | 179 | 21 |
| §2.4 |   Mapa de componentes |  | 180 | 201 | 22 |
| §2.5 |   Estructura del repositorio |  | 202 | 241 | 40 |
| §3 | Tanda 1 · Backtest (IF-01) | IF-01 | 242 | 337 | 96 |
| §3.1 |   Objetivo | IF-01 | 244 | 252 | 9 |
| §3.2 |   Interfaz IF-01 · Consola de Backtest | IF-01 | 253 | 266 | 14 |
| §3.3 |   Requisitos funcionales | IF-01 | 267 | 292 | 26 |
| §3.4 |   Bloques de la tanda (orden de construcción) | IF-01 | 293 | 308 | 16 |
| §3.5 |   Qué entrega la Tanda 1 a la Tanda 2 | IF-01 | 309 | 318 | 10 |
| §3.6 |   Resultado de la Puerta 1 (24-dic-2026) | IF-01 | 319 | 337 | 19 |
| §4 | Tanda 2 · Radar de Oportunidades (IF-02) | IF-02 | 338 | 403 | 66 |
| §4.1 |   Objetivo | IF-02 | 340 | 345 | 6 |
| §4.2 |   Flujos | IF-02 | 346 | 355 | 10 |
| §4.3 |   Requisitos funcionales | IF-02 | 356 | 380 | 25 |
| §4.4 |   Interfaz IF-02 · Dashboard del Radar | IF-02 | 381 | 386 | 6 |
| §4.5 |   Bloques de la tanda | IF-02 | 387 | 403 | 17 |
| §5 | Estrategias y reglas de trading |  | 404 | 671 | 268 |
| §5.1 |   Reglas comunes |  | 410 | 433 | 24 |
| §5.2 |   Las estrategias |  | 434 | 544 | 111 |
| §5.3 |   Períodos y pre-registro |  | 545 | 551 | 7 |
| §5.4 |   Matriz de corridas y métricas |  | 552 | 572 | 21 |
| §5.5 |   Criterios de aprobación |  | 573 | 626 | 54 |
| §5.6 |   Guardián |  | 627 | 637 | 11 |
| §5.7 |   Validaciones del radar (código, antes de emitir) |  | 638 | 652 | 15 |
| §5.8 |   Errores que invalidan un backtest |  | 653 | 671 | 19 |
| §6 | Modelo de datos (Supabase · Postgres) |  | 672 | 732 | 61 |
| §6.1 |   Acceso y seguridad (RNF-04) |  | 678 | 686 | 9 |
| §6.2 |   Tablas del backtest (Tanda 1) |  | 687 | 697 | 11 |
| §6.3 |   Tablas del radar (Tanda 2) |  | 698 | 715 | 18 |
| §6.4 |   RPC y crons |  | 716 | 732 | 17 |
| §7 | Integraciones externas |  | 733 | 809 | 77 |
| §7.1 |   Datos de mercado gratuitos |  | 735 | 750 | 16 |
| §7.2 |   TradingView |  | 751 | 762 | 12 |
| §7.3 |   OANDA Global Markets |  | 763 | 770 | 8 |
| §7.4 |   Resend y Pushover (desde n8n) |  | 771 | 778 | 8 |
| §7.5 |   Fixtures y puente con Pine |  | 779 | 788 | 10 |
| §7.6 |   Calendario macro en vivo (Flujo A) |  | 789 | 794 | 6 |
| §7.7 |   Dólar observado e impuestos (journal) |  | 795 | 800 | 6 |
| §7.8 |   Claude API |  | 801 | 809 | 9 |
| §8 | Interfaz de usuario (v0.dev → Next.js) |  | 810 | 887 | 78 |
| §8.1 |   Reglas de interfaz (heredadas de la fábrica) |  | 812 | 826 | 15 |
| §8.2 |   Pantallas IF-01 (Tanda 1) | IF-01 | 827 | 836 | 10 |
| §8.3 |   Pantallas IF-02 (Tanda 2) | IF-02 | 837 | 864 | 28 |
| §8.4 |   Procedimiento v0.dev → repositorio |  | 865 | 887 | 23 |
| §9 | Automatización (n8n) |  | 888 | 935 | 48 |
| §9.1 |   Rol y límites |  | 890 | 896 | 7 |
| §9.2 |   Workflows |  | 897 | 908 | 12 |
| §9.3 |   Dónde viven y cómo se prueban |  | 909 | 918 | 10 |
| §9.4 |   Despliegue a prd |  | 919 | 925 | 7 |
| §9.5 |   Infraestructura |  | 926 | 935 | 10 |
| §10 | Requisitos no funcionales |  | 936 | 954 | 19 |
| §11 | Restricciones técnicas, de seguridad y regulatorias |  | 955 | 974 | 20 |
| §12 | Instalación, ambientes y portabilidad |  | 975 | 1062 | 88 |
| §12.1 |   Ambientes |  | 977 | 988 | 12 |
| §12.2 |   Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía) |  | 989 | 1007 | 19 |
| §12.3 |   Instalación local (desarrollo) |  | 1008 | 1018 | 11 |
| §12.4 |   Despliegue |  | 1019 | 1027 | 9 |
| §12.5 |   Costos por fase |  | 1028 | 1036 | 9 |
| §12.6 |   Independencia de la fábrica y portabilidad (RNF-11) |  | 1037 | 1062 | 26 |
| §13 | Índice de Reglas de Negocio |  | 1063 | 1115 | 53 |
| §14 | Glosario del dominio |  | 1116 | 1146 | 31 |
| §15 | Puntos pendientes de definición (D-xx) |  | 1147 | 1173 | 27 |
| §16 | Cómo construye la fábrica este proyecto |  | 1174 | 1334 | 161 |
| §16.1 |   `factory.config.json` propuesto |  | 1176 | 1259 | 84 |
| §16.2 |   Las 4 skills de proyecto (nombre fijo; las escribe este repo) |  | 1260 | 1268 | 9 |
| §16.3 |   Orden de puesta en marcha (Fase 0, antes de la Tanda 1) |  | 1269 | 1286 | 18 |
| §16.4 |   Texto de los issues de tanda (listos para pegar) |  | 1287 | 1316 | 30 |
| §16.5 |   Rutinas en la nube |  | 1317 | 1326 | 10 |
| §16.6 |   Lo que la fábrica no decide |  | 1327 | 1334 | 8 |
| §17 | Cronograma con puertas |  | 1335 | 1348 | 14 |
| — | Cierre y trazabilidad documental |  | 1349 | 1358 | 10 |

## Historial de versiones (portada)

| Versión | Fecha | Línea |
|---|---|---:|

## IDs

Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;
**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);
**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–53).
⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes
de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el
repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).


### RF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RF-01 | Indicadores con semilla Pine en `radar-core/src/indicadores/ |  | 274 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-02 | Configuración congelada: `packages/backtest/config/params.ya |  | 275 (§3.3) |  | §1.3 · §3.2 ×2 · §3.3 ×2 · §3.4 · §8.2 · §16.4 | 1 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar <fuente>`):  |  | 276 (§3.3) |  | §3.4 · §10 · §15 ×2 · §16.4 |  |
| RF-04 | Construcción de velas (`pnpm backtest velas`): desde 1h, 4h  |  | 277 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-05 | Motor de simulación en `radar-core/src/motor/`: `fills.ts` ( |  | 278 (§3.3) |  | §3.3 · §3.4 · §5.8 · §16.4 | 1 |
| RF-06 | Gestión de posición como variante declarada: `{sin_be, be_1r |  | 279 (§3.3) |  | §3.4 · §16.4 |  |
| RF-07 | Veto macro y fin de semana: sin entradas 24 h antes de FOMC, |  | 280 (§3.3) |  | §3.4 · §16.4 | 3 |
| RF-08 | Estadística en `radar-core/src/estadistica/`: t-stat de la e |  | 281 (§3.3) |  | §3.4 · §16.4 |  |
| RF-09 | Estrategias E1, E2, E3 en `radar-core/src/estrategias/{e1,e2 |  | 282 (§3.3) |  | §3.4 · §16.4 |  |
| RF-10 | Matriz de corridas (`pnpm backtest correr --bloque <base |  | 283 (§3.3) |  | §3.4 · §10 · §16.4 |  |
| RF-11 | Clasificación: `clasificarBacktest()` en `radar-core` aplica |  | 284 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-12 | Registro en Supabase (`pnpm backtest subir <run_id>`): fila  |  | 285 (§3.3) |  | §3.4 · §16.4 |  |
| RF-13 | Informe por estrategia (`pnpm backtest informe`): Markdown e |  | 286 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`): 20 oper |  | 287 (§3.3) |  | §3.4 · §16.4 ×2 |  |
| RF-15 | IF-01 · Corridas y Detalle de corrida (§3.2) en `apps/dashbo |  | 288 (§3.3) |  | §3.4 · §16.4 |  |
| RF-16 | IF-01 · Estrategias y combinaciones (solo lectura) y la RPC  |  | 289 (§3.3) |  | §3.2 ×2 · §3.3 · §3.4 · §8.2 · §16.4 | 1 |
| RF-17 | IF-01 · Pre-registro y Datos |  | 290 (§3.3) |  | §3.4 · §16.4 |  |
| RF-18 | Corrida en GitHub Actions: `.github/workflows/backtest-corri |  | 291 (§3.3) |  | §2.5 · §3.2 · §3.3 · §3.4 · §16.4 · §17 | 1 |
| RF-20 | Esquema del radar (§6.3): `eventos_webhook`, `senales`, `pos |  | 360 (§4.3) |  | §4.5 · §16.4 |  |
| RF-21 | Edge Function `ingest` (`verify_jwt=false`): valida `k` (sec |  | 361 (§4.3) |  | §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-22 | Trigger `after insert` en `eventos_webhook` que llama a `det |  | 362 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-23 | Edge Function `detectar` con radar-core: señal «ninguna» → l |  | 363 (§4.3) |  | §3.5 · §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-24 | Edge Function `guardian` (pg_cron 17:10 America/New_York, so |  | 364 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-25 | RPC `decidir_senal(senal_id, decision, precio_real, motivo)` |  | 365 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-26 | RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd,  |  | 366 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-27 | Edge Function `redactar` con Claude `claude-haiku-5-5`, `eff |  | 367 (§4.3) |  | §4.2 · §4.5 · §7.8 · §16.4 |  |
| RF-28 | Informe mensual: vista materializada `metricas_mensuales` po |  | 368 (§4.3) |  | §4.2 · §4.5 · §7.8 · §13 · §16.4 |  |
| RF-29 | Cola `notificaciones` (`pendiente` → `enviada` / `fallida`,  |  | 369 (§4.3) |  | §4.5 · §6.3 · §8.3 · §16.4 |  |
| RF-30 | Pine v6 `pine/<estrategia>_radar.pine`: `strategy()` con `ca |  | 370 (§4.3) |  | §3.3 · §3.5 · §4.2 · §4.5 · §16.4 | 1 |
| RF-31 | n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`,  |  | 371 (§4.3) |  | §4.5 ×2 · §16.4 |  |
| RF-32 | IF-02 · Señales (`/radar`): señal activa con entrada, stop,  |  | 372 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-33 | IF-02 · Posiciones (`/radar/posiciones`): abiertas con riesg |  | 373 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-34 | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metric |  | 374 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-35 | IF-02 · Sistema (`/radar/sistema`): semáforo de alertas de T |  | 375 (§4.3) |  | §4.4 · §4.5 · §7.2 · §16.4 |  |
| RF-36 | IF-02 · Parámetros (`/radar/parametros`): fila nueva en `par |  | 376 (§4.3) |  | §4.4 · §4.5 ×2 · §16.4 |  |
| RF-37 | Observabilidad: `jobs_runs` en cada cron y Edge Function; he |  | 377 (§4.3) |  | §4.5 · §10 · §16.4 |  |
| RF-38 | Simulador `scripts/tv-sim.ts`: envía fixtures al webhook (lo |  | 378 (§4.3) |  | §4.5 · §16.4 |  |
| RF-39 | Supabase por Actions (`supabase-deploy.yml`): `supabase db p |  | 379 (§4.3) |  | §4.5 · §12.4 · §16.4 | 2 |

### RN

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RN-01 | Capital simulado y real |  | 414 (§5.1) | 1067 | §15 |  |
| RN-02 | Riesgo por operación con escalera por drawdown |  | 415 (§5.1) | 1068 → §5.1 §5.7 | §5.7 |  |
| RN-03 | Tamaño en pasos del broker |  | 416 (§5.1) | 1069 → §5.1 §5.7 | §5.2 · §5.8 |  |
| RN-04 | Posiciones y clústeres |  | 417 (§5.1) | 1070 → §5.1 §5.7 | §15 |  |
| RN-05 | Timeframe |  | 418 (§5.1) | 1071 → §5.1 | §1.2 · §2.3 · §3.6 · §15 ×4 |  |
| RN-06 | Entrada |  | 419 (§5.1) | 1072 → §5.1 | §5.2 |  |
| RN-07 | Stop inicial |  | 420 (§5.1) | 1073 → §5.1 | §5.2 ×4 | 1 |
| RN-08 | Objetivo |  | 421 (§5.1) | 1074 | §5.2 |  |
| RN-09 | Gestión |  | 422 (§5.1) | 1075 → §5.1 | §3.3 · §5.4 · §5.8 |  |
| RN-10 | Salidas por tiempo |  | 423 (§5.1) | 1076 → §5.1 §5.6 | §3.3 · §5.8 |  |
| RN-11 | Salida de tendencia |  | 424 (§5.1) | 1077 → §5.6 | §3.3 · §5.2 | 1 |
| RN-12 | Fin de semana |  | 425 (§5.1) | 1078 → §5.1 §5.7 | §3.3 | 4 |
| RN-13 | Veto macro |  | 426 (§5.1) | 1079 → §5.1 §5.7 | §3.3 · §5.4 | 1 |
| RN-14 | Dirección |  | 427 (§5.1) | 1080 → §5.1 |  |  |
| RN-15 | Costos por operación |  | 428 (§5.1) | 1081 → §5.1 | §5.8 · §15 ×2 |  |
| RN-16 | Financiación |  | 429 (§5.1) | 1082 → §5.1 | §5.8 · §15 ×3 |  |
| RN-17 | Actualización de tasas |  | 430 (§5.1) | 1083 → §5.1 |  | 1 |
| RN-18 | Indicadores con semilla Pine |  | 431 (§5.1) | 1084 → §5.1 | §3.3 |  |
| RN-19 | Alineación de velas |  | 432 (§5.1) | 1085 → §5.1 | §3.3 · §5.8 |  |
| RN-20 | E1 · Pullback en tendencia |  | 438 (§5.2) | 1086 | §3.3 |  |
| RN-21 | E2 · Ruptura con expansión de rango |  | 452 (§5.2) | 1087 → §5.2 | §3.3 | 1 |
| RN-22 | E3 · Reversión en rango |  | 481 (§5.2) | 1088 | §3.3 |  |
| RN-23 | Lo que ninguna estrategia hace: entrar sin el cierre de la v |  | 542 (§5.2) | 1089 | §5.2 |  |
| RN-24 | Períodos. Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2 |  | 549 (§5.3) | 1090 → §5.3 | §15 |  |
| RN-25 | Pre-registro. Antes de la primera corrida: `params.yaml`, `c |  | 550 (§5.3) | 1091 → §5.3 | §3.3 ×2 · §5.8 · §6.2 · §6.4 | 3 |
| RN-26 | Matriz. Todo corre con un comando; cada corrida queda en `ba |  | 554 (§5.4) | 1092 | §3.3 |  |
| RN-27 | Métricas por corrida: operaciones; profit factor neto; retor |  | 568 (§5.4) | 1093 | §3.2 · §3.3 · §8.2 |  |
| RN-28 | In-sample, agrupando los 5 activos con los mismos parámetros |  | 575 (§5.5) | 1094 | §3.3 ×2 · §5.8 ×2 · §15 |  |
| RN-29 | Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas  |  | 592 (§5.5) | 1095 | §3.3 · §3.6 · §5.5 ×3 | 5 |
| RN-30 | Decisión final. Por estrategia: `activa` (aprobó diseño, rob |  | 599 (§5.5) | 1096 → §5.5 §1.3 | §1.3 · §3.3 ×3 · §5.5 ×2 · §15 | 1 |
| RN-31 | Robustez. Si una variante cercana se desploma (PF < 1,0), la |  | 603 (§5.5) | 1097 → §5.5 | §5.2 · §5.8 · §15 ×2 |  |
| RN-32 | Reglas duras (v1, sin score, sin Claude): cierre diario cont |  | 629 (§5.6) | 1098 | §4.3 | 1 |
| RN-33 | Fase 3 (meses 4–6, en backtest, una regla a la vez; se encie |  | 633 (§5.6) | 1099 → §5.6 | §5.4 · §17 |  |
| RN-34 | Veto macro: sin entradas si hay evento de alto impacto en la |  | 642 (§5.7) | 1100 | §4.2 · §4.3 · §13 |  |
| RN-35 | Clústeres: máximo 1 por clúster en la misma dirección; riesg |  | 643 (§5.7) | 1101 | §13 |  |
| RN-36 | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posi |  | 644 (§5.7) | 1102 | §13 |  |
| RN-37 | Fin de semana: índices, oro y plata no se llenan el viernes; |  | 645 (§5.7) | 1103 | §3.3 · §5.1 · §13 | 2 |
| RN-38 | Tamaño ejecutable: riesgo real 0,7–1,1 % y margen ≤ 25 % del |  | 646 (§5.7) | 1104 | §13 |  |
| RN-39 | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas |  | 647 (§5.7) | 1105 → §5.7 | §4.2 ×2 · §4.3 · §13 |  |
| RN-40 | Claude nunca decide: recibe solo el JSON numérico de una señ |  | 648 (§5.7) | 1106 | §1.5 |  |
| RN-41 | Protocolo humano: ventana única 21:05–21:40 Chile; checklist |  | 649 (§5.7) | 1107 → §5.7 |  |  |
| RN-42 | E4 · Continuación tras pausa de volatilidad (v1.2.3, decisió |  | 494 (§5.2) | 1108 → §5.2 | §5.7 | 2 |
| RN-43 | E5 · Nuevo máximo o mínimo de 52 semanas (v1.2.5, decisión d |  | 514 (§5.2) | 1109 → §5.2 | §3.6 · §5.7 · §6.3 · §16.4 | 3 |
| RN-44 | Puerta abierta pre-registrada (v1.2.6, decisión de Sergio de |  | 607 (§5.5) | 1110 → §5.5 | §3.6 · §5.3 | 3 |
| RN-45 | (antes RN-42, número que ocupa E4; v1.2.10) Sesgo macro como |  | 650 (§5.7) | 1111 → §5.7 §15 | §4.2 | 1 |
| RN-46 | (antes RN-43, número que ocupa E5; v1.2.10) Pausa determinis |  | 651 (§5.7) | 1112 | §4.2 · §4.3 | 1 |

### RNF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RNF-01 | Equivalencia: `detectar` y el Pine dan la misma señal, entra |  | 940 (§10) |  | §1.5 |  |
| RNF-02 | Determinismo: misma entrada → misma salida; Monte Carlo con  |  | 941 (§10) |  |  |  |
| RNF-03 | Idempotencia: webhooks duplicados, reintentos de n8n y re-su |  | 942 (§10) |  |  |  |
| RNF-04 | Seguridad: RLS en todas las tablas; escrituras solo por RPC  |  | 943 (§10) |  | §6.1 |  |
| RNF-05 | Latencia: `ingest` < 300 ms; señal persistida y notificada < |  | 944 (§10) |  |  |  |
| RNF-06 | Observabilidad: `jobs_runs` en todo cron, función y workflow |  | 945 (§10) |  |  |  |
| RNF-07 | Fechas: todo en UTC en la base; la UI muestra hora de Chile  |  | 946 (§10) |  |  |  |
| RNF-08 | Reproducibilidad del backtest: manifiesto con sha256 por arc |  | 947 (§10) |  |  |  |
| RNF-09 | Costo: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 2 |  | 948 (§10) |  |  |  |
| RNF-10 | Accesibilidad básica: semáforo con texto o icono; contraste  |  | 949 (§10) |  |  |  |
| RNF-11 | Portabilidad: el producto se instala en otra empresa o servi |  | 950 (§10) |  | §11 · §12.6 |  |
| RNF-12 | Idioma: toda la interfaz, mensajes, informes y documentación |  | 951 (§10) |  |  |  |

### RT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RT-01 | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; import |  | 959 (§11) |  |  |  |
| RT-02 | Las Edge Functions importan `radar-core` por ruta relativa e |  | 960 (§11) |  |  |  |
| RT-03 | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj |  | 961 (§11) |  |  |  |
| RT-04 | Supabase Free se pausa tras una semana sin actividad: en sem |  | 962 (§11) |  |  |  |
| RT-05 | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante |  | 963 (§11) |  |  |  |
| RT-06 | Pine v6: sin `request.security` con lookahead sin `[1]`; `ca |  | 964 (§11) |  |  |  |
| RT-07 | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude- |  | 965 (§11) |  |  |  |
| RT-08 | Nunca se escribe a la base de prd desde tests, scripts o ses |  | 966 (§11) |  |  |  |
| RT-09 | Broker offshore (BVI) sin fondo de compensación: solo el cap |  | 967 (§11) |  |  |  |
| RT-10 | Tributario (Chile): el journal guarda fecha, resultado USD,  |  | 968 (§11) |  |  |  |
| RT-11 | Cripto: BTC solo en v2, solo largos, spot, con exchange insc |  | 969 (§11) |  | §3.6 · §15 |  |
| RT-12 | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Bi |  | 970 (§11) |  | §16.4 |  |
| RT-13 | Ningún archivo del producto nombra VProperty, Airtable, Make |  | 971 (§11) |  | §12.6 |  |

### D

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| D-00 | Archivar los documentos de origen. Resuelto el 25-nov-2026 ( | cerrada | 1154 (§15 · cerrada) |  | §2.5 · §16.3 · Cierre y | 2 |
| D-01 | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, ` | cerrada | 1155 (§15 · cerrada) |  | §3.3 · §4.2 · §5.4 · §5.7 · §7.1 · §13 | 2 |
| D-02 | OANDA vinculada a TradingView: ¿dimensiona en unidades o en  |  | 1156 (§15) |  | §3.6 · §5.1 · §7.3 ×2 · §15 · §16.4 · §17 |  |
| D-03 | Desfase entre la vela cash del backtest (16:00 NY) y la vela |  | 1157 (§15) |  | §5.1 · §5.8 · §7.3 · §15 · §17 |  |
| D-04 | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): no se | cerrada | 1158 (§15 · cerrada) |  | §7.2 ×2 · §17 | 1 |
| D-05 | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): Ver | cerrada | 1159 (§15 · cerrada) |  | §2.2 · §2.3 | 1 |
| D-06 | Fuente del dólar observado |  | 1160 (§15) |  | §7.7 |  |
| D-07 | Tasas de financiación reales de OANDA por instrumento, admin |  | 1161 (§15) |  | §15 · §17 |  |
| D-08 | Capital del primer tramo real: 3.000 o 5.000 USD |  | 1162 (§15) |  |  |  |
| D-09 | Nombre público del producto y del dominio de correo (`radar. |  | 1163 (§15) |  |  |  |
| D-10 | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí d | cerrada | 1164 (§15 · cerrada) |  |  | 2 |
| D-11 | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1 | cerrada | 1165 (§15 · cerrada) |  | §7.1 | 2 |
| D-12 | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo |  | 1166 (§15) |  | §2.2 · §2.3 · §8.4 · §12.2 · §16.4 · §17 | 3 |
| D-13 | BTC 4h en el radar. E5 · BTC · 4h quedó `activa` (§3.6), per |  | 1167 (§15) |  | §3.6 · §16.4 | 1 |
| D-14 | Costo real del bróker e instrumento sin financiación (decisi |  | 1168 (§15) |  | §3.6 | 1 |
| D-15 | Universo ampliado de E5: DAX, USD/JPY, Ethereum y plata (dec |  | 1169 (§15) |  | §3.6 | 1 |
| D-16 | E6 · cambio de mes en índices (decisión de Sergio del 24-dic |  | 1170 (§15) |  | §3.6 | 1 |

### IF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| IF-01 |  |  | — |  | §1.1 ×2 · §2.2 · §2.3 ×3 · §2.4 · §2.5 ×2 · §3 · §3.1 · §3.2 · §3.3 ×3 · §3.4 · §8.2 · §8.4 · §14 · §15 · +4 | 2 |
| IF-02 |  |  | — |  | §1.1 ×2 · §2.2 · §2.3 ×2 · §2.5 · §4 · §4.3 ×5 · §4.4 · §4.5 · §7.2 · §8.1 · §8.3 · §8.4 · §10 ×2 · §12.2 · +6 | 3 |

### AT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| AT01 |  |  | — |  | §2.1 |  |
| AT08 |  |  | — |  | §2.1 |  |
