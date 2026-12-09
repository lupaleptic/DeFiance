import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SpecialSquadDisclosure, ValidationDisclosure } from "@/lib/disclosure";
import { GUEST_NAME } from "@/lib/me";

export const metadata: Metadata = { title: "Terms and conditions" };

const UPDATED = "6 December 2026";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-8 border-t border-line pt-8">
      <h2 className="text-xl font-light uppercase tracking-wide sm:text-2xl">
        {title}
      </h2>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink/80 sm:text-base">
        {children}
      </div>
    </section>
  );
}

export default function Terms() {
  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      <div className="max-w-3xl px-1 pt-16 sm:px-6 sm:pt-24">
        <h1 className="text-4xl font-light uppercase leading-tight tracking-wide sm:text-6xl">
          Terms and conditions
        </h1>
        <p className="mt-4 text-sm text-muted">
          Last updated {UPDATED}. You accept these before you sign up.
        </p>

        <nav
          aria-label="Sections"
          className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted"
        >
          {!GUEST_NAME && (
            <a href="#special-squad" className="hover:text-ink">
              The Special Squad
            </a>
          )}
          <a href="#validation" className="hover:text-ink">
            What Validated means
          </a>
          <a href="#pulse" className="hover:text-ink">
            Pulse Reports
          </a>
          <a href="#accounts" className="hover:text-ink">
            Your account
          </a>
          <a href="#advice" className="hover:text-ink">
            Not financial advice
          </a>
          <a href="#liability" className="hover:text-ink">
            Liability
          </a>
        </nav>

        <div className="mt-10 space-y-10">
          <Section id="about" title="What DeFiance is">
            <p>
              DeFiance aggregates public information about crypto projects
              (market data, on-chain data, news, research) and lets members
              validate the two things that protect people most: contract
              addresses and official accounts. Everyone is a DeFiant, shown only
              by number.
            </p>
          </Section>

          {!GUEST_NAME && (
            <Section id="special-squad" title="The Special Squad">
              <SpecialSquadDisclosure />
            </Section>
          )}

          <Section id="validation" title="What Validated means">
            <ValidationDisclosure />
          </Section>

          <Section id="pulse" title="Pulse Reports">
            <p>
              Pulse Reports are opinions about a project&apos;s utility, team,
              supply and distribution. They are not reviewed before they go live
              and are not validated. Authors must disclose whether they hold the
              token. Anyone can flag a report; the team removes reports that are
              abusive, misleading or hide a conflict, and can penalise or ban
              the author.
            </p>
            <p>
              Pulse is not the place for price complaints or price predictions.
            </p>
          </Section>

          <Section id="accounts" title="Your account">
            <p>
              You get one account and one number. Don&apos;t submit information
              you know is false, don&apos;t run several accounts to confirm your
              own submissions, and don&apos;t take payment to validate, list or
              praise a project. Approving an item that turns out to be wrong or
              a scam costs reputation; doing it on purpose gets you removed.
            </p>
          </Section>

          <Section id="advice" title="Not financial advice">
            <p>
              Nothing on DeFiance is financial, legal or tax advice. Scores,
              sentiment, trends, Pulse Reports and Validated badges are
              information, not recommendations to buy, sell or hold anything.
              Crypto can lose all its value.
            </p>
          </Section>

          <Section id="liability" title="Liability">
            <p>
              DeFiance is provided as is. We work to keep it accurate but
              can&apos;t guarantee that any information, including a validated
              address, is correct, complete or current. To the extent the law
              allows, DeFiance is not liable for losses from using the site or
              relying on its content.
            </p>
            <p>
              We may change these terms. If a change matters, we tell members
              before it takes effect.
            </p>
          </Section>
        </div>
      </div>
    </main>
  );
}
