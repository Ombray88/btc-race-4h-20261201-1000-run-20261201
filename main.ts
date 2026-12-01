import { runBars, BarsState } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const BUY_CHUNK_USDC = 100_000_000n; // 100 USDC in micro-USDC

// Strategy parameters (to be tuned if needed)
let dip_bps = 10n;
let tp_bps = 20n;
let sl_bps = 200n;
let sma_window = 10;

let closes: bigint[] = [];
let entryClose: bigint | null = null;

await runBars({
  onBatch(state: BarsState, batch: any): any[] {
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (!bar) return [];

    const close = BigInt(bar.c);
    closes.push(close);
    if (closes.length > sma_window + 1) {
      closes.shift();
    }

    if (closes.length < sma_window) return [];

    const last_sma_window = closes.slice(-sma_window);
    const currentSMA = last_sma_window.reduce((a, b) => a + b, 0n) / BigInt(sma_window);

    let prevSMA: bigint | null = null;
    if (closes.length > sma_window) {
      const prev_sma_window = closes.slice(-sma_window - 1, -1);
      prevSMA = prev_sma_window.reduce((a, b) => a + b, 0n) / BigInt(sma_window);
    }

    const high_sma_window = last_sma_window.reduce((a, b) => (a > b ? a : b), 0n);

    const pos = state.positions.get(SYMBOL);
    const isLong = pos && pos.qty > 0n;

    const orders: any[] = [];

    if (!isLong) {
      if (
        prevSMA !== null &&
        close * 10000n <= high_sma_window * (10000n - dip_bps) &&
        currentSMA > prevSMA
      ) {
        let cash = state.cash;
        // 4 bps fee = 0.0004
        const cost_per_chunk = BUY_CHUNK_USDC * 10005n / 10000n; 
        for (let i = 0; i < 16; i++) {
          if (cash < cost_per_chunk) break;
          orders.push({
            side: 'buy',
            symbol: SYMBOL,
            notional_quote_units: BUY_CHUNK_USDC,
            max_slippage_bps: 100,
          });
          cash -= cost_per_chunk;
        }
        if (orders.length > 0) {
          entryClose = close;
          console.error(`BUY ${orders.length} chunks at ${close}`);
        }
      }
    } else if (entryClose !== null) {
      const isTP = close * 10000n >= entryClose * (10000n + tp_bps);
      const isSL = close * 10000n <= entryClose * (10000n - sl_bps);
      const isFalling = prevSMA !== null && currentSMA < prevSMA;

      if (isTP || isSL || isFalling) {
        const totalQty = pos.qty;
        const chunkQty = totalQty / 10n;
        let remaining = totalQty;
        for (let i = 0; i < 9; i++) {
          if (chunkQty > 0n) {
            orders.push({
              side: 'sell',
              symbol: SYMBOL,
              qty: chunkQty,
              max_slippage_bps: 100,
            });
            remaining -= chunkQty;
          }
        }
        if (remaining > 0n) {
          orders.push({
            side: 'sell',
            symbol: SYMBOL,
            qty: remaining,
            max_slippage_bps: 100,
          });
        }
        entryClose = null;
        console.error(`SELL ${orders.length} chunks at ${close} (TP=${isTP} SL=${isSL} Falling=${isFalling})`);
      }
    }

    return orders;
  },
});
