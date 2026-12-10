import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUEST_NAME } from "@/lib/me";
import { SpecialSquadDisclosure, ValidationDisclosure } from "@/lib/disclosure";
import { DemoScene, type DemoKind } from "@/components/motion/demo-scene";
import { LineArt, type LineArtKind } from "@/components/motion/line-art";

export const metadata: Metadata = {
  title: "About",
  description:
    "DeFiance puts crypto projects in one place and has its members check what matters most: the contract addresses and the official accounts.",
};

const problems = [
  {
    title: "Fake addresses",
    body: "Copycat tokens use the same name and logo. One wrong contract address and the money is gone.",
  },
  {
    title: "Impersonators",
    body: "Cloned accounts post fake airdrops and phishing links that look official.",
  },
  {
    title: "Noise",
    body: "News, unlocks, events and warnings are spread over a dozen sites, and the warnings arrive last.",
  },
];

const steps: { n: string; title: string; body: string; demo: DemoKind }[] = [
  {
    n: "01",
    title: "Validate",
    body: "DeFiants find a project's contract address and official accounts on their own, and enter them blind. Software reads each address on its own blockchain and compares independent sources. Only when they agree does it show as Validated.",
    demo: "validate",
  },
  {
    n: "02",
    title: "Flag a risk",
    body: "Seen a wallet dumping, an exchange pausing withdrawals, or a fake site? Pick the project and the kind of risk, and post the link or write it up with evidence. The AI team, our admins, checks the sources before anything is shown.",
    demo: "flag",
  },
  {
    n: "03",
    title: "Stay ahead",
    body: "Verified flags join the alerts we find in public news, on-chain trackers and exchange notices. Each one says possible until it is confirmed, links its source, and carries the number of the DeFiant behind it.",
    demo: "alerts",
  },
  {
    n: "04",
    title: "Weigh in",
    body: "Pulse Reports are short, scored reads on a project, with the author's holdings disclosed. Reports are weighted by track record, not likes, and DeFiants vote for the best one.",
    demo: "report",
  },
];

const pageParts: { title: string; body: string; art: LineArtKind }[] = [
  { title: "Validated addresses", body: "Contracts on every chain, checked by people and sources.", art: "validated" },
  { title: "Community alerts", body: "Possible risks, each with its source.", art: "alert" },
  { title: "Pulse Reports", body: "Scored reads, weighted by track record.", art: "report" },
  { title: "Events and AMAs", body: "What's next, with a link to where it happens.", art: "event" },
  { title: "Token unlocks", body: "Supply that's scheduled to unlock.", art: "unlock" },
  { title: "Votes", body: "The best report rises to the top.", art: "vote" },
  { title: "Sentiment", body: "How the community's mood is moving.", art: "sentiment" },
  { title: "New listings", body: "Fresh projects, opened for validation.", art: "listing" },
];

const ranks = [
  {
    n: "01",
    name: "Rank 1",
    body: "Validates contract addresses and official accounts on every chain, and flags risks. Entries are blind and independent.",
  },
  {
    n: "02",
    name: "Rank 2",
    body: "Also writes Pulse Reports. Reports count by the author's track record, and authors say whether they hold the token.",
  },
  {
    n: "03",
    name: "Rank 3",
    body: "Also lists projects and reviews delisting requests. Approving a project that turns out to be a scam costs reputation.",
  },
];

