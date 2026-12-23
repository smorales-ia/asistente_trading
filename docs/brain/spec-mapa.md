# Mapa de la Spec · generado, no editar a mano

> Generado por `pnpm spec:mapa` (`scripts/brain/spec-mapa.mjs`) desde `docs/_md/Radar_Especificacion_Proyecto_v1_2_3.md`. **No es especificación**: solo
> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.
> Si este mapa no calza con la Spec, el CI falla (`--check`): regenéralo en el mismo commit que cambia la Spec.

- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_3.md` · versión del cuerpo **1.2.3** · 1256 líneas
- **sha256:** `edd3b643abbb2915`
- **Portada + historial de versiones:** líneas 1–14; nota metodológica y cambios entre versiones: 15–45.
  Es historia (45 líneas): no la leas para construir; usa la tabla de versiones si necesitas una.

## Secciones

| § | Título | IF | Desde | Hasta | Líneas |
|---|---|---|---:|---:|---:|
| — |   Historial de versiones |  | 15 | 25 | 11 |
| — |   Qué cambió frente a los archivos de origen |  | 26 | 45 | 20 |
| §1 | Visión, alcance, puertas y expectativas |  | 46 | 109 | 64 |
| §1.1 |   Qué es el producto |  | 48 | 65 | 18 |
| §1.2 |   Alcance |  | 66 | 76 | 11 |
| §1.3 |   Puertas |  | 77 | 85 | 9 |
| §1.4 |   Expectativa escrita |  | 86 | 91 | 6 |
| §1.5 |   Reglas del proyecto que ninguna tarea cambia |  | 92 | 109 | 18 |
| §2 | Arquitectura y stack |  | 110 | 233 | 124 |
| §2.1 |   Principios heredados de la Software Factory |  | 112 | 127 | 16 |
| §2.2 |   Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba) |  | 128 | 150 | 23 |
| §2.3 |   Decisiones del equipo (DE-xx) |  | 151 | 171 | 21 |
| §2.4 |   Mapa de componentes |  | 172 | 193 | 22 |
| §2.5 |   Estructura del repositorio |  | 194 | 233 | 40 |
| §3 | Tanda 1 · Backtest (IF-01) | IF-01 | 234 | 312 | 79 |
| §3.1 |   Objetivo | IF-01 | 236 | 244 | 9 |
| §3.2 |   Interfaz IF-01 · Consola de Backtest | IF-01 | 245 | 258 | 14 |
| §3.3 |   Requisitos funcionales | IF-01 | 259 | 284 | 26 |
| §3.4 |   Bloques de la tanda (orden de construcción) | IF-01 | 285 | 300 | 16 |
| §3.5 |   Qué entrega la Tanda 1 a la Tanda 2 | IF-01 | 301 | 312 | 12 |
| §4 | Tanda 2 · Radar de Oportunidades (IF-02) | IF-02 | 313 | 378 | 66 |
| §4.1 |   Objetivo | IF-02 | 315 | 320 | 6 |
| §4.2 |   Flujos | IF-02 | 321 | 330 | 10 |
| §4.3 |   Requisitos funcionales | IF-02 | 331 | 355 | 25 |
| §4.4 |   Interfaz IF-02 · Dashboard del Radar | IF-02 | 356 | 361 | 6 |
| §4.5 |   Bloques de la tanda | IF-02 | 362 | 378 | 17 |
| §5 | Estrategias y reglas de trading |  | 379 | 578 | 200 |
| §5.1 |   Reglas comunes |  | 385 | 408 | 24 |
| §5.2 |   Las tres estrategias |  | 409 | 475 | 67 |
| §5.3 |   Períodos y pre-registro |  | 476 | 482 | 7 |
| §5.4 |   Matriz de corridas y métricas |  | 483 | 503 | 21 |
| §5.5 |   Criterios de aprobación |  | 504 | 533 | 30 |
| §5.6 |   Guardián |  | 534 | 544 | 11 |
| §5.7 |   Validaciones del radar (código, antes de emitir) |  | 545 | 559 | 15 |
| §5.8 |   Errores que invalidan un backtest |  | 560 | 578 | 19 |
| §6 | Modelo de datos (Supabase · Postgres) |  | 579 | 638 | 60 |
| §6.1 |   Acceso y seguridad (RNF-04) |  | 585 | 593 | 9 |
| §6.2 |   Tablas del backtest (Tanda 1) |  | 594 | 604 | 11 |
| §6.3 |   Tablas del radar (Tanda 2) |  | 605 | 622 | 18 |
| §6.4 |   RPC y crons |  | 623 | 638 | 16 |
| §7 | Integraciones externas |  | 639 | 715 | 77 |
| §7.1 |   Datos de mercado gratuitos |  | 641 | 656 | 16 |
| §7.2 |   TradingView |  | 657 | 668 | 12 |
| §7.3 |   OANDA Global Markets |  | 669 | 676 | 8 |
| §7.4 |   Resend y Pushover (desde n8n) |  | 677 | 684 | 8 |
| §7.5 |   Fixtures y puente con Pine |  | 685 | 694 | 10 |
| §7.6 |   Calendario macro en vivo (Flujo A) |  | 695 | 700 | 6 |
| §7.7 |   Dólar observado e impuestos (journal) |  | 701 | 706 | 6 |
| §7.8 |   Claude API |  | 707 | 715 | 9 |
| §8 | Interfaz de usuario (v0.dev → Next.js) |  | 716 | 793 | 78 |
| §8.1 |   Reglas de interfaz (heredadas de la fábrica) |  | 718 | 732 | 15 |
| §8.2 |   Pantallas IF-01 (Tanda 1) | IF-01 | 733 | 742 | 10 |
| §8.3 |   Pantallas IF-02 (Tanda 2) | IF-02 | 743 | 770 | 28 |
| §8.4 |   Procedimiento v0.dev → repositorio |  | 771 | 793 | 23 |
| §9 | Automatización (n8n) |  | 794 | 841 | 48 |
| §9.1 |   Rol y límites |  | 796 | 802 | 7 |
| §9.2 |   Workflows |  | 803 | 814 | 12 |
| §9.3 |   Dónde viven y cómo se prueban |  | 815 | 824 | 10 |
| §9.4 |   Despliegue a prd |  | 825 | 831 | 7 |
| §9.5 |   Infraestructura |  | 832 | 841 | 10 |
| §10 | Requisitos no funcionales |  | 842 | 860 | 19 |
| §11 | Restricciones técnicas, de seguridad y regulatorias |  | 861 | 880 | 20 |
| §12 | Instalación, ambientes y portabilidad |  | 881 | 968 | 88 |
| §12.1 |   Ambientes |  | 883 | 894 | 12 |
| §12.2 |   Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía) |  | 895 | 913 | 19 |
| §12.3 |   Instalación local (desarrollo) |  | 914 | 924 | 11 |
| §12.4 |   Despliegue |  | 925 | 933 | 9 |
| §12.5 |   Costos por fase |  | 934 | 942 | 9 |
| §12.6 |   Independencia de la fábrica y portabilidad (RNF-11) |  | 943 | 968 | 26 |
| §13 | Índice de Reglas de Negocio |  | 969 | 1019 | 51 |
| §14 | Glosario del dominio |  | 1020 | 1050 | 31 |
| §15 | Puntos pendientes de definición (D-xx) |  | 1051 | 1073 | 23 |
| §16 | Cómo construye la fábrica este proyecto |  | 1074 | 1232 | 159 |
| §16.1 |   `factory.config.json` propuesto |  | 1076 | 1159 | 84 |
| §16.2 |   Las 4 skills de proyecto (nombre fijo; las escribe este repo) |  | 1160 | 1168 | 9 |
| §16.3 |   Orden de puesta en marcha (Fase 0, antes de la Tanda 1) |  | 1169 | 1186 | 18 |
| §16.4 |   Texto de los issues de tanda (listos para pegar) |  | 1187 | 1214 | 28 |
| §16.5 |   Rutinas en la nube |  | 1215 | 1224 | 10 |
| §16.6 |   Lo que la fábrica no decide |  | 1225 | 1232 | 8 |
| §17 | Cronograma con puertas |  | 1233 | 1246 | 14 |
| — | Cierre y trazabilidad documental |  | 1247 | 1256 | 10 |

## Historial de versiones (portada)

| Versión | Fecha | Línea |
|---|---|---:|

## IDs

Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;
**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);
**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–45).
⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes
de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el
repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).


### RF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RF-01 | Indicadores con semilla Pine en `radar-core/src/indicadores/ |  | 266 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-02 | Configuración congelada: `packages/backtest/config/params.ya |  | 267 (§3.3) |  | §1.3 · §3.2 ×2 · §3.3 ×2 · §3.4 · §8.2 · §16.4 | 1 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar <fuente>`):  |  | 268 (§3.3) |  | §3.4 · §10 · §15 ×2 · §16.4 |  |
| RF-04 | Construcción de velas (`pnpm backtest velas`): desde 1h, 4h  |  | 269 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-05 | Motor de simulación en `radar-core/src/motor/`: `fills.ts` ( |  | 270 (§3.3) |  | §3.3 · §3.4 · §5.8 · §16.4 | 1 |
| RF-06 | Gestión de posición como variante declarada: `{sin_be, be_1r |  | 271 (§3.3) |  | §3.4 · §16.4 |  |
| RF-07 | Veto macro y fin de semana: sin entradas 24 h antes de FOMC, |  | 272 (§3.3) |  | §3.4 · §16.4 | 3 |
| RF-08 | Estadística en `radar-core/src/estadistica/`: t-stat de la e |  | 273 (§3.3) |  | §3.4 · §16.4 |  |
| RF-09 | Estrategias E1, E2, E3 en `radar-core/src/estrategias/{e1,e2 |  | 274 (§3.3) |  | §3.4 · §16.4 |  |
| RF-10 | Matriz de corridas (`pnpm backtest correr --bloque <base |  | 275 (§3.3) |  | §3.4 · §10 · §16.4 |  |
| RF-11 | Clasificación: `clasificarBacktest()` en `radar-core` aplica |  | 276 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-12 | Registro en Supabase (`pnpm backtest subir <run_id>`): fila  |  | 277 (§3.3) |  | §3.4 · §16.4 |  |
| RF-13 | Informe por estrategia (`pnpm backtest informe`): Markdown e |  | 278 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`): 20 oper |  | 279 (§3.3) |  | §3.4 · §16.4 |  |
| RF-15 | IF-01 · Corridas y Detalle de corrida (§3.2) en `apps/dashbo |  | 280 (§3.3) |  | §3.4 · §16.4 |  |
| RF-16 | IF-01 · Estrategias y combinaciones (solo lectura) y la RPC  |  | 281 (§3.3) |  | §3.2 ×2 · §3.3 · §3.4 · §8.2 · §16.4 | 1 |
| RF-17 | IF-01 · Pre-registro y Datos |  | 282 (§3.3) |  | §3.4 · §16.4 |  |
| RF-18 | Corrida en GitHub Actions: `.github/workflows/backtest-corri |  | 283 (§3.3) |  | §2.5 · §3.2 · §3.3 · §3.4 · §16.4 · §17 | 1 |
| RF-20 | Esquema del radar (§6.3): `eventos_webhook`, `senales`, `pos |  | 335 (§4.3) |  | §4.5 · §16.4 |  |
| RF-21 | Edge Function `ingest` (`verify_jwt=false`): valida `k` (sec |  | 336 (§4.3) |  | §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-22 | Trigger `after insert` en `eventos_webhook` que llama a `det |  | 337 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-23 | Edge Function `detectar` con radar-core: señal «ninguna» → l |  | 338 (§4.3) |  | §3.5 · §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-24 | Edge Function `guardian` (pg_cron 17:10 America/New_York, so |  | 339 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-25 | RPC `decidir_senal(senal_id, decision, precio_real, motivo)` |  | 340 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-26 | RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd,  |  | 341 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-27 | Edge Function `redactar` con Claude `claude-haiku-5-5`, `eff |  | 342 (§4.3) |  | §4.2 · §4.5 · §7.8 · §16.4 |  |
| RF-28 | Informe mensual: vista materializada `metricas_mensuales` po |  | 343 (§4.3) |  | §4.2 · §4.5 · §7.8 · §13 · §16.4 |  |
| RF-29 | Cola `notificaciones` (`pendiente` → `enviada` / `fallida`,  |  | 344 (§4.3) |  | §4.5 · §6.3 · §8.3 · §16.4 |  |
| RF-30 | Pine v6 `pine/<estrategia>_radar.pine`: `strategy()` con `ca |  | 345 (§4.3) |  | §3.3 · §3.5 · §4.2 · §4.5 · §16.4 | 1 |
| RF-31 | n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`,  |  | 346 (§4.3) |  | §4.5 ×2 · §16.4 |  |
| RF-32 | IF-02 · Señales (`/radar`): señal activa con entrada, stop,  |  | 347 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-33 | IF-02 · Posiciones (`/radar/posiciones`): abiertas con riesg |  | 348 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-34 | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metric |  | 349 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-35 | IF-02 · Sistema (`/radar/sistema`): semáforo de alertas de T |  | 350 (§4.3) |  | §4.4 · §4.5 · §7.2 · §16.4 |  |
| RF-36 | IF-02 · Parámetros (`/radar/parametros`): fila nueva en `par |  | 351 (§4.3) |  | §4.4 · §4.5 ×2 · §16.4 |  |
| RF-37 | Observabilidad: `jobs_runs` en cada cron y Edge Function; he |  | 352 (§4.3) |  | §4.5 · §10 · §16.4 |  |
| RF-38 | Simulador `scripts/tv-sim.ts`: envía fixtures al webhook (lo |  | 353 (§4.3) |  | §4.5 · §16.4 |  |
| RF-39 | Supabase por Actions (`supabase-deploy.yml`): `supabase db p |  | 354 (§4.3) |  | §4.5 · §12.4 · §16.4 | 2 |

### RN

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RN-01 | Capital simulado y real |  | 389 (§5.1) | 973 | §15 |  |
| RN-02 | Riesgo por operación con escalera por drawdown |  | 390 (§5.1) | 974 → §5.1 §5.7 | §5.7 |  |
| RN-03 | Tamaño en pasos del broker |  | 391 (§5.1) | 975 → §5.1 §5.7 | §5.8 |  |
| RN-04 | Posiciones y clústeres |  | 392 (§5.1) | 976 → §5.1 §5.7 |  |  |
| RN-05 | Timeframe |  | 393 (§5.1) | 977 → §5.1 | §1.2 · §2.3 |  |
| RN-06 | Entrada |  | 394 (§5.1) | 978 → §5.1 |  |  |
| RN-07 | Stop inicial |  | 395 (§5.1) | 979 → §5.1 | §5.2 |  |
| RN-08 | Objetivo |  | 396 (§5.1) | 980 |  |  |
| RN-09 | Gestión |  | 397 (§5.1) | 981 → §5.1 | §3.3 · §5.4 · §5.8 |  |
| RN-10 | Salidas por tiempo |  | 398 (§5.1) | 982 → §5.1 §5.6 | §3.3 · §5.8 |  |
| RN-11 | Salida de tendencia |  | 399 (§5.1) | 983 → §5.6 | §3.3 |  |
| RN-12 | Fin de semana |  | 400 (§5.1) | 984 → §5.1 §5.7 | §3.3 | 4 |
| RN-13 | Veto macro |  | 401 (§5.1) | 985 → §5.1 §5.7 | §3.3 · §5.4 | 1 |
| RN-14 | Dirección |  | 402 (§5.1) | 986 → §5.1 |  |  |
| RN-15 | Costos por operación |  | 403 (§5.1) | 987 → §5.1 | §5.8 |  |
| RN-16 | Financiación |  | 404 (§5.1) | 988 → §5.1 | §5.8 · §15 |  |
| RN-17 | Actualización de tasas |  | 405 (§5.1) | 989 → §5.1 |  | 1 |
| RN-18 | Indicadores con semilla Pine |  | 406 (§5.1) | 990 → §5.1 | §3.3 |  |
| RN-19 | Alineación de velas |  | 407 (§5.1) | 991 → §5.1 | §3.3 · §5.8 |  |
| RN-20 | E1 · Pullback en tendencia |  | 413 (§5.2) | 992 | §3.3 |  |
| RN-21 | E2 · Ruptura con expansión de rango |  | 427 (§5.2) | 993 → §5.2 | §3.3 |  |
| RN-22 | E3 · Reversión en rango |  | 440 (§5.2) | 994 | §3.3 |  |
| RN-23 | Lo que ninguna estrategia hace: entrar sin el cierre de la v |  | 473 (§5.2) | 995 |  |  |
| RN-24 | Períodos. Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2 |  | 480 (§5.3) | 996 → §5.3 |  |  |
| RN-25 | Pre-registro. Antes de la primera corrida: `params.yaml`, `c |  | 481 (§5.3) | 997 → §5.3 | §3.3 ×2 · §5.8 |  |
| RN-26 | Matriz. Todo corre con un comando; cada corrida queda en `ba |  | 485 (§5.4) | 998 | §3.3 |  |
| RN-27 | Métricas por corrida: operaciones; profit factor neto; retor |  | 499 (§5.4) | 999 | §3.2 · §3.3 · §8.2 |  |
| RN-28 | In-sample, agrupando los 5 activos con los mismos parámetros |  | 506 (§5.5) | 1000 | §3.3 ×2 · §5.8 ×2 |  |
| RN-29 | Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas  |  | 523 (§5.5) | 1001 | §3.3 |  |
| RN-30 | Decisión final. Por estrategia: `activa` (aprobó diseño, rob |  | 526 (§5.5) | 1002 → §5.5 §1.3 | §1.3 · §3.3 ×3 |  |
| RN-31 | Robustez. Si una variante cercana se desploma (PF < 1,0), la |  | 530 (§5.5) | 1003 → §5.5 | §5.8 |  |
| RN-32 | Reglas duras (v1, sin score, sin Claude): cierre diario cont |  | 536 (§5.6) | 1004 | §4.3 |  |
| RN-33 | Fase 3 (meses 4–6, en backtest, una regla a la vez; se encie |  | 540 (§5.6) | 1005 → §5.6 | §5.4 · §17 |  |
| RN-34 | Veto macro: sin entradas si hay evento de alto impacto en la |  | 549 (§5.7) | 1006 | §4.2 · §4.3 · §13 |  |
| RN-35 | Clústeres: máximo 1 por clúster en la misma dirección; riesg |  | 550 (§5.7) | 1007 | §13 |  |
| RN-36 | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posi |  | 551 (§5.7) | 1008 | §13 |  |
| RN-37 | Fin de semana: índices, oro y plata no se llenan el viernes; |  | 552 (§5.7) | 1009 | §3.3 · §5.1 · §13 | 2 |
| RN-38 | Tamaño ejecutable: riesgo real 0,7–1,1 % y margen ≤ 25 % del |  | 553 (§5.7) | 1010 | §13 |  |
| RN-39 | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas |  | 554 (§5.7) | 1011 → §5.7 | §4.2 ×2 · §4.3 · §13 |  |
| RN-40 | Claude nunca decide: recibe solo el JSON numérico de una señ |  | 555 (§5.7) | 1012 | §1.5 |  |
| RN-41 | Protocolo humano: ventana única 21:05–21:40 Chile; checklist |  | 556 (§5.7) | 1013 → §5.7 |  |  |
| RN-42 ⚠ | E4 · Continuación tras pausa de volatilidad (v1.2.3, decisió |  | 453 (§5.2) · 557 (§5.7) | 1014 1015 → §5.2 §5.7 §15 | §4.2 |  |
| RN-43 | Pausa determinista mensual: PF del mes < 1,0 con ≥ 8 operaci |  | 558 (§5.7) | 1016 | §4.2 · §4.3 · §6.3 |  |

### RNF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RNF-01 | Equivalencia: `detectar` y el Pine dan la misma señal, entra |  | 846 (§10) |  | §1.5 |  |
| RNF-02 | Determinismo: misma entrada → misma salida; Monte Carlo con  |  | 847 (§10) |  |  |  |
| RNF-03 | Idempotencia: webhooks duplicados, reintentos de n8n y re-su |  | 848 (§10) |  |  |  |
| RNF-04 | Seguridad: RLS en todas las tablas; escrituras solo por RPC  |  | 849 (§10) |  | §6.1 |  |
| RNF-05 | Latencia: `ingest` < 300 ms; señal persistida y notificada < |  | 850 (§10) |  |  |  |
| RNF-06 | Observabilidad: `jobs_runs` en todo cron, función y workflow |  | 851 (§10) |  |  |  |
| RNF-07 | Fechas: todo en UTC en la base; la UI muestra hora de Chile  |  | 852 (§10) |  |  |  |
| RNF-08 | Reproducibilidad del backtest: manifiesto con sha256 por arc |  | 853 (§10) |  |  |  |
| RNF-09 | Costo: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 2 |  | 854 (§10) |  |  |  |
| RNF-10 | Accesibilidad básica: semáforo con texto o icono; contraste  |  | 855 (§10) |  |  |  |
| RNF-11 | Portabilidad: el producto se instala en otra empresa o servi |  | 856 (§10) |  | §11 · §12.6 |  |
| RNF-12 | Idioma: toda la interfaz, mensajes, informes y documentación |  | 857 (§10) |  |  |  |

### RT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RT-01 | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; import |  | 865 (§11) |  |  |  |
| RT-02 | Las Edge Functions importan `radar-core` por ruta relativa e |  | 866 (§11) |  |  |  |
| RT-03 | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj |  | 867 (§11) |  |  |  |
| RT-04 | Supabase Free se pausa tras una semana sin actividad: en sem |  | 868 (§11) |  |  |  |
| RT-05 | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante |  | 869 (§11) |  |  |  |
| RT-06 | Pine v6: sin `request.security` con lookahead sin `[1]`; `ca |  | 870 (§11) |  |  |  |
| RT-07 | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude- |  | 871 (§11) |  |  |  |
| RT-08 | Nunca se escribe a la base de prd desde tests, scripts o ses |  | 872 (§11) |  |  |  |
| RT-09 | Broker offshore (BVI) sin fondo de compensación: solo el cap |  | 873 (§11) |  |  |  |
| RT-10 | Tributario (Chile): el journal guarda fecha, resultado USD,  |  | 874 (§11) |  |  |  |
| RT-11 | Cripto: BTC solo en v2, solo largos, spot, con exchange insc |  | 875 (§11) |  |  |  |
| RT-12 | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Bi |  | 876 (§11) |  |  |  |
| RT-13 | Ningún archivo del producto nombra VProperty, Airtable, Make |  | 877 (§11) |  | §12.6 |  |

### D

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| D-00 | Archivar los documentos de origen. Resuelto el 25-nov-2026 ( | cerrada | 1058 (§15 · cerrada) |  | §2.5 · §16.3 · Cierre y | 2 |
| D-01 | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, ` | cerrada | 1059 (§15 · cerrada) |  | §3.3 · §4.2 · §5.4 · §5.7 · §7.1 · §13 | 2 |
| D-02 | OANDA vinculada a TradingView: ¿dimensiona en unidades o en  |  | 1060 (§15) |  | §5.1 · §7.3 ×2 · §17 |  |
| D-03 | Desfase entre la vela cash del backtest (16:00 NY) y la vela |  | 1061 (§15) |  | §5.1 · §5.8 · §7.3 · §17 |  |
| D-04 | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): no se | cerrada | 1062 (§15 · cerrada) |  | §7.2 ×2 · §17 | 1 |
| D-05 | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): Ver | cerrada | 1063 (§15 · cerrada) |  | §2.2 · §2.3 | 1 |
| D-06 | Fuente del dólar observado |  | 1064 (§15) |  | §7.7 |  |
| D-07 | Tasas de financiación reales de OANDA por instrumento, admin |  | 1065 (§15) |  | §17 |  |
| D-08 | Capital del primer tramo real: 3.000 o 5.000 USD |  | 1066 (§15) |  |  |  |
| D-09 | Nombre público del producto y del dominio de correo (`radar. |  | 1067 (§15) |  |  |  |
| D-10 | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí d | cerrada | 1068 (§15 · cerrada) |  |  | 2 |
| D-11 | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1 | cerrada | 1069 (§15 · cerrada) |  | §7.1 | 2 |
| D-12 | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo |  | 1070 (§15) |  | §2.2 · §2.3 · §8.4 · §12.2 · §16.4 · §17 | 2 |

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
