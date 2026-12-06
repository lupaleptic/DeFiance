// The futures candle feed, from Sentinel's lib/mexc-feed.ts (validation,
// paging, gap checks, 3M / 3D aggregation), lib/gate-feed.ts (the browser path
// of the static edition) and lib/trend-history.ts (completed candles only).
import { INTERVAL_MS, MARKET_REST, marketKlinesUrl, type Timeframe } from "./config";
import { parseKlines, validCandle, type Candle } from "./candles";

// The exchange interval each timeframe is read from, and how many of its
// candles make one Sentinel candle. 3M and 3D are built from 1M and 1D candles,
// aligned to the Unix epoch (UTC).
const NATIVE: Record<Timeframe, [string, number]> = {
  "3m": ["Min1", 3], "5m": ["Min5", 1], "15m": ["Min15", 1], "30m": ["Min30", 1], "1h": ["Min60", 1],
  "4h": ["Hour4", 1], "8h": ["Hour8", 1], "1d": ["Day1", 1], "3d": ["Day1", 3],
};

// Normalize perpetual futures arrays, seconds and 2,000-candle pages once,
// before candles enter Sentinel's strategy.
export async function fetchMexcKlines(input: Parameters<typeof fetch>[0], init?: RequestInit, send: typeof fetch = fetch): Promise<Response> {
  const request = new URL(input instanceof Request ? input.url : input);
  const interval = request.searchParams.get("interval") as Timeframe;
  const symbol = request.pathname.slice("/api/v1/contract/kline/".length);
  const limit = Number(request.searchParams.get("limit") ?? 400);
  if (request.origin !== MARKET_REST || request.pathname !== `/api/v1/contract/kline/${symbol}` ||
      !Object.hasOwn(INTERVAL_MS, interval) || !/^[A-Z0-9]{2,25}_USDT$/.test(symbol) ||
      !Number.isInteger(limit) || limit < 1 || limit > 1000) throw new Error("Invalid futures history request");
  const duration = INTERVAL_MS[interval], [nativeInterval, ratio] = NATIVE[interval];
  const baseDuration = duration / ratio;
  const end = Math.min(Number(request.searchParams.get("endTime") ?? Date.now()), Date.now());
  const start = Number(request.searchParams.get("startTime") ?? Math.max(0, Math.floor(end / duration) * duration - (limit - 1) * duration));
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start % duration || end < start)
    throw new Error("Invalid futures history window");
  const until = Math.min(end, start + limit * duration - 1);
  const rows: unknown[][] = [];
  for (let cursor = start; cursor <= until;) {
    const pageEnd = Math.min(until, cursor + 2000 * baseDuration - 1);
    const url = new URL(`/api/v1/contract/kline/${symbol}`, MARKET_REST);
    url.search = new URLSearchParams({ interval: nativeInterval, start: String(cursor / 1000), end: String(Math.floor(pageEnd / 1000)) }).toString();
    const response = await send(url, init);
    if (!response.ok) return response;
    const body = (await response.json()) as { success?: boolean; code?: number; data?: Record<string, unknown[]> };
    const data = body?.data, fields = ["time", "open", "high", "low", "close"];
    if (body?.success !== true || body.code !== 0 || !data || !Array.isArray(data.time) || data.time.length > 2000 ||
        fields.some((field) => !Array.isArray(data[field]) || data[field].length !== data.time.length))
      throw new Error("Invalid futures history response");
    const page: unknown[][] = data.time.map((_, index) => {
      const values = fields.map((field) => data[field][index]);
      if (values.some((value) => value == null || value === "" || !Number.isFinite(Number(value))))
        throw new Error("Invalid futures candle");
      const [seconds, open, high, low, close] = values.map(Number);
      const openTime = seconds * 1000;
      if (!Number.isSafeInteger(openTime) || openTime < cursor || openTime > pageEnd || openTime % baseDuration ||
          low <= 0 || low > Math.min(open, close) || high < Math.max(open, close))
        throw new Error("Invalid futures candle interval");
      return [openTime, open, high, low, close, data.vol?.[index] ?? 0, openTime + baseDuration - 1];
    }).sort((a, b) => Number(a[0]) - Number(b[0]));
    for (const row of page) {
      if (rows.length && Number(row[0]) !== Number(rows.at(-1)![0]) + baseDuration)
        throw new Error("Missing futures candle interval");
      rows.push(row);
    }
    cursor = pageEnd + 1;
  }
  if (rows.length && Number(rows.at(-1)![0]) !== Math.floor(until / baseDuration) * baseDuration)
    throw new Error("Futures history does not cover the requested window");
  if (ratio === 1) return Response.json(rows);
  const groups = new Map<number, unknown[][]>();
  for (const row of rows) {
    const boundary = Math.floor(Number(row[0]) / duration) * duration;
    const group = groups.get(boundary) ?? [];
    group.push(row);
    groups.set(boundary, group);
  }
  const aggregated: unknown[][] = [];
  for (const [boundary, group] of groups) {
    // A new listing can begin midway through a combined interval.
    if (Number(group[0][0]) !== boundary && aggregated.length === 0) continue;
    const expected = Math.min(ratio, Math.floor((until - boundary) / baseDuration) + 1);
    if (group.length !== expected || group.some((row, i) => Number(row[0]) !== boundary + i * baseDuration))
      throw new Error("Incomplete combined futures candle");
    aggregated.push([boundary, group[0][1], Math.max(...group.map((r) => Number(r[2]))),
      Math.min(...group.map((r) => Number(r[3]))), group.at(-1)![4], 0, boundary + duration - 1]);
  }
  return Response.json(aggregated);
}