export default function About() {
  if (GUEST_NAME) notFound();
  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      {/* Hero */}
      <section className="grid gap-10 px-1 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-12 lg:items-center lg:gap-16">
        <div className="lg:col-span-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-faint">About DeFiance</p>
          <h1 className="mt-4 text-[clamp(2.4rem,5vw,4.6rem)] font-light uppercase leading-[1.02] tracking-tight [text-wrap:balance]">
            Crypto, checked by the people who use it.
          </h1>
          <p className="mt-6 max-w-xl text-lg font-light leading-relaxed text-muted">
            DeFiance puts every project in one place: market data, news, events, unlocks and risks. Then its members check the
            two things that protect people most: the contract address you send money to, and the accounts that speak for the
            project.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/join" className="rounded-md bg-ink px-6 py-2.5 text-sm text-bg hover:bg-ink/85">
              Become a DeFiant
            </Link>
            <Link href="/" className="rounded-md bg-chip px-6 py-2.5 text-sm text-ink/90 hover:bg-line">
              Browse projects
            </Link>
          </div>
        </div>
        <div className="border border-line bg-panel lg:col-span-6">
          <div className="aspect-[8/5]">
            <LineArt kind="validated" />
          </div>
          <p className="border-t border-line px-5 py-4 text-xs text-muted sm:px-7">
            Two blind entries, one address. When they agree, it&apos;s Validated.
          </p>
        </div>
      </section>

      {/* The problem */}
      <section className="mt-24 px-1 sm:px-6">
        <h2 className="text-2xl font-light uppercase tracking-wide">The problem</h2>
        <div className="mt-6 grid gap-px border border-line bg-line md:grid-cols-3">
          {problems.map((p) => (
            <div key={p.title} className="bg-panel p-5 sm:p-7">
              <h3 className="text-lg font-light uppercase tracking-wide">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mt-24 px-1 sm:px-6">
        <h2 className="text-2xl font-light uppercase tracking-wide">How it works</h2>
        <div className="mt-6 space-y-6">
          {steps.map((s, i) => (
            <div key={s.n} className="grid border border-line bg-panel lg:grid-cols-12">
              <div className={`flex flex-col justify-center p-6 sm:p-8 lg:col-span-5 ${i % 2 ? "lg:order-2" : ""}`}>
                <div className="text-6xl font-extralight text-faint">{s.n}</div>
                <h3 className="mt-5 text-2xl font-light uppercase tracking-wide">{s.title}</h3>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/80">{s.body}</p>
              </div>
              <div
                className={`border-t border-line lg:col-span-7 lg:border-t-0 ${i % 2 ? "lg:border-r" : "lg:border-l"}`}
              >
                <DemoScene kind={s.demo} />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 px-1 text-[11px] text-faint">Sample data in the demos.</p>
      </section>

      {/* On every project page */}
      <section className="mt-24 px-1 sm:px-6">
        <h2 className="text-2xl font-light uppercase tracking-wide">On every project page</h2>
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {pageParts.map((p) => (
            <div key={p.title} className="border border-line bg-panel">
              <div className="aspect-[8/5]">
                <LineArt kind={p.art} />
              </div>
              <div className="px-5 pb-5">
                <h3 className="text-sm">{p.title}</h3>
                <p className="mt-1 text-xs text-muted">{p.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ranks */}
      <section className="mt-24 px-1 sm:px-6">
        <h2 className="text-2xl font-light uppercase tracking-wide">Earned, not given</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          Everyone is a DeFiant, shown only by number. No names, no followers. Everyone starts at Rank 1 and moves up with a
          track record. Nobody gains power without one, and anyone who approves a scam loses some.
        </p>
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {ranks.map((t) => (
            <div key={t.n} className="border border-line bg-panel p-6 sm:p-7">
              <div className="text-6xl font-extralight text-faint">{t.n}</div>
              <h3 className="mt-6 text-2xl font-light uppercase tracking-wide">{t.name}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink/80">{t.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Transparency */}
      <section className="mt-24 grid gap-6 px-1 sm:px-6 lg:grid-cols-2">
        <div id="special-squad" className="scroll-mt-8 border border-line bg-panel p-6 sm:p-7">
          <h2 className="text-2xl font-light uppercase tracking-wide">The Special Squad</h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink/80">
            <SpecialSquadDisclosure />
          </div>
        </div>
        <div id="validation" className="scroll-mt-8 border border-line bg-panel p-6 sm:p-7">
          <h2 className="text-2xl font-light uppercase tracking-wide">What Validated means</h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink/80">
            <ValidationDisclosure />
          </div>
          <p className="mt-4 text-xs text-faint">
            Full details in the{" "}
            <Link href="/terms" className="underline underline-offset-4 hover:text-ink">
              terms and conditions
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Join */}
      <section className="mt-24 flex flex-col items-start justify-between gap-6 border border-line bg-panel p-6 sm:p-10 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-3xl font-light uppercase tracking-wide">Become a DeFiant</h2>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Check addresses, flag risks and write reports. Build a track record that counts.
          </p>
        </div>
        <Link href="/join" className="rounded-md bg-ink px-6 py-2.5 text-sm text-bg hover:bg-ink/85">
          Join DeFiance
        </Link>
      </section>
    </main>
  );
}
