import type { Metadata } from "next";
import { getProjects } from "@/lib/projects";
import { PageHeader } from "@/components/dashboard/page-header";
import { GodModeGate } from "@/components/dashboard/admin/gate";
import { Listings, type ListingRow } from "@/components/dashboard/admin/listings";

export const metadata: Metadata = { title: "Listings" };

export default async function ListingsPage() {
  const rows: ListingRow[] = (await getProjects())
    .filter((p) => !p.demo)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      ticker: p.ticker,
      image: p.image ?? null,
      cohort: p.cohort ?? "top",
      validators: p.listing.validators,
    }));
  return (
    <GodModeGate>
      <PageHeader eyebrow="God mode · Steward" title="Listings">
        Every project on DeFiance. Delist one with a reason, or restore it. Members will be able to request a delisting, and those
        requests land here.
      </PageHeader>
      <Listings rows={rows} />
    </GodModeGate>
  );
}