// --- Browser path (lib/gate-feed.ts) ---
//
// The futures exchange Sentinel's server uses does not let browsers on other
// sites read its API (no CORS), so the static edition reads public USDT
// perpetual candles from a second exchange that does. This only translates one
// native page request into that exchange's API and answers in the same shape,
// so fetchMexcKlines keeps doing all validation, paging, gap checks and 3m / 3d
// aggregation unchanged.
export const BROWSER_REST = "https://api.gateio.ws";
const INTERVALS: Record<string, string> = {
  Min1: "1m", Min5: "5m", Min15: "15m", Min30: "30m", Min60: "1h", Hour4: "4h", Hour8: "8h", Day1: "1d",
};

type BrowserCandle = { t: number; o: string; h: string; l: string; c: string; v?: number };

/** Answers a native page request (`/api/v1/contract/kline/SYM_USDT?interval&start&end`). */
export const sendViaBrowserExchange: typeof fetch = async (input, init) => {
  const request = new URL(input instanceof Request ? input.url : String(input));
  const contract = request.pathname.split("/").at(-1) ?? "";
  const interval = INTERVALS[request.searchParams.get("interval") ?? ""];
  const start = request.searchParams.get("start"), end = request.searchParams.get("end");
  if (!/^[A-Z0-9]{2,25}_USDT$/.test(contract) || !interval || !start || !end) throw new Error("Invalid futures history request");
  const url = new URL("/api/v4/futures/usdt/candlesticks", BROWSER_REST);
  url.search = new URLSearchParams({ contract, interval, from: start, to: end }).toString();
  const response = await fetch(url, { cache: init?.cache, signal: init?.signal, headers: { Accept: "application/json" } });
  if (!response.ok) return new Response(null, { status: response.status });
  const rows = (await response.json()) as BrowserCandle[];
  if (!Array.isArray(rows)) throw new Error("Invalid futures history response");
  // A contract with no trades in a period may omit it; fetchMexcKlines then
  // rejects the gap instead of inventing a price.
  return Response.json({
    success: true, code: 0,
    data: {
      time: rows.map((r) => r.t), open: rows.map((r) => r.o), high: rows.map((r) => r.h),
      low: rows.map((r) => r.l), close: rows.map((r) => r.c), vol: rows.map((r) => r.v ?? 0),
    },
  });
};

/** Drop-in replacement for fetchMexcKlines that reads from the browser-friendly exchange. */
export const fetchBrowserKlines: typeof fetch = (input, init) => fetchMexcKlines(input, init, sendViaBrowserExchange);

/** The latest 400 candles, open candle included (Sentinel's GET /api/market). */
export async function fetchBrowserMarket(symbol: string, interval: Timeframe, signal?: AbortSignal) {
  const url = marketKlinesUrl(symbol, interval);
  url.searchParams.set("limit", "400");
  const snapshotTime = Date.now();
  const response = await fetchBrowserKlines(url, { cache: "no-store", signal });
  if (!response.ok) throw new Error("The futures market feed is temporarily unavailable.");
  return parseKlines(await response.json(), symbol, interval, snapshotTime, 1);
}

// --- Completed candles only (lib/trend-history.ts) ---
export async function fetchClosedCandles(symbol: string, interval: Timeframe, from: number,
  now: number, initial = false, fetcher: typeof fetch = fetchBrowserKlines): Promise<Candle[]> {
  const duration = INTERVAL_MS[interval], boundary = Math.floor(now / duration) * duration;
  const candles: Candle[] = [];
  let cursor = from;
  for (let page = 0; page < 4 && cursor < boundary; page++) {
    const url = marketKlinesUrl(symbol, interval);
    for (const [key, value] of Object.entries({ startTime: String(cursor), endTime: String(boundary - 1), limit: "1000" })) url.searchParams.set(key, value);
    const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`Market history unavailable (HTTP ${response.status})`);
    const rows: unknown = await response.json();
    if (initial && !candles.length && Array.isArray(rows) && !rows.length) return [];
    if (!Array.isArray(rows) || !rows.length || rows.length > 1000) throw new Error("Incomplete market history");
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 7 || [0, 1, 2, 3, 4, 6].some((i) => row[i] === null || row[i] === "" || row[i] === undefined)) throw new Error("Invalid historical candle");
      const candle: Candle = { openTime: Number(row[0]), closeTime: Number(row[6]), open: Number(row[1]),
        high: Number(row[2]), low: Number(row[3]), close: Number(row[4]), closed: true };
      if (initial && candles.length === 0 && candle.openTime > cursor) cursor = candle.openTime;
      if (!validCandle(candle) || candle.openTime !== cursor || candle.openTime % duration !== 0 ||
        candle.closeTime - candle.openTime !== duration - 1 || candle.closeTime >= boundary) throw new Error("Missing or invalid historical interval");
      candles.push(candle);
      cursor += duration;
    }
  }
  return candles;
}
