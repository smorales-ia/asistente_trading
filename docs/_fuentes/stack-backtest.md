# Stack del backtest — `radar/backtest/`

Radar de Oportunidades · decisión del equipo verificada al 13-nov-2026 · v1

Este archivo cubre solo lo necesario para las semanas 1–3 (Puerta 1). El stack del radar está en `stack-radar.md`; la sección **Contrato compartido** es idéntica en ambos y es lo único que los dos equipos deben respetar a la vez.

**Resumen.** Python 3.14 gestionado con `uv`, dentro del monorepo `radar/` (carpeta `backtest/`) para que fixtures, Pine y TypeScript vivan juntos; motor de backtest **propio** (bucle en NumPy sobre velas, ~400 líneas) porque ninguna librería cubre sin parches la financiación por día calendario, el tamaño en pasos con salto, la escalera por drawdown y el límite por clúster; indicadores **propios** que replican la semilla y el suavizado de Pine (RMA); datos gratuitos en Parquet con manifiesto y hash (Stooq, Dukascopy, Binance/Bitstamp); SciPy + NumPy para t-stat y Monte Carlo; vectorbt y quantstats solo como oráculo opcional de verificación. Costo: 0 USD.


## Contrato compartido con el radar (idéntico en `stack-radar.md`)

| Punto de contacto | Acuerdo |
|---|---|
| Ubicación | Monorepo `radar/`: `backtest/` (Python, uv), `packages/radar-core/` (TypeScript), `supabase/`, `pine/`, `apps/dashboard/` |
| Fuente de verdad de las reglas | `backtest/config/params.yaml` + `criteria.yaml` + `instruments.yaml`, congelados con `canonical_hash` y tag `prereg-YYYY-MM-DD`. radar-core y Pine copian; nunca redefinen |
| Indicadores | Implementación propia en los tres (Python, TS, Pine) con las mismas semillas: EMA α=2/(n+1) sembrada con SMA; RSI y ATR con RMA de Wilder (α=1/n) sembrado con SMA; `tr[0]=high-low`; desviación poblacional (ddof=0) en Bollinger. Tolerancia 1e-6 relativa tras el warmup |
| Fixtures | CSV canónico en `backtest/fixtures/`; espejo JSON en `packages/radar-core/fixtures/`; 20 operaciones por estrategia aprobada + serie completa de indicadores por activo y timeframe; columnas fijadas en la sección 7 |
| Alineación de velas | Vela diaria al cierre de sesión del símbolo (17:00 NY para OANDA); `instruments.yaml` guarda `session_close_utc` por activo; el desfase con los índices cash se calibra en demo antes del paper |
| Señal | Booleano (largo / corto / cerrar / ninguna) al cierre de vela; entrada buy-stop en máximo del tramo + 0,1 ATR; stop y objetivo según `params.yaml` |
| Salida del backtest hacia el radar | Tabla `backtests` (una fila por corrida, `params_hash`) y tabla `combinaciones` (decisión final); CSV y curvas en Supabase Storage. Hasta la Puerta 1 basta `results/summary.csv` |
| Versiones compartidas | Python 3.14 + uv 0.13 · Node 26 LTS + pnpm 12 · TypeScript 7.0 · Vitest 5 · Supabase CLI 3.1 · Pine v6 |

## 1. Python y entorno

| Pieza | Elección | Versión verificada (fuente) | Por qué | Descartada y por qué |
|---|---|---|---|---|
| Intérprete | **Python 3.14.x** | 3.14 en estado *bugfix* hasta 2030; 3.13 ya solo *security*; 3.15.0 salió el 2026-10-09 (devguide.python.org, python.org) | Toda la pila (numpy 2.5.4, pandas 3.1.1, scipy 1.18.1, numba 0.68.1, TA-Lib 0.8.3) publica wheels cp314 (PyPI). vectorbt y nautilus exigen `<3.15`, así que 3.15 aún rompe los oráculos | 3.15: demasiado nuevo para vectorbt/nautilus/polars. 3.13: sin binarios nuevos |
| Gestor | **uv** | 0.13.8, 2026-11-12 (PyPI, docs.astral.sh) | Instala el intérprete (`uv python install 3.14`), resuelve, bloquea (`uv.lock`) y corre (`uv run`) en un solo binario; sin conda en WSL | venv+pip: sin lockfile reproducible nativo. conda: pesado, resuelve lento, y nada aquí necesita binarios de conda |

