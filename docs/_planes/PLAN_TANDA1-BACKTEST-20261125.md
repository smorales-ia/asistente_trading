# Plan de tanda · Tanda 1 del Radar: backtest completo (IF-01), con llave

- **Fecha:** 25-nov-2026 · **Para:** Sergio y la fábrica · **Estado:** aprobado por Sergio el 25-nov-2026 («Acepto
  todas», respuesta al cuestionario de [ASESORIA_PROYECTO-CASI-SOLO-20261125](ASESORIA_PROYECTO-CASI-SOLO-20261125.md) §6).
- **Llave:** `.fabrica/llave.json`, id `radar-tanda1-20261125`. Permisos:
  - `arranque-sin-etiqueta`: el issue lo crea `fabrica-issues.yml` y parte solo;
  - `sin-pausa-specs`: no se detiene después de las specs si ninguna queda BLOQUEADA;
  - `pr-listo`: el PR se abre al final, ya listo.
- **Lo que la llave no abre:** las rutas de la fábrica (`rutas-fabrica`, `pruebas-fabrica`) ni el auto-merge
  (`auto-merge-si-verde`). **El merge de la tanda es de Sergio**, y ese merge es la firma del pre-registro (RF-02).
- **Vence:** 25-dic-2026. Es la única tanda de la llave: su PR la borra (skill `fabrica` §Con llave, «Última tanda»).
- **Norma:** la Spec (`docs/_md/Radar_Especificacion_Proyecto_v1_2_1.md`) §3, §5, §6, §7.1 y §8. Este documento solo
  trae el texto del issue y las respuestas por adelantado; si algo choca, manda la Spec.

## Requisitos de la tanda (índice; el texto normativo y el «Listo cuando» están en la Spec §3.3)

| ID | Qué construye | Bloque (Spec §3.4) |
|---|---|---|
| **RF-01** | Indicadores con semilla Pine, contra una referencia independiente | 1 · cimientos |
| **RF-02** | Configuración congelada y pre-registro; la firma es el merge de esta tanda | 1 · cimientos |
| **RF-03** | Descarga reproducible: Yahoo, FRED, Dukascopy, Binance, Bitstamp | 2 · datos |
| **RF-04** | Velas alineadas al cierre de cada activo y eventos macro | 2 · datos |
| **RF-05** | Motor de simulación, con casos construidos de resultado conocido | 3 · motor |
| **RF-06** | Gestión de posición como variante declarada | 3 · motor |
| **RF-07** | Veto macro y fin de semana | 3 · motor |
| **RF-08** | Estadística: t-stat, Monte Carlo, métricas | 4 · estrategias |
| **RF-09** | Estrategias E1, E2 y E3 | 4 · estrategias |
| **RF-10** | Matriz de corridas | 5 · matriz |
| **RF-11** | Clasificación en TypeScript y en SQL | 5 · matriz |
| **RF-12** | Registro en Supabase y Storage | 6 · Supabase |
| **RF-13** | Informe por estrategia | 6 · Supabase |
| **RF-14** | Fixtures de equivalencia para la Tanda 2 | 6 · Supabase |
| **RF-15** | IF-01 · Corridas y detalle de corrida | 7 · IF-01 |
| **RF-16** | IF-01 · Estrategias y combinaciones; la decisión la aplica el código | 7 · IF-01 |
| **RF-17** | IF-01 · Pre-registro y datos | 7 · IF-01 |
| **RF-18** | Corrida en GitHub Actions, sola al entrar a `dev`, y el issue «Puerta 1» | 8 · Actions |

## El issue (lo crea Actions solo; aquí está el texto exacto)

```
Tanda: Radar A · backtest completo con su consola (IF-01)
Requisitos: RF-01, RF-02, RF-03, RF-04, RF-05, RF-06, RF-07, RF-08, RF-09, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18
Orden sugerido: la tabla de bloques de la Spec §3.4 (cimientos → datos → motor → estrategias → matriz → Supabase → IF-01 → Actions → integración).
Notas: tanda con llave (.fabrica/llave.json, plan en docs/_planes/PLAN_TANDA1-BACKTEST-20261125.md): sin pausa tras las specs y PR listo al final; el merge es de Sergio y vale como firma del pre-registro (RF-02). Es la única tanda de la llave: su PR la borra. IF-01 sin prototipo v0: se construye desde la Spec §3.2 y §8 (DE-07). Los tests nunca usan la red: fixtures en packages/. La fábrica no corre la matriz completa: eso lo hace backtest-corrida.yml al entrar el merge a dev (RF-18, DE-12). Las decisiones de Sergio del 25-nov-2026 ya están en la Spec 1.1.0 y abajo en Respuestas: no las preguntes.

## Respuestas
- Fuentes de datos (RF-03, D-01, D-11): índices diarios desde Yahoo (^GSPC, ^NDX, ^GDAXI); sesgo macro desde FRED (DTWEXBGS, DGS10); oro, forex, plata y DAX 1h desde Dukascopy; cripto desde Binance y Bitstamp. Stooq no se usa en automático.
- Indicadores (RF-01): referencia independiente con las fórmulas del manual de Pine v6; la comparación con TradingView real es de la Tanda 2 (RF-30). No hace falta ningún export de TradingView.
- Motor (RF-05, RF-09): casos construidos con resultado conocido, escritos a mano en el fixture; nadie revisa gráficos.
- Pre-registro (RF-02): la firma es el merge de esta tanda a dev; la hace backtest-corrida.yml antes de cualquier bloque.
- Decisión por combinación (RF-16): la aplica backtest-corrida.yml con RN-28 a RN-30; la pantalla es de solo lectura.
- Corrida (RF-18): sola al entrar el merge a dev (environment dev, Supabase iapro-dev), y abre el issue «Puerta 1» con mención a Sergio.
- Interfaz (RF-15 a RF-17): la fábrica la construye con §8.1 y §8.2; sin v0. Hosting en Vercel Hobby (D-05).
- TradingView no se compra hasta la Puerta 1 (D-04): nada de esta tanda lo necesita.
- Si algo de la Spec no alcanza para decidir, toma el supuesto más conservador (el que no cambia ninguna regla de trading) y déjalo en los pendientes del PR.
```

## Qué pasa después del merge (sin Sergio)

1. `backtest-corrida.yml` (RF-18) corre en el environment `dev`: firma el pre-registro con el commit del merge, baja
   los datos, corre la matriz completa (unos 10 minutos), sube los resultados a `iapro-dev`, escribe el informe por
   estrategia y aplica la decisión por combinación.
2. Abre el issue «Puerta 1» con el resumen y una mención a Sergio, que le llega por correo.
3. **Puerta 1 (Sergio):** lee el resumen.
   - Si ninguna estrategia queda `activa` en ≥ 3 de 5 activos, el proyecto se cierra (Spec §1.3).
   - Si alguna queda, se hace el segundo cuestionario (D-02, D-03, D-06 a D-09, D-12) y se abren las cuentas de la
     Tanda 2. Su llave entra en el mismo PR donde queda registrada la Puerta 1.
