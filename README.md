# VINTAGE
Solana Classic on a 1985 terminal. Independent: not run by YokaiCapital, Solana Classic or Solana.

- `public/` the screen (a character grid drawn on canvas, sent through a WebGL picture tube)
- `api/board` prices, Classic ledger coins and bridge state
- `api/watch` trending, SOLC-priced coins on Solana and copy watch
- `api/trades?mint=` finalized trades from the Classic AMM

Charts, trades and holders on Solana are read by the browser from DexScreener and GeckoTerminal.
Optional setting: `SOLANA_RPC_URL`, used for the amount of SOLC locked in the bridge.