## 2. Motor de backtest

| Candidato | Estado nov-2026 (fuente) | Veredicto |
|---|---|---|
| vectorbt OSS | 1.2.1 (2026-11-11), activo, motor Rust opcional, licencia Apache-2.0 + Commons Clause ("fair-code"). README: órdenes límite, apalancamiento y multiplicadores **solo en PRO** (suscripción vía repo GitHub privado, precio no publicado en FAQ) | Descartado como motor; **se usa como oráculo** en tests |
| backtesting.py | 0.6.6 (2026-07-22), AGPL-3.0 | Descartado: un activo por `Backtest`, sin curva de portafolio ni clúster; sin financiación por día |
| nautilus_trader | 1.231.0 (2026-08-02), py 3.12–3.14 | Descartado: motor event-driven institucional; catálogo de datos, definiciones de instrumento y actores. Semanas de aprendizaje que no hay |
| **Motor propio (NumPy)** | — | **Elegido**. Las reglas son path-dependientes y de portafolio; un bucle explícito es más corto que adaptar un framework, y radar-core (TS) lo copia línea a línea |

Cobertura requisito por requisito (qué hay que escribir a mano en el motor propio vs. qué ofrecería vectorbt):

| Requisito | Motor propio | vectorbt OSS |
|---|---|---|
| Tramo de 1–5 velas, señal al cierre | Vectorizado en pandas (`rolling`, máscaras) | Igual, fuera del motor |
| Buy-stop en máximo + 0,1 ATR, válido 1 vela, llenado `max(nivel, open)` si hay gap | 6 líneas en el bucle | Hay que precalcular el precio de llenado y pasarlo como `price`; la validez de 1 vela se simula a mano |
| Stop / TP, BE a 1R-1,5R, trailing 2 ATR tras 1R | Estado por posición en el bucle | `sl_stop`, `tp_stop`, `sl_trail` existen, pero "BE = entrada + costos + swap acumulado" no |
| Time stop (día 15 sin +1R, día 25 siempre) | Contador por posición | Solo con `from_order_func` (callback Numba) |
| Costos por instrumento + financiación nocional×tasa/365×días calendario, triple miércoles/viernes | Función `funding(pos, fecha)` por día | Solo `fees`/`slippage` por orden; la financiación diaria se escribe en `from_order_func` |
| Pasos discretos y salto si riesgo ∉ [0,7 %, 1,1 %] | `floor()` + `continue` | A mano (`size` precalculado no conoce la equity del día) |
| Escalera por drawdown y "sin entradas el resto del mes" | Lee la equity del portafolio | Solo en `from_order_func` con estado compartido |
| Portafolio: 3 posiciones, 1 por clúster, riesgo abierto ≤ 3 % | Bucle único sobre el calendario unificado de 5 activos | `cash_sharing` + `call_seq`; el clúster se escribe a mano |
| Monte Carlo, ~60 corridas | NumPy; ver §5 y §8 | Trivial en ambos |

Conclusión: con vectorbt se termina escribiendo un callback Numba que es el motor propio pero más difícil de depurar. El motor propio corre en segundos (§8). Test de equivalencia: E2 con stop/TP fijos, sin financiación ni escalera, debe dar los mismos trades en `vectorbt.Portfolio.from_signals(..., sl_stop, tp_stop)`.

## 3. Indicadores

| Pieza | Elección | Versión (fuente) | Por qué | Descartada |
|---|---|---|---|---|
| EMA, RSI, ATR, SMA, stdev | **Implementación propia** (`indicators.py`, ~60 líneas NumPy) | — | Coincidencia bit a bit con Pine y con radar-core; es el contrato del "puente" | pandas-ta 0.4.71b0 (2025-09-14): fija `numba==0.61.2`, incompatible con numpy 2.5/py3.14. `ta` 0.11.0 (2023-11-02): sin mantenimiento. TA-Lib 0.8.3 (2026-10-28): ya trae wheels manylinux cp311–cp315, instala sin compilar en WSL, pero su EMA/RSI siembran distinto a Pine |

