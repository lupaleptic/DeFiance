import Link from "next/link";
import { getProjects } from "@/lib/projects";
import { compact, usd } from "@/lib/format";
import { Arrow, SectionTitle } from "@/components/ui";

export default async function Home() {
  const projects = await getProjects();
  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      <section className="px-1 pb-16 pt-16 sm:px-6 sm:pt-24">
        <h1 className="max-w-4xl text-4xl font-light uppercase leading-tight tracking-wide sm:text-6xl">
          Every address verified by real people.
        </h1>
        <p className="mt-4 text-lg font-light text-muted sm:text-2xl">Every approval on the record.</p>
      </section>

      <SectionTitle>Projects</SectionTitle>
      <ul className="divide-y divide-line border border-line bg-panel">
        {projects.map((p) => {
          const verified = p.contracts.filter((c) => c.verification.status === "verified").length;
          const up = p.market.change24h >= 0;
          return (
            <li key={p.slug}>
              <Link
                href={`/projects/${p.slug}`}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-5 px-6 py-5 hover:bg-chip/50 md:grid-cols-[auto_1.5fr_1fr_1fr_1fr_auto]"
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full text-xs text-white"
                  style={{ background: `linear-gradient(135deg, ${p.logoGradient[0]}, ${p.logoGradient[1]})` }}
                  aria-hidden
                >
                  {p.ticker}
                </span>
                <span>
                  <span className="block text-lg font-light uppercase tracking-wide">{p.name}</span>
                  <span className="text-xs text-muted">{p.category}</span>
                </span>
                <span className="hidden text-sm md:block">
                  <span className="block text-xs text-muted">Price</span>
                  {usd(p.market.price)}{" "}
                  <span className={up ? "text-up" : "text-down"}>
                    {Math.abs(p.market.change24h).toFixed(1)}% <Arrow up={up} />
                  </span>
                </span>
                <span className="hidden text-sm md:block">
                  <span className="block text-xs text-muted">Market cap</span>${compact(p.market.marketCap)}
                </span>
                <span className="hidden text-sm md:block">
                  <span className="block text-xs text-muted">Verified addresses</span>
                  {verified} / {p.contracts.length}
                </span>
                <span className="text-right">
                  <span className="block text-xs text-muted">Pulse</span>
                  <span className="text-3xl font-extralight">{p.pulse.score.toFixed(1)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
