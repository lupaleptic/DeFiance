import type { Metadata } from "next";
import { SpecialSquadDisclosure, ValidationDisclosure } from "@/lib/disclosure";
import { AcceptTerms } from "./accept";
import { GUEST_NAME } from "@/lib/me";

export const metadata: Metadata = { title: "Join" };

/** Sign-up: read and accept, with the two key disclosures in full before anything else. */
export default function Join() {
  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      <div className="max-w-3xl px-1 pt-16 sm:px-6 sm:pt-24">
        <h1 className="text-4xl font-light uppercase leading-tight tracking-wide sm:text-6xl">
          Become a DeFiant
        </h1>
        <p className="mt-4 text-muted">
          DeFiants check contract addresses and official accounts, flag risks
          and write Pulse Reports. You&apos;re known only by your number, and
          you move up by building a track record.
        </p>
        <p className="mt-3 text-sm text-faint">
          Read this before you sign up. It is part of the terms you accept.
        </p>

        <div className="mt-10 space-y-8">
          {!GUEST_NAME && (
            <section className="border border-line bg-panel p-5 sm:p-7">
              <h2 className="text-lg font-light uppercase tracking-wide">
                The Special Squad
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink/80">
                <SpecialSquadDisclosure />
              </div>
            </section>
          )}
          <section className="border border-line bg-panel p-5 sm:p-7">
            <h2 className="text-lg font-light uppercase tracking-wide">
              What Validated means
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink/80">
              <ValidationDisclosure />
            </div>
          </section>
          <AcceptTerms />
        </div>
      </div>
    </main>
  );
}
