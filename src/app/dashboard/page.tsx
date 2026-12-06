import { defiantName, ME } from "@/lib/me";
import { PageHeader } from "@/components/dashboard/page-header";
import { NextUp, Overview } from "@/components/dashboard/overview";
import { YourActivity } from "@/components/dashboard/activity";

export default function DashboardOverview() {
  return (
    <>
      <PageHeader eyebrow="Your dashboard" title={defiantName(ME.number)}>
        <div className="flex flex-wrap gap-2">
          {ME.tiers.map((t, i) => (
            <span key={t} className="rounded-full border border-line-strong px-3 py-1 text-xs text-ink/90">
              Tier {i + 1} · {t}
            </span>
          ))}
          <span className="rounded-full bg-[#c056ff]/15 px-3 py-1 text-xs text-[#d68cff]">Founder</span>
        </div>
      </PageHeader>

      <Overview />

      <section className="mt-16">
        <h2 className="mb-6 text-xl font-light uppercase tracking-wide sm:text-2xl">What needs you</h2>
        <NextUp />
      </section>

      <section className="mt-16">
        <YourActivity />
      </section>
    </>
  );
}
