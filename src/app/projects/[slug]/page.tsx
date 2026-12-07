import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllSlugs, getProject } from "@/lib/projects";
import { ProjectHeader } from "@/components/project/project-header";
import { ContractAddresses } from "@/components/project/contract-addresses";
import {
  MarketCard,
  PulseScoreCard,
  SocialPresenceCard,
} from "@/components/project/stat-cards";
import { PriceChart } from "@/components/project/price-chart";
import { SentinelHourChart } from "@/components/project/sentinel-chart";
import { sentinelMarket } from "@/lib/sentinel/config";
import { HappeningBento } from "@/components/project/happening-bento";
import { PulseReports } from "@/components/project/pulse-reports";
import {
  OnchainActivitySection,
  demoView,
} from "@/components/project/onchain-activity";
import { Announcements } from "@/components/project/announcements";
import { MarketStructure } from "@/components/project/market-structure";
import { SentimentCard } from "@/components/project/sentiment-card";
import type { AnnouncementItem, ReportItem } from "@/lib/types";
import { LinkedTopics } from "@/components/project/linked-topics";
import {
  ProfileNote,
  RisksAndAudits,
  SupplyTile,
  TeamAndToken,
} from "@/components/project/project-profile";
import { SectionTitle, status } from "@/components/ui";
import { PulseCover } from "@/components/project/pulse-cover";
import { compact, longDate, timeUTC } from "@/lib/format";

export async function generateStaticParams() {
  return (await getAllSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) return {};
  const description = project.demo
    ? `${project.name}: a fictional example of a fully verified DeFiance project page.`
    : `${project.name} (${project.ticker}): price, market cap $${compact(project.market.marketCap)}, contract addresses and official accounts, verified by the DeFiance community.`;
  return {
    title: `${project.name} (${project.ticker})`,
    description,
    openGraph: {
      title: `${project.name} (${project.ticker}) on DeFiance`,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${project.name} (${project.ticker}) on DeFiance`,
      description,
    },
  };
}

const buttonCls =
  "rounded-md bg-chip px-5 py-2 text-sm text-ink/90 hover:bg-line";

export default async function ProjectPage({
  params,
}: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();

  const announcements = project.feed.filter(
    (i): i is AnnouncementItem => i.type === "announcement",
  );
  const reports = project.feed.filter(
    (i): i is ReportItem => i.type === "report",
  );
  // Price and its movement come from Sentinel for the markets it covers.
  const sentinel = project.demo ? null : sentinelMarket(project.slug);

  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      {project.demo && (
        <div className="mt-6 border border-[#c056ff]/40 bg-[#c056ff]/10 px-5 py-3 text-sm text-[#d68cff]">
          Demo project. Everything on this page is fictional and shows how a
          fully verified project looks on DeFiance.
        </div>
      )}

      <ProjectHeader project={project} />

      {project.profile && (
        <section className="mt-20" aria-labelledby="team">
          <SectionTitle id="team">Team and token</SectionTitle>
          <TeamAndToken profile={project.profile} />
          <ProfileNote profile={project.profile} />
        </section>
      )}

      <section className="mt-20" aria-labelledby="contracts">
        <SectionTitle id="contracts">Contract addresses</SectionTitle>
        <ContractAddresses
          contracts={project.contracts}
          native={project.native}
          name={project.name}
          ticker={project.ticker}
        />
      </section>

      <section className="mt-20 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col">
          <SectionTitle
            action={
              <a href="#pulse" className={buttonCls}>
                Visit Pulse
              </a>
            }
          >
            Pulse score
          </SectionTitle>
          <div className="flex-1">
            <PulseScoreCard pulse={project.pulse} />
          </div>
        </div>
        <div className="flex min-w-0 flex-col lg:col-span-2">
          <SectionTitle>Social presence</SectionTitle>
          <div className="grid flex-1 grid-cols-1 gap-6 md:grid-cols-2">
            {project.social ? (
              <SocialPresenceCard social={project.social} />
            ) : (
              <SentimentCard sentiment={project.sentiment} />
            )}
            <MarketCard
              market={project.market}
              live={sentinel?.symbol ?? null}
            />
          </div>
        </div>
      </section>

      <section className="mt-20">
        <SectionTitle>Price performance</SectionTitle>
        {sentinel ? (
          <SentinelHourChart
            symbol={sentinel.symbol}
            name={project.name}
            fallback={
              <PriceChart prices={project.prices} asOf={project.asOf} />
            }
          />
        ) : (
          <div className={`border border-line p-8 text-sm ${status.missing}`}>
            Market price trend isn&apos;t available for this project yet. It
            appears here once the project is tracked by Sentinel.
          </div>
        )}
      </section>

      <section className="mt-20">
        <SectionTitle id="happening">What&apos;s happening</SectionTitle>
        <HappeningBento
          items={project.feed}
          asOf={project.asOf}
          ticker={project.ticker}
          market={project.market}
          notes={project.notes}
          supply={project.supply}
          goals={project.profile?.roadmap}
          gathering={project.gathering}
          name={project.name}
        />
      </section>

      <section className="mt-20">
        <SectionTitle id="announcements">Announcements</SectionTitle>
        <Announcements items={announcements} gathering={project.gathering} name={project.name} />
      </section>

      <section className="mt-20">
        <SectionTitle id="onchain">On-chain data</SectionTitle>
        {project.profile && (
          <SupplyTile profile={project.profile} className="mb-6" />
        )}
        <OnchainActivitySection
          data={
            project.chain ??
            (project.onchain ? demoView(project.onchain) : null)
          }
          ticker={project.ticker}
          name={project.name}
          gathering={project.gathering}
        />
      </section>

      <section className="mt-20">
        <PulseCover id="pulse" title="Pulse">
          {project.profile && (
            <div className="mb-6">
              <RisksAndAudits profile={project.profile} />
            </div>
          )}
          <PulseReports
            pulse={project.pulse}
            reports={reports}
            ticker={project.ticker}
            slug={project.demo ? undefined : project.slug}
          />
        </PulseCover>
      </section>

      <section className="mt-20">
        <SectionTitle
          action={
            <Link href="/" className={buttonCls}>
              View all
            </Link>
          }
        >
          Linked topics
        </SectionTitle>
        <LinkedTopics topics={project.topics} />
      </section>

      {!project.demo && (
        <section className="mt-20">
          <SectionTitle id="market">Market structure</SectionTitle>
          <MarketStructure project={project} />
        </section>
      )}

      {project.source && (
        <p className="mt-16 px-1 text-[11px] text-faint sm:px-6">
          Market data from {project.source.names.join(", ")}, collected{" "}
          {longDate(project.source.fetchedAt)} at{" "}
          {timeUTC(project.source.fetchedAt)}. Addresses and accounts are
          collected automatically and are not verified until members confirm
          them. Everything else is collected automatically by DeFiance from
          public information.
        </p>
      )}
    </main>
  );
}
