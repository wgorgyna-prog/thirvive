# THIRVIVE foundation · Phase 2A
Local synthetic proof for Professional and Universe. Use Node 24.18 and Chrome. Install with `npm ci --legacy-peer-deps`, run `npm run build` and `npm start`. Open http://127.0.0.1:4187/professional/workspace/data in a fresh tab. Use synthetic entries only.

Open Decision Lab, return to invoices, then add an expected invoice of EGP 10,000.25 due on day 40. Switch to Universe and open Decision Lab. Compare the base case with a seven-day delay and optionally include the committed facility. Select for review and switch back. A selection does not approve an action or move money. The command log, scenario and review selection live in the current tab. Only the preferred experience persists beyond the tab.

Run `npm test`, `npm run test:donor`, `npm run test:narration`, `node tests/reconcile.mjs`, `npm run test:browser` and `npm run test:lab`. Set CHROME_PATH if Chrome is installed elsewhere. Set LAB_WEBGL=1 for software WebGL. Run `python verify_fixture.py` from reference/Financial_Tests.
