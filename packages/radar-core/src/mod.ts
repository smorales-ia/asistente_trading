// Punto de entrada de radar-core (Spec §2.5). Solo imports relativos con extensión .ts (RT-01): lo revisa
// `deno check packages/radar-core/src/mod.ts` y lo importan el backtest, las Edge Functions y el dashboard.
export { atr, bollinger, ema, rma, rsi, sma } from './indicadores/indicadores.ts'
export type { Bandas } from './indicadores/indicadores.ts'
export { canonicalHash, canonicalJson } from './hash/canonical.ts'
