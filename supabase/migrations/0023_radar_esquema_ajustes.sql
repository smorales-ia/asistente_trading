-- 0023_radar_esquema_ajustes · ajustes del esquema del radar (RF-20 · Tanda 3 · Spec §4.6 «Activos» y Bloque 1 ·
-- §6.2 `activos` · §6.3 `parametros` y `notas_journal`). Solo la diferencia con lo que ya está en 0001…0022:
--   1. `notas_journal` cuelga de una sola cosa: un `check` exige exactamente uno de `posicion_id` y `senal_id` (RF-20 · P2).
--   2. `activos` suma las columnas espejo que faltaban: `clase`, `stop_tope_pct`, `paso_unidad` y la unidad de
--      `spread_costo` (`spread_costo_unidad`: pt, usd, pips o pct, como `costo_por_operacion.unidad` de
--      instruments.yaml). Todas admiten nulo: las llena `pnpm backtest subir`, no esta migración (RF-23 · P8).
--   3. `instrumento_vivo` y `broker` de los tres activos que operan en vivo: oro y EUR/USD en OANDA, BTC en BINANCE.
--   4. La versión 1 de `parametros`: copia exacta de params.yaml en JSON (la ata la prueba de igualdad
--      packages/backtest/src/parametros-v1.test.ts), vigente y sin emergencia. Se inserta solo si la tabla está vacía:
--      con una versión ya publicada, el índice `parametros_una_vigente` (0022) la rechazaría (RF-25 · P3).
-- Sin tablas, políticas, permisos ni funciones nuevas. `emergencia` ya existe (0022) y no se toca.

-- ── 1. notas_journal: exactamente un dueño ──
alter table public.notas_journal
  add constraint notas_journal_un_dueno check (num_nonnulls(posicion_id, senal_id) = 1);

comment on constraint notas_journal_un_dueno on public.notas_journal is
  'Una nota cuelga de una señal o de una posición, nunca de las dos ni de ninguna (Spec §6.3 · §4.6 RF-20 · P2).';

-- ── 2. activos: columnas espejo de instruments.yaml ──
alter table public.activos
  add column clase text,
  add column stop_tope_pct numeric,
  add column paso_unidad text,
  add column spread_costo_unidad text;

comment on column public.activos.clase is 'Clase del activo (indice, oro, forex, cripto, plata). Espejo de instruments.yaml; lo copia pnpm backtest subir.';
comment on column public.activos.stop_tope_pct is 'Tope del stop en % del precio (RN-07); null = sin tope. Espejo de instruments.yaml.';
comment on column public.activos.paso_unidad is 'Unidad del paso (USD/pt, oz, lote, BTC…). Espejo de instruments.yaml.';
comment on column public.activos.spread_costo_unidad is 'Unidad de spread_costo (pt, usd, pips, pct): costo_por_operacion.unidad de instruments.yaml (RN-15).';

-- ── 3. activos: instrumento y broker de los que operan en vivo (§4.6 «Activos») ──
update public.activos a
   set instrumento_vivo = v.instrumento_vivo,
       broker = v.broker
  from (values
    ('xauusd', 'XAUUSD', 'OANDA'),
    ('eurusd', 'EURUSD', 'OANDA'),
    ('btcusdt', 'BTCUSDT', 'BINANCE')
  ) as v (id, instrumento_vivo, broker)
 where a.id = v.id;

