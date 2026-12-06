import { projects } from "../../src/lib/mock-data";
const out: Record<string, unknown> = {};
for (const p of projects) out[p.slug] = { asOf: p.asOf, prices: p.prices.map((x) => [Date.parse(x.t), +x.p.toPrecision(6)]) };
process.stdout.write(JSON.stringify(out));
