import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject, getProjects } from "@/lib/projects";
import { ProjectHeader } from "@/components/project/project-header";
import { ContractAddresses } from "@/components/project/contract-addresses";
import { MarketCard, PulseScoreCard, SocialPresenceCard } from "@/components/project/stat-cards";
import { PriceChart } from "@/components/project/price-chart";
import { HappeningBento } from "@/components/project/happening-bento";
import { PulseReports } from "@/components/project/pulse-reports";
import { OnchainActivitySection } from "@/components/project/onchain-activity";
import { Announcements } from "@/components/project/announcements";
import type { AnnouncementItem, ReportItem } from "@/lib/types";
import { LinkedTopics } from "@/components/project/linked-topics";
import { SectionTitle } from "@/components/ui";

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) return {};
  const verified = project.contracts.filter((c) => c.verification.status === "verified").length;
  const description = `${project.name} (${project.ticker}): ${verified} community-verified contract addresses, Pulse score ${project.pulse.score}/10 from ${project.pulse.reviews} reviews, live project feed.`;
  return {
    title: `${project.name} (${project.ticker})`,
    description,
    openGraph: { title: `${project.name} (${project.ticker}) on DeFiance`, description, type: "website" },
    twitter: { card: "summary_large_image", title: `${project.name} (${project.ticker}) on DeFiance`, description },
  };
}

const buttonCls = "rounded-md bg-chip px-5 py-2 text-sm text-ink/90 hover:bg-line";

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();

  return (
    <main className="mx-auto w-full max-w-[1720px] px-5 pb-16 sm:px-10">
      <ProjectHeader project={project} />

      <section className="mt-20" aria-labelledby="contracts">
        <SectionTitle id="contracts">Contract addresses</SectionTitle>
        <ContractAddresses contracts={project.contracts} />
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
            <SocialPresenceCard social={project.social} />
            <MarketCard market={project.market} />
          </div>
        </div>
      </section>

      <section className="mt-20">
        <SectionTitle>Price performance</SectionTitle>
        <PriceChart prices={project.prices} asOf={project.asOf} />
      </section>

      <section className="mt-20">
        <SectionTitle id="happening">What&apos;s happening</SectionTitle>
        <HappeningBento items={project.feed} asOf={project.asOf} ticker={project.ticker} market={project.market} />
      </section>

      <section className="mt-20">
        <SectionTitle id="announcements">Announcements</SectionTitle>
        <Announcements items={project.feed.filter((i): i is AnnouncementItem => i.type === "announcement")} />
      </section>

      <section className="mt-20">
        <SectionTitle id="onchain">On-chain activity</SectionTitle>
        <OnchainActivitySection data={project.onchain} ticker={project.ticker} />
      </section>

      <section className="mt-20">
        <SectionTitle id="pulse">Pulse reports</SectionTitle>
        <PulseReports
          pulse={project.pulse}
          reports={project.feed.filter((i): i is ReportItem => i.type === "report")}
          ticker={project.ticker}
        />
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
    </main>
  );
}