-- ── 4. parametros: versión 1 = copia exacta de params.yaml (§6.3 · §4.6 RF-25 · P3) ──
insert into public.parametros (version, contenido, motivo, vigente, emergencia, creado_por)
select 1, $params_v1$
{
  "capital": {"base_usd": 5000, "minimo_usd": 3000},
  "riesgo": {
    "por_operacion_pct": 1,
    "escalera": [
      {"dd_desde_pct": 0, "dd_hasta_pct": 4, "riesgo_pct": 1},
      {"dd_desde_pct": 4, "dd_hasta_pct": 6, "riesgo_pct": 0.75},
      {"dd_desde_pct": 6, "dd_hasta_pct": 8, "riesgo_pct": 0.5, "sin_entradas_resto_mes": true},
      {"dd_desde_pct": 8, "dd_hasta_pct": 10, "riesgo_pct": 0.5, "sin_entradas_resto_mes": true},
      {"dd_desde_pct": 10, "riesgo_pct": 0, "revision": true}
    ],
    "subir_escalon_operaciones_min": 5,
    "racha": {"perdidas_reduccion": 3, "riesgo_reducido_pct": 0.5, "ganancias_para_volver": 2, "perdidas_pausa": 5, "pausa_dias": 7},
    "rango_ejecutable_pct": [0.7, 1.1],
    "margen_max_capital_libre_pct": 25
  },
  "topes": {"entradas_por_dia": 2, "entradas_por_semana": 4, "semana_perdida_max_pct": -3},
  "portafolio": {
    "max_posiciones": 3,
    "max_por_cluster": 1,
    "riesgo_abierto_max_pct": 3,
    "riesgo_neto_usd_max_pct": 2,
    "margen_usado_max_pct": 30,
    "nocional_max_x": 3,
    "clusters": {"risk_on": ["spx", "ndx", "btcusdt"]},
    "anti_usd_largos": ["eurusd", "xauusd", "spx", "ndx", "btcusdt"]
  },
  "entrada": {"offset_atr": 0.1},
  "stop": {"atr_periodo": 14, "atr_mult": 1.5},
  "objetivo": {"r": 2, "e3_min_r": 1},
  "gestion": {"variantes": ["sin_be", "be_1r", "be_1_5r", "trailing_2atr_tras_1r"]},
  "robustez": {
    "variantes": [
      {"ruta": "stop.atr_mult", "valor": 1.2},
      {"ruta": "stop.atr_mult", "valor": 1.8},
      {"ruta": "stop.atr_periodo", "valor": 12},
      {"ruta": "stop.atr_periodo", "valor": 16},
      {"ruta": "objetivo.r", "valor": 2.4},
      {"ruta": "e3.sin_tendencia_atr", "valor": 1.2}
    ]
  },
  "salidas": {"dia_sin_1r": 15, "dia_max": 25},
  "fin_de_semana": {"riesgo_max_pct": 2},
  "veto_macro": {"horas_previas": 24, "eventos": ["fomc", "cpi", "nfp"], "variantes": [true, false]},
  "e1": {"ema": [20, 50, 200], "rsi_periodo": 14, "rsi_largo": [40, 55], "rsi_corto": [45, 60], "tramo_max_velas": 5, "extension_atr": 1},
  "e2": {"ema_tendencia": 200, "ruptura_velas": {"1d": 20, "4h": 120}, "expansion_atr": 1.2, "sesion_4h_utc": ["07:00", "21:00"]},
  "e3": {
    "ema": [50, 200],
    "rsi_periodo": 14,
    "bollinger": {"periodo": 20, "desvios": 2},
    "rsi_sobreventa": 30,
    "rsi_sobrecompra": 70,
    "sin_tendencia_atr": 1,
    "pendiente_ema50_velas": 10,
    "pendiente_ema50_atr": 0.5,
    "salida_velas": 15
  },
  "e4": {"ema": [50, 200], "pausa_min_velas": 3, "pausa_max_velas": 6, "pausa_rango_atr": 1},
  "e5": {"ventana_velas": {"1d": 252, "4h": 1512}},
  "periodos": {
    "diseno": ["2005-01-01", "2018-12-31"],
    "diseno_btc": ["2017-01-01", "2021-12-31"],
    "prueba": ["2019-01-01", "2026-11-01"]
  },
  "estadistica": {"semilla": 20261113, "remuestreos": 1000}
}
$params_v1$::jsonb,
       'Versión 1: copia exacta de params.yaml, cargada por la migración 0023 (Spec §6.3).',
       true,
       false,
       'migracion_0023'
where not exists (select 1 from public.parametros);

-- La próxima versión que publique nueva_version_parametros() es la 2 (o la que siga a la última, si ya había filas).
select setval(
  'public.parametros_version_seq',
  greatest((select max(p.version) from public.parametros p), (select s.last_value from public.parametros_version_seq s))
);
