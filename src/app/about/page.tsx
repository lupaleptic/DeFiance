import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUEST_NAME } from "@/lib/me";
import { SpecialSquadDisclosure, ValidationDisclosure } from "@/lib/disclosure";

export const metadata: Metadata = { title: "About" };

const ranks = [
  {
    n: "01",
    name: "Rank 1",
    body: "Validates official social channels and contract addresses on every chain. Submissions are blind and independent, and automated checks compare them with independent sources.",
  },
  {
    n: "02",
    name: "Rank 2",
    body: "Also writes Pulse Reports. Reports are weighted by the author's track record, not by likes, and authors disclose whether they hold the token.",
  },
  {
    n: "03",
    name: "Rank 3",
    body: "Also lists projects, which the community then validates within a time window. Reviews delisting requests and decides to keep or delist. Approving a project that later turns out to be a scam costs reputation.",
  },
];

export default function About() {
  if (GUEST_NAME) notFound();
  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      <section className="px-1 pt-16 sm:px-6 sm:pt-24">
        <h1 className="max-w-4xl text-4xl font-light uppercase leading-tight tracking-wide sm:text-6xl">
          Secured by people
        </h1>
        <p className="mt-6 max-w-3xl text-lg font-light leading-relaxed text-muted">
          Software does the checking, people confirm it, and every approval is
          on the record. Nobody gains power without a track record, and anybody
          who approves a scam loses some.
        </p>
        <p className="mt-4 max-w-3xl text-lg font-light leading-relaxed text-muted">
          Everyone here is a DeFiant, shown only by number. No names. DeFiants
          are ranked: everyone starts at Rank 1 and moves up with a track
          record.
        </p>
      </section>
      <section className="mt-12 grid gap-6 px-1 sm:px-6 lg:grid-cols-2">
        <div
          id="special-squad"
          className="scroll-mt-8 border border-line bg-panel p-6"
        >
          <h2 className="text-2xl font-light uppercase tracking-wide">
            The Special Squad
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink/80">
            <SpecialSquadDisclosure />
          </div>
        </div>
        <div
          id="validation"
          className="scroll-mt-8 border border-line bg-panel p-6"
        >
          <h2 className="text-2xl font-light uppercase tracking-wide">
            What Validated means
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink/80">
            <ValidationDisclosure />
          </div>
          <p className="mt-4 text-xs text-faint">
            Full details in the{" "}
            <Link
              href="/terms"
              className="underline underline-offset-4 hover:text-ink"
            >
              terms and conditions
            </Link>
            .
          </p>
        </div>
      </section>
      <section className="mt-16 grid gap-6 lg:grid-cols-3">
        {ranks.map((t) => (
          <div key={t.n} className="border border-line bg-panel p-6">
            <div className="text-6xl font-extralight text-faint">{t.n}</div>
            <h2 className="mt-6 text-2xl font-light uppercase tracking-wide">
              {t.name}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/80">{t.body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
