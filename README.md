# BTC Scalp Bot

This bot trades cbBTC/USDC on 1-minute bars using a dip-bounce mean reversion strategy.

### Strategy Summary
- **Trend Following:** Uses SMA(60) to ensure it only buys when the medium-term trend is rising.
- **Dip Buying:** Enters when the price dips at least 40 bps below the 60-bar high.
- **Exit Logic:** Takes profit at +55 bps, stops loss at -100 bps, or exits if the SMA(60) starts falling.
- **Order Sizing:** Executes trades in $100 chunks to manage liquidity and impact.

---
make.fun referral code 9w5z28cm
