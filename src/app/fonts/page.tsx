import type { Metadata } from "next";
import Link from "next/link";
import { fontOptions } from "@/lib/fonts";

export const metadata: Metadata = { title: "Fonts" };

export default function FontsPage() {
  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      <section className="px-1 pb-12 pt-16 sm:px-6 sm:pt-24">
        <h1 className="text-4xl font-light uppercase tracking-wide sm:text-6xl">Five fonts for DeFiance</h1>
        <p className="mt-4 max-w-3xl text-lg font-light text-muted">
          Each one is set on real DeFiance pieces below. Use &ldquo;Try on project page&rdquo; to see it across the whole page; the
          choice stays while you click around, and you can switch back at the bottom of the screen.
        </p>
      </section>

      <div className="space-y-6">
        {fontOptions.map((f, i) => (
          <section key={f.id} className="border border-line" style={{ fontFamily: `var(${f.cssVar}), system-ui, sans-serif` }}>
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-5 sm:px-8">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="text-sm text-faint">{i + 1}</span>
                <h2 className="text-3xl font-light">{f.name}</h2>
                <span className={`rounded-full px-3 py-0.5 text-xs ${i === 0 ? "bg-[#9b8cff]/15 text-[#b3a8ff]" : "bg-chip text-muted"}`}>
                  {f.pitch}
                </span>
              </div>
              <Link
                href={`/projects/aurora-finance/?font=${f.id}`}
                className="rounded-md bg-ink px-5 py-2 text-sm text-bg hover:bg-ink/90"
              >
                Try on project page
              </Link>
            </header>

            <div className="grid grid-cols-1 gap-px bg-line lg:grid-cols-12">
              {/* Headline + numbers */}
              <div className="min-w-0 bg-bg p-6 sm:p-8 lg:col-span-5">
                <div className="text-2xl font-light uppercase tracking-wide sm:text-[2.1rem]">Pulse score</div>
                <div className="mt-4 flex items-end justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold">Reviews</div>
                    <div className="mt-1 text-3xl font-light">57</div>
                  </div>
                  <div className="text-[clamp(6rem,10vw,9rem)] font-extralight leading-none tracking-tighter">7.4</div>
                </div>
                <div className="mt-6 text-[clamp(2.5rem,4.6vw,4.5rem)] font-light leading-none tracking-tight text-down">DOWNTREND</div>
              </div>

              {/* Announcement + body */}
              <div className="min-w-0 bg-bg p-6 sm:p-8 lg:col-span-7">
                <p className="text-[clamp(1.5rem,2.4vw,2.2rem)] font-light leading-[1.18] tracking-[-0.01em]">
                  <span className="text-[#9b8cff]">Aurora is live on Base.</span> The new contract address is awaiting community
                  verification.
                </p>
                <div className="mt-3 flex flex-wrap gap-x-8 text-[13px] text-ink/80">
                  <span>01 / 12 / 26</span>
                  <span>Via (Telegram)</span>
                  <span>Source ↗</span>
                </div>
                <p className="mt-8 max-w-2xl text-[15px] leading-relaxed text-ink/85">
                  Lending markets are healthy and audited, but v3 has slipped twice and the Base deployment is still unverified.
                  Watch the December unlock: 18.5M AUR, 1.85% of supply.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
                  <span className="rounded bg-chip px-3 py-1 text-xs">DeFi · Lending</span>
                  <span className="rounded-full border border-up/30 bg-up/10 px-2.5 py-0.5 text-[11px] text-up">✓ Verified by 38</span>
                  <span className="text-muted">$412M · 48,212 holders · +4.2M AUR to exchanges</span>
                </div>
              </div>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-4 text-sm text-muted sm:px-8">
              <span className="max-w-3xl">{f.feel}</span>
              <span className="whitespace-nowrap text-xs text-faint">Lightest weight {f.lightest} · free (Google Fonts)</span>
            </footer>
          </section>
        ))}
      </div>
    </main>
  );
}
