# Mapa de la Spec · generado, no editar a mano

> Generado por `pnpm spec:mapa` (`scripts/brain/spec-mapa.mjs`) desde `docs/_md/Radar_Especificacion_Proyecto_v1_2_0.md`. **No es especificación**: solo
> ubica. Para leer, usa `Read` con `offset` = línea inicial y `limit` = nº de líneas. Si algo choca, manda la Spec.
> Si este mapa no calza con la Spec, el CI falla (`--check`): regenéralo en el mismo commit que cambia la Spec.

- **Spec:** `docs/_md/Radar_Especificacion_Proyecto_v1_2_0.md` · versión del cuerpo **1.2.0** · 1232 líneas
- **sha256:** `1622f1b1ce28608f`
- **Portada + historial de versiones:** líneas 1–14; nota metodológica y cambios entre versiones: 15–43.
  Es historia (43 líneas): no la leas para construir; usa la tabla de versiones si necesitas una.

## Secciones

| § | Título | IF | Desde | Hasta | Líneas |
|---|---|---|---:|---:|---:|
| — |   Historial de versiones |  | 15 | 23 | 9 |
| — |   Qué cambió frente a los archivos de origen |  | 24 | 43 | 20 |
| §1 | Visión, alcance, puertas y expectativas |  | 44 | 107 | 64 |
| §1.1 |   Qué es el producto |  | 46 | 63 | 18 |
| §1.2 |   Alcance |  | 64 | 74 | 11 |
| §1.3 |   Puertas |  | 75 | 83 | 9 |
| §1.4 |   Expectativa escrita |  | 84 | 89 | 6 |
| §1.5 |   Reglas del proyecto que ninguna tarea cambia |  | 90 | 107 | 18 |
| §2 | Arquitectura y stack |  | 108 | 231 | 124 |
| §2.1 |   Principios heredados de la Software Factory |  | 110 | 125 | 16 |
| §2.2 |   Stack (versiones de la fábrica hoy; se suben cuando la fábrica suba) |  | 126 | 148 | 23 |
| §2.3 |   Decisiones del equipo (DE-xx) |  | 149 | 169 | 21 |
| §2.4 |   Mapa de componentes |  | 170 | 191 | 22 |
| §2.5 |   Estructura del repositorio |  | 192 | 231 | 40 |
| §3 | Tanda 1 · Backtest (IF-01) | IF-01 | 232 | 310 | 79 |
| §3.1 |   Objetivo | IF-01 | 234 | 242 | 9 |
| §3.2 |   Interfaz IF-01 · Consola de Backtest | IF-01 | 243 | 256 | 14 |
| §3.3 |   Requisitos funcionales | IF-01 | 257 | 282 | 26 |
| §3.4 |   Bloques de la tanda (orden de construcción) | IF-01 | 283 | 298 | 16 |
| §3.5 |   Qué entrega la Tanda 1 a la Tanda 2 | IF-01 | 299 | 310 | 12 |
| §4 | Tanda 2 · Radar de Oportunidades (IF-02) | IF-02 | 311 | 376 | 66 |
| §4.1 |   Objetivo | IF-02 | 313 | 318 | 6 |
| §4.2 |   Flujos | IF-02 | 319 | 328 | 10 |
| §4.3 |   Requisitos funcionales | IF-02 | 329 | 353 | 25 |
| §4.4 |   Interfaz IF-02 · Dashboard del Radar | IF-02 | 354 | 359 | 6 |
| §4.5 |   Bloques de la tanda | IF-02 | 360 | 376 | 17 |
| §5 | Estrategias y reglas de trading |  | 377 | 556 | 180 |
| §5.1 |   Reglas comunes |  | 383 | 406 | 24 |
| §5.2 |   Las tres estrategias |  | 407 | 453 | 47 |
| §5.3 |   Períodos y pre-registro |  | 454 | 460 | 7 |
| §5.4 |   Matriz de corridas y métricas |  | 461 | 481 | 21 |
| §5.5 |   Criterios de aprobación |  | 482 | 511 | 30 |
| §5.6 |   Guardián |  | 512 | 522 | 11 |
| §5.7 |   Validaciones del radar (código, antes de emitir) |  | 523 | 537 | 15 |
| §5.8 |   Errores que invalidan un backtest |  | 538 | 556 | 19 |
| §6 | Modelo de datos (Supabase · Postgres) |  | 557 | 616 | 60 |
| §6.1 |   Acceso y seguridad (RNF-04) |  | 563 | 571 | 9 |
| §6.2 |   Tablas del backtest (Tanda 1) |  | 572 | 582 | 11 |
| §6.3 |   Tablas del radar (Tanda 2) |  | 583 | 600 | 18 |
| §6.4 |   RPC y crons |  | 601 | 616 | 16 |
| §7 | Integraciones externas |  | 617 | 693 | 77 |
| §7.1 |   Datos de mercado gratuitos |  | 619 | 634 | 16 |
| §7.2 |   TradingView |  | 635 | 646 | 12 |
| §7.3 |   OANDA Global Markets |  | 647 | 654 | 8 |
| §7.4 |   Resend y Pushover (desde n8n) |  | 655 | 662 | 8 |
| §7.5 |   Fixtures y puente con Pine |  | 663 | 672 | 10 |
| §7.6 |   Calendario macro en vivo (Flujo A) |  | 673 | 678 | 6 |
| §7.7 |   Dólar observado e impuestos (journal) |  | 679 | 684 | 6 |
| §7.8 |   Claude API |  | 685 | 693 | 9 |
| §8 | Interfaz de usuario (v0.dev → Next.js) |  | 694 | 771 | 78 |
| §8.1 |   Reglas de interfaz (heredadas de la fábrica) |  | 696 | 710 | 15 |
| §8.2 |   Pantallas IF-01 (Tanda 1) | IF-01 | 711 | 720 | 10 |
| §8.3 |   Pantallas IF-02 (Tanda 2) | IF-02 | 721 | 748 | 28 |
| §8.4 |   Procedimiento v0.dev → repositorio |  | 749 | 771 | 23 |
| §9 | Automatización (n8n) |  | 772 | 819 | 48 |
| §9.1 |   Rol y límites |  | 774 | 780 | 7 |
| §9.2 |   Workflows |  | 781 | 792 | 12 |
| §9.3 |   Dónde viven y cómo se prueban |  | 793 | 802 | 10 |
| §9.4 |   Despliegue a prd |  | 803 | 809 | 7 |
| §9.5 |   Infraestructura |  | 810 | 819 | 10 |
| §10 | Requisitos no funcionales |  | 820 | 838 | 19 |
| §11 | Restricciones técnicas, de seguridad y regulatorias |  | 839 | 858 | 20 |
| §12 | Instalación, ambientes y portabilidad |  | 859 | 946 | 88 |
| §12.1 |   Ambientes |  | 861 | 872 | 12 |
| §12.2 |   Cuentas y accesos (Puerta 0, los crea Sergio; Claude guía) |  | 873 | 891 | 19 |
| §12.3 |   Instalación local (desarrollo) |  | 892 | 902 | 11 |
| §12.4 |   Despliegue |  | 903 | 911 | 9 |
| §12.5 |   Costos por fase |  | 912 | 920 | 9 |
| §12.6 |   Independencia de la fábrica y portabilidad (RNF-11) |  | 921 | 946 | 26 |
| §13 | Índice de Reglas de Negocio |  | 947 | 996 | 50 |
| §14 | Glosario del dominio |  | 997 | 1027 | 31 |
| §15 | Puntos pendientes de definición (D-xx) |  | 1028 | 1050 | 23 |
| §16 | Cómo construye la fábrica este proyecto |  | 1051 | 1208 | 158 |
| §16.1 |   `factory.config.json` propuesto |  | 1053 | 1136 | 84 |
| §16.2 |   Las 4 skills de proyecto (nombre fijo; las escribe este repo) |  | 1137 | 1145 | 9 |
| §16.3 |   Orden de puesta en marcha (Fase 0, antes de la Tanda 1) |  | 1146 | 1162 | 17 |
| §16.4 |   Texto de los issues de tanda (listos para pegar) |  | 1163 | 1190 | 28 |
| §16.5 |   Rutinas en la nube |  | 1191 | 1200 | 10 |
| §16.6 |   Lo que la fábrica no decide |  | 1201 | 1208 | 8 |
| §17 | Cronograma con puertas |  | 1209 | 1222 | 14 |
| — | Cierre y trazabilidad documental |  | 1223 | 1232 | 10 |