**La trampa de Pine.** `ta.ema` usa α = 2/(n+1) y **siembra con la SMA de las primeras n velas**; `ta.rsi` y `ta.atr` usan `ta.rma` (Wilder, α = 1/n), también sembrado con SMA (pineify.app/reference/ta/rma y fuente de `ta.rma` en el manual). `pandas.ewm(span=n, adjust=False)` siembra con el primer valor y `ewm(alpha=1/n)` lo mismo: los valores convergen, pero difieren durante cientos de velas, y un RSI(14) "de pandas" con `ewm(com=13)` no es el de TradingView en las primeras ~150 velas. Además `ta.stdev` es **poblacional** (`biased=true`) y `pandas.std()` usa ddof=1: las bandas de Bollinger salen distintas si no se pasa `ddof=0`. Regla: implementar las cuatro fórmulas con semilla SMA, `tr[0] = high-low`, y testear contra 300 velas exportadas de TradingView con tolerancia 1e-6 relativa.

## 4. Datos gratuitos

| Activo / uso | Fuente | Herramienta (versión) | Formato y límites | Alternativa |
|---|---|---|---|---|
| ^SPX, ^NDX, ^DAX diario (1990s+) | Stooq | `requests` sobre `stooq.com/q/d/l/?s=^spx&i=d` (CSV Date,Open,High,Low,Close,Volume) o `pandas-datareader` 0.11.1 `StooqDailyReader` | Sin clave. Stooq bloqueó descargas automáticas de commodities (issue pandas-datareader #925, 2022) y hay reportes de corte de descargas scripted (issue ml4t #82); los índices siguen. Descargar **una vez**, versionar | yfinance 1.8.0 (2026-11-03; usa `curl_cffi`, 12 releases en 2026 = Yahoo cambia seguido): solo como respaldo manual |
| XAUUSD, EURUSD, USDJPY, XAGUSD, DAX 1h → 4h y diario (2003+) | Dukascopy | **dukascopy-python 6.0.0** (2026-11-08, MIT): `fetch_candles(instrument=I_EUR_USD, interval=1, time_unit=TimeUnit.HOUR, offer_side=OfferSide.BID, version=2)` + `to_dataframe` | Timestamps UTC; `create_session(retries=7)` configurable. Límites no documentados | dukascopy-node 1.51.1 (npm, 2026-10-28): `npx dukascopy-node -i eurusd -from 2005-01-01 -to 2026-11-01 -t h1 -f csv` |
| BTCUSDT, ETHUSDT 4h y 1d (2017-08+) | Binance | ZIPs mensuales `data.binance.vision/data/spot/monthly/klines/BTCUSDT/4h/BTCUSDT-4h-YYYY-MM.zip` + `.CHECKSUM` sha256; sin clave (github.com/binance/binance-public-data) | 12 columnas (open time…ignore); desde 2025-01 timestamps en **microsegundos** | REST `GET /api/v3/klines`, `limit` máx 1000, peso 2, intervalos `4h`/`1d` |
| BTCUSD 2011–2017 (prolongar) | Bitstamp | REST `/api/v2/ohlc/btcusd/?step=14400&limit=1000&start=…` | Sin clave; paginado | — |
| FOMC 2005–2026 | Fed | Scraper: `fomccalendars.htm` (2021–2027) + `fomchistoricalYYYY.htm` por año (p. ej. …/fomchistorical2010.htm) → `events/fomc.csv` | Sin CSV oficial | PDF "fomc-blackout-period-calendar" |
| CPI y NFP 2005–2026 | BLS | `bls.gov/schedule/YEAR/home.htm` (2000–2025, archivado en `archived_sched.htm`) + `schedule/news_release/{cpi,empsit}.htm` (2026–27) + `bls.ics` | Hora 8:30 ET; sin CSV | — |

**Alineación de velas (crítico para el puente).** Dukascopy y Binance alinean a 00:00 UTC; el CFD de OANDA en TradingView cierra el día a las 17:00 NY. Por eso se baja **1h** de Dukascopy y el harness construye 4h y diario con `resample(offset=session_close_utc)`: la alineación es un parámetro de `instruments.yaml`, no un accidente de la fuente. Binance 4h coincide con TradingView.

**Si Dukascopy bloquea descargas masivas:** (1) bajar por meses con pausa de 2–3 s y caché en disco (`data/raw/dukascopy/{inst}/{yyyy-mm}.parquet`), reintentos con backoff; (2) cambiar de cliente (node vs python usan el mismo feed, cambia la huella); (3) exportar a mano desde el "Historical Data Feed" web de Dukascopy (CSV horario, no verificado el límite por exportación); (4) último recurso diario: Stooq `eurusd`, `xauusd`, `usdjpy` (sin 4h). El 4h no tiene otra fuente gratuita seria; si falla todo, el 4h se evalúa solo donde haya datos (BTC/ETH) y se declara en el pre-registro.

## 5. Estadística

| Métrica | Herramienta | Nota |
|---|---|---|
| t-stat de la expectativa | `scipy.stats.ttest_1samp(r_por_trade, 0)` (scipy 1.18.1) | Sobre R netos por operación |
| Monte Carlo DD P95 | `numpy.random.default_rng(seed).permutation` ×1000 sobre la secuencia de R, capital 5.000 y riesgo 1 % | Barajar cambia el DD, no el PF |
| Monte Carlo PF P5 | `rng.choice(r, size=n, replace=True)` ×1000 (bootstrap) | El PF solo varía con remuestreo con reemplazo; documentar ambos en `criteria.yaml` |
| Informe | matplotlib 3.11.2 + Markdown generado | quantstats 0.0.86 (2026-09-27) arrastra yfinance y trabaja sobre retornos, no sobre trades en R; opcional para un tearsheet de la curva de portafolio |

## 6. Reproducibilidad

```
radar/backtest/                      # dentro del monorepo radar/ (ver stack-radar.md)
├─ pyproject.toml · uv.lock · requirements.lock.txt · .pre-commit-config.yaml
├─ config/  params.yaml · criteria.yaml · instruments.yaml · prereg.md
├─ events/  fomc.csv · cpi.csv · nfp.csv            (date_utc,event,source_url)
├─ data/    raw/{stooq,dukascopy,binance}/ · parquet/{asset}_{tf}.parquet · manifest.json
├─ src/radar_bt/
│   ├─ data/     download_stooq.py · download_dukascopy.py · download_binance.py · build_bars.py · events.py
│   ├─ indicators.py · strategies/{e1,e2,e3}.py        (funciones puras DataFrame→señales)
│   ├─ engine/   fills.py · costs.py · sizing.py · simulate.py · portfolio.py
│   ├─ stats.py · montecarlo.py · runs.py · report.py · fixtures.py · hashing.py
├─ tests/   test_indicators_pine.py · test_fills_gap.py · test_costs_funding.py · test_sizing_steps.py · test_e1_hand.py … · fixtures/
├─ results/{run_id}/  trades.csv · equity.csv · metrics.json · params_hash.txt
└─ fixtures/  {estrategia}_{activo}_{tf}_trades.csv · {activo}_{tf}_indicators.csv
                 (fixtures.py escribe además un espejo JSON en ../packages/radar-core/fixtures/)
```

`pyproject.toml` propuesto (versiones = las verificadas hoy; `uv lock` las congela):

```toml
[project]
name = "radar-backtest"   # vive en radar/backtest/
version = "0.1.0"
requires-python = ">=3.14,<3.15"
dependencies = [
  "numpy>=2.5.4", "pandas>=3.1.1", "pyarrow>=26.0.1", "scipy>=1.18.1",
  "pyyaml>=6.0.3", "requests>=2.31", "matplotlib>=3.11.2",
  "dukascopy-python>=6.0.0",
]
[dependency-groups]
dev = ["pytest>=9.2.0", "ruff>=0.17.5", "pre-commit>=4.7.0",
       "vectorbt>=1.2.1", "quantstats>=0.0.86"]   # oráculos, no runtime
[tool.ruff]
line-length = 100
```

Instalación en WSL Ubuntu:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh && source ~/.bashrc
uv python install 3.14
cd radar && uv init backtest --python 3.14 && cd backtest
uv add numpy pandas pyarrow scipy pyyaml requests matplotlib dukascopy-python
uv add --group dev pytest ruff pre-commit vectorbt quantstats
uv lock && uv sync
uv export --format requirements-txt --no-hashes > requirements.lock.txt   # para quien use pip
uv run pre-commit install
uv run pytest -q
# opcional, solo si dukascopy-python falla:  sudo apt install -y nodejs npm && npx dukascopy-node --help
```

Hash de pre-registro y manifiesto de datos:

```python
# hashing.py
import hashlib, json, yaml, pathlib
def canonical_hash(*paths):               # params.yaml + criteria.yaml + instruments.yaml
    blob = json.dumps([yaml.safe_load(pathlib.Path(p).read_text()) for p in paths],
                      sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(blob).hexdigest()
def file_sha256(p, chunk=1 << 20):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(chunk), b""): h.update(b)
    return h.hexdigest()
```

`data/manifest.json`: por archivo `{path, source_url, downloaded_at_utc, rows, first_ts, last_ts, sha256}`; un test (`test_manifest.py`) falla si el hash en disco cambia. El pre-registro es un commit etiquetado `git tag prereg-2026-11-XX` cuyo mensaje incluye `canonical_hash`, y la fila en `backtests.params_hash`. Semillas fijas (`seed: 20261113` en `params.yaml`). Pre-commit: `ruff check`, `ruff format`, `pytest -x` en hooks locales. Tests con `pytest` 9.2.0 y fixtures `conftest.py` que cargan 300 velas congeladas en `tests/fixtures/` (nunca la red).

## 7. Puente con radar-core (TypeScript) y Pine

Fixtures canónicos en **CSV UTF-8, coma, punto decimal, timestamps ISO-8601 UTC** (`2026-03-04T21:00:00Z`) en `backtest/fixtures/`. El mismo script `fixtures.py` escribe un **espejo JSON** (un objeto por operación, mismas columnas como claves) en `packages/radar-core/fixtures/{estrategia}/`: Vitest importa el JSON directamente, sin dependencia de parseo. Si CSV y JSON difieren, manda el CSV. Pine se compara con script; Parquet solo para el harness.

`{activo}_{tf}_indicators.csv` (toda la serie): `ts_utc, open, high, low, close, volume, ema20, ema50, ema200, rsi14, atr14, bb_mid, bb_up, bb_lo, warmup` (`warmup=1` en las primeras 10×200 velas, excluidas de la comparación).

`{estrategia}_{activo}_{tf}_trades.csv` (20 operaciones): `trade_id, side, signal_ts, tramo_len, tramo_high, tramo_low, ema20, ema50, ema200, rsi14, atr14, entry_level, stop_level, tp_level, fill_ts, fill_price, gap_fill, exit_ts, exit_price, exit_reason {stop,tp,be,trail,t15,t25,ema50,veto}, days_held, steps, risk_pct, cost_spread_r, cost_funding_r, r_gross, r_net, params_hash`.

Exportar los intermedios de Pine: indicador v6 que hace `plot()` de EMA20/50/200, RSI, ATR, `tramo_high/low` y la señal (0/±1), luego menú del gráfico → *Export chart data…* (CSV con `time` en UTC y una columna por `plot`, en planes pagos; verificar en el plan elegido). Alternativa sin exportar: `log.info()` por vela y copiar desde Pine Logs. Comparación: `pytest tests/test_pine_parity.py --pine fixtures/pine_export.csv` con tolerancia 1e-6 relativa en indicadores y coincidencia exacta de señal ≥ 90 % (criterio del plan).

## 8. Costo y tiempos

Costo en dinero: **0 USD** (todas las fuentes y librerías son gratuitas; TA-Lib y vectorbt PRO no se necesitan). Tiempo de cómputo en un portátil (una vela ≈ 20 µs en bucle NumPy; indicadores vectorizados):

| Tarea | Volumen | Estimación |
|---|---|---|
| Descarga inicial | 9 activos, 1h 2003–2026 ≈ 140k velas/activo + ZIPs Binance | 30–90 min (limitado por Dukascopy, no por CPU) |
| Una corrida diaria (5 activos × ~5.600 velas) | 28k velas | < 1 s |
| Una corrida 4h (5 activos × ~37k velas) | 185k velas | 3–5 s |
| Matriz completa (~60 corridas + robustez) | — | < 10 min |
| Monte Carlo 1.000 × 300 trades × 2 métodos | — | < 2 s por estrategia |
| Suite pytest | — | < 30 s |

Tiempo humano a 2 h/día: semana 1 completa para datos + motor + tests (es el cuello de botella, no la CPU).

## Verificado / No verificado

**Verificado hoy (13-nov-2026) en fuente oficial:** versiones y fechas de todos los paquetes (API JSON de PyPI); wheels manylinux cp311–cp315 de TA-Lib 0.8.3; estado de Python 3.13/3.14/3.15 (devguide, python.org); README y licencia de vectorbt 1.2.1 y límites de OSS vs PRO (PyPI, vectorbt.pro/faq); API de dukascopy-python 6.0.0 (README en PyPI); dukascopy-node 1.51.1 (registro npm); endpoint `/api/v3/klines` (límite 1000, intervalos, columnas) y data.binance.vision (patrón de URL, CHECKSUM, microsegundos desde 2025); páginas del Fed y BLS (cobertura de años y ausencia de CSV); pandas 3 (str dtype, Copy-on-Write); que `ta.rma` es α = 1/n y base de `ta.rsi`; comando de instalación de uv.

**No verificado (el proxy del entorno bloqueó las descargas directas):** que `stooq.com/q/d/l/?s=^spx&i=d` siga sirviendo CSV y su tope diario; límites reales de Dukascopy por IP; nombre exacto de las constantes `I_XAU_USD`/`TimeUnit.DAY` en dukascopy-python; soporte `h4`/`csv` en el CLI de dukascopy-node (la wiki solo muestra `m1`/`json`); paginación de Bitstamp (`step=14400`); semilla SMA de `ta.ema`/`ta.atr` y `biased=true` de `ta.stdev` (conocimiento del manual de Pine, no refetcheado); que *Export chart data* incluya los `plot()` en el plan que se compre; precio de vectorbt PRO; el bloqueo de BLS a user-agents no navegador; alineación 17:00 NY de OANDA en TradingView (se calibra en demo, como ya dice el plan).

## Fuentes

- PyPI JSON: https://pypi.org/pypi/vectorbt/json · https://pypi.org/pypi/backtesting/json · https://pypi.org/pypi/nautilus_trader/json · https://pypi.org/pypi/pandas-ta/json · https://pypi.org/pypi/ta/json · https://pypi.org/pypi/TA-Lib/json · https://pypi.org/pypi/yfinance/json · https://pypi.org/pypi/dukascopy-python/json · https://pypi.org/pypi/pandas-datareader/json · https://pypi.org/pypi/uv/json · https://pypi.org/pypi/numba/json · https://pypi.org/pypi/quantstats/json
- Python: https://devguide.python.org/versions/ · https://www.python.org/downloads/release/python-3149/ · https://www.python.org/downloads/release/python-3152/
- uv: https://docs.astral.sh/uv/getting-started/installation/
- pandas 3: https://pandas.pydata.org/community/blog/pandas-3.0.html
- vectorbt PRO: https://vectorbt.pro/faq
- Binance: https://developers.binance.com/legacy-docs/binance-spot-api-docs/rest-api/market-data-endpoints · https://github.com/binance/binance-public-data/
- dukascopy-node: https://www.github.com/Leo4815162342/dukascopy-node/wiki/Downloading-data-with-CLI · https://www.github.com/Leo4815162342/dukascopy-node/wiki/Information-on-empty-responses · https://registry.npmjs.org/dukascopy-node
- Stooq: https://pandas-datareader.readthedocs.io/en/latest/readers/stooq.html · https://github.com/pydata/pandas-datareader/issues/925 · https://github.com/stefan-jansen/machine-learning-for-trading/issues/82
- Fed: https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm · https://federalreserve.gov/monetarypolicy/fomc_historical.htm
- BLS: https://www.bls.gov/schedule/news_release/empsit.htm · https://www.bls.gov/bls/archived_sched.htm
- Pine RMA: https://pineify.app/pine-script/reference/ta/rma
