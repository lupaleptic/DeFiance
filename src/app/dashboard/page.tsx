import { GUEST_NAME, ME, myName } from "@/lib/me";
import { rankedTitle } from "@/lib/ranks";
import { PageHeader } from "@/components/dashboard/page-header";
import { SectionTitle } from "@/components/ui";
import { NextUp, Overview } from "@/components/dashboard/overview";
import { YourActivity } from "@/components/dashboard/activity";

export default function DashboardOverview() {
  return (
    <>
      <PageHeader eyebrow="Your dashboard" title={myName(ME.number)}>
        <div className="flex flex-wrap gap-2">
          <span className="rounded bg-chip px-3 py-1 text-xs text-ink/80">
            {rankedTitle(ME.rank)}
          </span>
          {!GUEST_NAME && (
            <span className="rounded bg-[#c056ff]/15 px-3 py-1 text-xs text-[#d68cff]">
              Founder
            </span>
          )}
        </div>
      </PageHeader>

      <Overview />

      <section className="mt-16">
        <SectionTitle>What needs you</SectionTitle>
        <NextUp />
      </section>

      <section className="mt-16">
        <YourActivity />
      </section>
    </>
  );
}