## Historial de versiones (portada)

| Versión | Fecha | Línea |
|---|---|---:|

## IDs

Columnas: **Def.** = línea donde se define (fila de tabla o encabezado que empieza por el ID) y su §;
**§13** = línea en el índice de RN → § donde se enuncia (muchas RN se enuncian en prosa, sin fila propia);
**Citado en** = § que lo mencionan (×n); **hist** = menciones en portada y nota metodológica (líneas 1–43).
⚠ = más de una definición, ninguna, o estados distintos entre definiciones (revisar). Los `D-xx` de la Spec son decisiones pendientes
de §15: **no** son los `D-xx` del plan de IF-02 que cita `CLAUDE.md` (D-01, D-03, D-15). Y `RF-09` en el
repo/brain = extracción con Claude (SC07 en la Spec); `RF-09` de la Spec = acceso autenticado del tasador (§2.1).


### RF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RF-01 | Indicadores con semilla Pine en `radar-core/src/indicadores/ |  | 264 (§3.3) |  | §3.4 · §16.4 | 1 |
| RF-02 | Configuración congelada: `packages/backtest/config/params.ya |  | 265 (§3.3) |  | §1.3 · §3.2 ×2 · §3.3 ×2 · §3.4 · §8.2 · §16.4 | 1 |
| RF-03 | Descarga reproducible (`pnpm backtest descargar <fuente>`):  |  | 266 (§3.3) |  | §3.4 · §10 · §15 ×2 · §16.4 |  |
| RF-04 | Construcción de velas (`pnpm backtest velas`): desde 1h, 4h  |  | 267 (§3.3) |  | §3.4 · §16.4 |  |
| RF-05 | Motor de simulación en `radar-core/src/motor/`: `fills.ts` ( |  | 268 (§3.3) |  | §3.3 · §3.4 · §5.8 · §16.4 | 1 |
| RF-06 | Gestión de posición como variante declarada: `{sin_be, be_1r |  | 269 (§3.3) |  | §3.4 · §16.4 |  |
| RF-07 | Veto macro y fin de semana: sin entradas 24 h antes de FOMC, |  | 270 (§3.3) |  | §3.4 · §16.4 | 3 |
| RF-08 | Estadística en `radar-core/src/estadistica/`: t-stat de la e |  | 271 (§3.3) |  | §3.4 · §16.4 |  |
| RF-09 | Estrategias E1, E2, E3 en `radar-core/src/estrategias/{e1,e2 |  | 272 (§3.3) |  | §3.4 · §16.4 |  |
| RF-10 | Matriz de corridas (`pnpm backtest correr --bloque <base |  | 273 (§3.3) |  | §3.4 · §10 · §16.4 |  |
| RF-11 | Clasificación: `clasificarBacktest()` en `radar-core` aplica |  | 274 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-12 | Registro en Supabase (`pnpm backtest subir <run_id>`): fila  |  | 275 (§3.3) |  | §3.4 · §16.4 |  |
| RF-13 | Informe por estrategia (`pnpm backtest informe`): Markdown e |  | 276 (§3.3) |  | §3.3 · §3.4 · §16.4 |  |
| RF-14 | Fixtures de equivalencia (`pnpm backtest fixtures`): 20 oper |  | 277 (§3.3) |  | §3.4 · §16.4 |  |
| RF-15 | IF-01 · Corridas y Detalle de corrida (§3.2) en `apps/dashbo |  | 278 (§3.3) |  | §3.4 · §16.4 |  |
| RF-16 | IF-01 · Estrategias y combinaciones (solo lectura) y la RPC  |  | 279 (§3.3) |  | §3.2 ×2 · §3.3 · §3.4 · §8.2 · §16.4 | 1 |
| RF-17 | IF-01 · Pre-registro y Datos |  | 280 (§3.3) |  | §3.4 · §16.4 |  |
| RF-18 | Corrida en GitHub Actions: `.github/workflows/backtest-corri |  | 281 (§3.3) |  | §2.5 · §3.2 · §3.3 · §3.4 · §16.4 · §17 | 1 |
| RF-20 | Esquema del radar (§6.3): `eventos_webhook`, `senales`, `pos |  | 333 (§4.3) |  | §4.5 · §16.4 |  |
| RF-21 | Edge Function `ingest` (`verify_jwt=false`): valida `k` (sec |  | 334 (§4.3) |  | §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-22 | Trigger `after insert` en `eventos_webhook` que llama a `det |  | 335 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-23 | Edge Function `detectar` con radar-core: señal «ninguna» → l |  | 336 (§4.3) |  | §3.5 · §4.2 · §4.3 · §4.5 · §16.4 |  |
| RF-24 | Edge Function `guardian` (pg_cron 17:10 America/New_York, so |  | 337 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-25 | RPC `decidir_senal(senal_id, decision, precio_real, motivo)` |  | 338 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-26 | RPC `cerrar_posicion(posicion_id, precio, motivo, swap_usd,  |  | 339 (§4.3) |  | §4.2 · §4.5 · §16.4 |  |
| RF-27 | Edge Function `redactar` con Claude `claude-haiku-5-5`, `eff |  | 340 (§4.3) |  | §4.2 · §4.5 · §7.8 · §16.4 |  |
| RF-28 | Informe mensual: vista materializada `metricas_mensuales` po |  | 341 (§4.3) |  | §4.2 · §4.5 · §7.8 · §13 · §16.4 |  |
| RF-29 | Cola `notificaciones` (`pendiente` → `enviada` / `fallida`,  |  | 342 (§4.3) |  | §4.5 · §6.3 · §8.3 · §16.4 |  |
| RF-30 | Pine v6 `pine/<estrategia>_radar.pine`: `strategy()` con `ca |  | 343 (§4.3) |  | §3.3 · §3.5 · §4.2 · §4.5 · §16.4 | 1 |
| RF-31 | n8n `RD-semana`, `RD-watchdog`, `RD-error`, `RD-notificar`,  |  | 344 (§4.3) |  | §4.5 ×2 · §16.4 |  |
| RF-32 | IF-02 · Señales (`/radar`): señal activa con entrada, stop,  |  | 345 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-33 | IF-02 · Posiciones (`/radar/posiciones`): abiertas con riesg |  | 346 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-34 | IF-02 · Journal y métricas (`/radar/journal`, `/radar/metric |  | 347 (§4.3) |  | §4.4 · §4.5 · §16.4 |  |
| RF-35 | IF-02 · Sistema (`/radar/sistema`): semáforo de alertas de T |  | 348 (§4.3) |  | §4.4 · §4.5 · §7.2 · §16.4 |  |
| RF-36 | IF-02 · Parámetros (`/radar/parametros`): fila nueva en `par |  | 349 (§4.3) |  | §4.4 · §4.5 ×2 · §16.4 |  |
| RF-37 | Observabilidad: `jobs_runs` en cada cron y Edge Function; he |  | 350 (§4.3) |  | §4.5 · §10 · §16.4 |  |
| RF-38 | Simulador `scripts/tv-sim.ts`: envía fixtures al webhook (lo |  | 351 (§4.3) |  | §4.5 · §16.4 |  |
| RF-39 | Supabase por Actions (`supabase-deploy.yml`): `supabase db p |  | 352 (§4.3) |  | §4.5 · §12.4 · §16.4 | 1 |

### RN

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RN-01 | Capital simulado y real |  | 387 (§5.1) | 951 | §15 |  |
| RN-02 | Riesgo por operación con escalera por drawdown |  | 388 (§5.1) | 952 → §5.1 §5.7 | §5.7 |  |
| RN-03 | Tamaño en pasos del broker |  | 389 (§5.1) | 953 → §5.1 §5.7 | §5.8 |  |
| RN-04 | Posiciones y clústeres |  | 390 (§5.1) | 954 → §5.1 §5.7 |  |  |
| RN-05 | Timeframe |  | 391 (§5.1) | 955 → §5.1 | §1.2 · §2.3 |  |
| RN-06 | Entrada |  | 392 (§5.1) | 956 → §5.1 |  |  |
| RN-07 | Stop inicial |  | 393 (§5.1) | 957 → §5.1 |  |  |
| RN-08 | Objetivo |  | 394 (§5.1) | 958 |  |  |
| RN-09 | Gestión |  | 395 (§5.1) | 959 → §5.1 | §3.3 · §5.4 · §5.8 |  |
| RN-10 | Salidas por tiempo |  | 396 (§5.1) | 960 → §5.1 §5.6 | §3.3 · §5.8 |  |
| RN-11 | Salida de tendencia |  | 397 (§5.1) | 961 → §5.6 | §3.3 |  |
| RN-12 | Fin de semana |  | 398 (§5.1) | 962 → §5.1 §5.7 | §3.3 | 4 |
| RN-13 | Veto macro |  | 399 (§5.1) | 963 → §5.1 §5.7 | §3.3 · §5.4 |  |
| RN-14 | Dirección |  | 400 (§5.1) | 964 → §5.1 |  |  |
| RN-15 | Costos por operación |  | 401 (§5.1) | 965 → §5.1 | §5.8 |  |
| RN-16 | Financiación |  | 402 (§5.1) | 966 → §5.1 | §5.8 · §15 |  |
| RN-17 | Actualización de tasas |  | 403 (§5.1) | 967 → §5.1 |  | 1 |
| RN-18 | Indicadores con semilla Pine |  | 404 (§5.1) | 968 → §5.1 | §3.3 |  |
| RN-19 | Alineación de velas |  | 405 (§5.1) | 969 → §5.1 | §3.3 · §5.8 |  |
| RN-20 | E1 · Pullback en tendencia |  | 411 (§5.2) | 970 | §3.3 |  |
| RN-21 | E2 · Ruptura con expansión de rango |  | 425 (§5.2) | 971 → §5.2 | §3.3 |  |
| RN-22 | E3 · Reversión en rango |  | 438 (§5.2) | 972 | §3.3 |  |
| RN-23 | Lo que ninguna estrategia hace: entrar sin el cierre de la v |  | 451 (§5.2) | 973 |  |  |
| RN-24 | Períodos. Diseño (in-sample): 2005-01-01 a 2018-12-31 (BTC 2 |  | 458 (§5.3) | 974 → §5.3 |  |  |
| RN-25 | Pre-registro. Antes de la primera corrida: `params.yaml`, `c |  | 459 (§5.3) | 975 → §5.3 | §3.3 ×2 · §5.8 |  |
| RN-26 | Matriz. Todo corre con un comando; cada corrida queda en `ba |  | 463 (§5.4) | 976 | §3.3 |  |
| RN-27 | Métricas por corrida: operaciones; profit factor neto; retor |  | 477 (§5.4) | 977 | §3.2 · §3.3 · §8.2 |  |
| RN-28 | In-sample, agrupando los 5 activos con los mismos parámetros |  | 484 (§5.5) | 978 | §3.3 ×2 · §5.8 ×2 |  |
| RN-29 | Fuera de muestra (una sola vez): ≥ 50 operaciones agrupadas  |  | 501 (§5.5) | 979 | §3.3 |  |
| RN-30 | Decisión final. Por estrategia: `activa` (aprobó diseño, rob |  | 504 (§5.5) | 980 → §5.5 §1.3 | §1.3 · §3.3 ×3 |  |
| RN-31 | Robustez. Si una variante cercana se desploma (PF < 1,0), la |  | 508 (§5.5) | 981 → §5.5 | §5.8 |  |
| RN-32 | Reglas duras (v1, sin score, sin Claude): cierre diario cont |  | 514 (§5.6) | 982 | §4.3 |  |
| RN-33 | Fase 3 (meses 4–6, en backtest, una regla a la vez; se encie |  | 518 (§5.6) | 983 → §5.6 | §5.4 · §17 |  |
| RN-34 | Veto macro: sin entradas si hay evento de alto impacto en la |  | 527 (§5.7) | 984 | §4.2 · §4.3 · §13 |  |
| RN-35 | Clústeres: máximo 1 por clúster en la misma dirección; riesg |  | 528 (§5.7) | 985 | §13 |  |
| RN-36 | Riesgo abierto con el stop actual + 1 % ≤ 3 %; máximo 3 posi |  | 529 (§5.7) | 986 | §13 |  |
| RN-37 | Fin de semana: índices, oro y plata no se llenan el viernes; |  | 530 (§5.7) | 987 | §3.3 · §5.1 · §13 | 2 |
| RN-38 | Tamaño ejecutable: riesgo real 0,7–1,1 % y margen ≤ 25 % del |  | 531 (§5.7) | 988 | §13 |  |
| RN-39 | Escalón de riesgo de la semana (RN-02) y topes de 2 entradas |  | 532 (§5.7) | 989 → §5.7 | §4.2 ×2 · §4.3 · §13 |  |
| RN-40 | Claude nunca decide: recibe solo el JSON numérico de una señ |  | 533 (§5.7) | 990 | §1.5 |  |
| RN-41 | Protocolo humano: ventana única 21:05–21:40 Chile; checklist |  | 534 (§5.7) | 991 → §5.7 |  |  |
| RN-42 | Sesgo macro como etiqueta informativa (`usd_bias`, `rates_bi |  | 535 (§5.7) | 992 → §5.7 §15 | §4.2 |  |
| RN-43 | Pausa determinista mensual: PF del mes < 1,0 con ≥ 8 operaci |  | 536 (§5.7) | 993 | §4.2 · §4.3 · §6.3 |  |

### RNF

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RNF-01 | Equivalencia: `detectar` y el Pine dan la misma señal, entra |  | 824 (§10) |  | §1.5 |  |
| RNF-02 | Determinismo: misma entrada → misma salida; Monte Carlo con  |  | 825 (§10) |  |  |  |
| RNF-03 | Idempotencia: webhooks duplicados, reintentos de n8n y re-su |  | 826 (§10) |  |  |  |
| RNF-04 | Seguridad: RLS en todas las tablas; escrituras solo por RPC  |  | 827 (§10) |  | §6.1 |  |
| RNF-05 | Latencia: `ingest` < 300 ms; señal persistida y notificada < |  | 828 (§10) |  |  |  |
| RNF-06 | Observabilidad: `jobs_runs` en todo cron, función y workflow |  | 829 (§10) |  |  |  |
| RNF-07 | Fechas: todo en UTC en la base; la UI muestra hora de Chile  |  | 830 (§10) |  |  |  |
| RNF-08 | Reproducibilidad del backtest: manifiesto con sha256 por arc |  | 831 (§10) |  |  |  |
| RNF-09 | Costo: v1 ≤ US$30–80/mes (TradingView 13–60 · Supabase 0 → 2 |  | 832 (§10) |  |  |  |
| RNF-10 | Accesibilidad básica: semáforo con texto o icono; contraste  |  | 833 (§10) |  |  |  |
| RNF-11 | Portabilidad: el producto se instala en otra empresa o servi |  | 834 (§10) |  | §11 · §12.6 |  |
| RNF-12 | Idioma: toda la interfaz, mensajes, informes y documentación |  | 835 (§10) |  |  |  |

### RT

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| RT-01 | `radar-core` no importa `node:*`, `npm:*` ni `jsr:*`; import |  | 843 (§11) |  |  |  |
| RT-02 | Las Edge Functions importan `radar-core` por ruta relativa e |  | 844 (§11) |  |  |  |
| RT-03 | Edge Functions: 256 MB, 2 s CPU por petición, 150 s de reloj |  | 845 (§11) |  |  |  |
| RT-04 | Supabase Free se pausa tras una semana sin actividad: en sem |  | 846 (§11) |  |  |  |
| RT-05 | TradingView: 3 s, IPs fijas, sin firma, reintentos solo ante |  | 847 (§11) |  |  |  |
| RT-06 | Pine v6: sin `request.security` con lookahead sin `[1]`; `ca |  | 848 (§11) |  |  |  |
| RT-07 | Claude: sin `temperature`; IDs `claude-haiku-5-5` y `claude- |  | 849 (§11) |  |  |  |
| RT-08 | Nunca se escribe a la base de prd desde tests, scripts o ses |  | 850 (§11) |  |  |  |
| RT-09 | Broker offshore (BVI) sin fondo de compensación: solo el cap |  | 851 (§11) |  |  |  |
| RT-10 | Tributario (Chile): el journal guarda fecha, resultado USD,  |  | 852 (§11) |  |  |  |
| RT-11 | Cripto: BTC solo en v2, solo largos, spot, con exchange insc |  | 853 (§11) |  |  |  |
| RT-12 | La nube de la fábrica no sale a Yahoo, FRED, Dukascopy ni Bi |  | 854 (§11) |  |  |  |
| RT-13 | Ningún archivo del producto nombra VProperty, Airtable, Make |  | 855 (§11) |  | §12.6 |  |

### D

| ID | Título corto | Estado | Def. | §13 | Citado en | hist |
|---|---|---|---|---|---|---:|
| D-00 | Archivar los documentos de origen. Resuelto el 25-nov-2026 ( | cerrada | 1035 (§15 · cerrada) |  | §2.5 · §16.3 · Cierre y | 2 |
| D-01 | Fuente de datos del sesgo macro (`usd_bias`, `rates_bias`, ` | cerrada | 1036 (§15 · cerrada) |  | §3.3 · §4.2 · §5.4 · §5.7 · §7.1 · §13 | 2 |
| D-02 | OANDA vinculada a TradingView: ¿dimensiona en unidades o en  |  | 1037 (§15) |  | §5.1 · §7.3 ×2 · §17 |  |
| D-03 | Desfase entre la vela cash del backtest (16:00 NY) y la vela |  | 1038 (§15) |  | §5.1 · §5.8 · §7.3 · §17 |  |
| D-04 | Plan de TradingView. Resuelto el 25-nov-2026 (v1.1.0): no se | cerrada | 1039 (§15 · cerrada) |  | §7.2 ×2 · §17 | 1 |
| D-05 | Hosting del dashboard. Resuelto el 25-nov-2026 (v1.1.0): Ver | cerrada | 1040 (§15 · cerrada) |  | §2.2 · §2.3 | 1 |
| D-06 | Fuente del dólar observado |  | 1041 (§15) |  | §7.7 |  |
| D-07 | Tasas de financiación reales de OANDA por instrumento, admin |  | 1042 (§15) |  | §17 |  |
| D-08 | Capital del primer tramo real: 3.000 o 5.000 USD |  | 1043 (§15) |  |  |  |
| D-09 | Nombre público del producto y del dominio de correo (`radar. |  | 1044 (§15) |  |  |  |
| D-10 | ¿Se agrega rama `qa`? Resuelto el 17-nov-2026 (v1.0.1): sí d | cerrada | 1045 (§15 · cerrada) |  |  | 1 |
| D-11 | Fuente de los índices diarios. Resuelto el 25-nov-2026 (v1.1 | cerrada | 1046 (§15 · cerrada) |  | §7.1 | 2 |
| D-12 | ¿IF-02 se diseña en v0.dev o la construye la fábrica directo |  | 1047 (§15) |  | §2.2 · §2.3 · §8.4 · §12.2 · §16.4 · §17 | 2 |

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
