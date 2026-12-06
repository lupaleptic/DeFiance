#!/usr/bin/env node
/**
 * One-off probe: which free (or keyed) chain data sources answer from GitHub
 * Actions, and what their responses look like. Prints shapes, never secrets.
 */
const KEY = process.env.NODEREAL_API_KEY ?? "";
const show = (label, v) => console.log(`\n### ${label}\n${typeof v === "string" ? v : JSON.stringify(v, null, 1)}`.slice(0, 1800));

async function call(label, url, body) {
  try {
    const res = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", accept: "application/json", "user-agent": "DeFiance data collector" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text.slice(0, 300);
    }
    show(`${label} → HTTP ${res.status}`, data);
    return data;
  } catch (e) {
    show(`${label} → FAILED`, `${e.name}: ${e.cause?.code ?? e.message}`);
    return null;
  }
}
const rpc = (method, params) => ({ jsonrpc: "2.0", id: 1, method, params });

console.log(`NODEREAL_API_KEY present: ${KEY ? `yes (${KEY.length} chars)` : "NO"}`);
if (KEY) {
  const nr = `https://bsc-mainnet.nodereal.io/v1/${KEY}`;
  const head = await call("NodeReal eth_blockNumber", nr, rpc("eth_blockNumber", []));
  const latest = head?.result ? parseInt(head.result, 16) : null;
  if (latest) {
    await call("NodeReal nr_getAssetTransfers (external, last 1200 blocks)", nr, rpc("nr_getAssetTransfers", [{ category: ["external"], fromBlock: `0x${(latest - 1200).toString(16)}`, toBlock: `0x${latest.toString(16)}`, order: "desc", excludeZeroValue: true, maxCount: "0x14" }]));
    await call("NodeReal eth_getBalance Binance hot wallet 6", nr, rpc("eth_getBalance", ["0x8894E0a0c962CB723c1976a4421c95949bE2D4E3", "latest"]));
    await call("NodeReal nr_getTokenHolderCount WBNB", nr, rpc("nr_getTokenHolderCount", ["0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c"]));
  }
}
await call("BSC public RPC eth_blockNumber", "https://bsc-dataseed.bnbchain.org", rpc("eth_blockNumber", []));

await call("Stellar Expert XLM asset", "https://api.stellar.expert/explorer/public/asset/XLM");
await call("Stellar Expert ledger stats", "https://api.stellar.expert/explorer/public/ledger/ledger-stats");
await call("Horizon payments (desc, 3)", "https://horizon.stellar.org/payments?order=desc&limit=3");

await call("Koios tip", "https://api.koios.rest/api/v1/tip");
await call("Koios totals", "https://api.koios.rest/api/v1/totals?limit=1");

await call("NearBlocks stats", "https://api.nearblocks.io/v1/stats");
await call("NEAR RPC status", "https://rpc.mainnet.near.org", rpc("status", []));

await call("Solana getLargestAccounts", "https://api.mainnet-beta.solana.com", rpc("getLargestAccounts", [{ filter: "circulating" }]));
await call("Solana getSupply", "https://api.mainnet-beta.solana.com", rpc("getSupply", [{ excludeNonCirculatingAccountsList: true }]));

await call("Blockchair litecoin stats", "https://api.blockchair.com/litecoin/stats");
await call("Blockchair dogecoin stats", "https://api.blockchair.com/dogecoin/stats");
await call("Sei Blockscout (seitrace) stats", "https://seitrace.com/pacific-1/gateway/api/v1/stats");
