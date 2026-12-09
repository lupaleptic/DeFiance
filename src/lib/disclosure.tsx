import { TeamEmblem } from "@/components/team-emblem";
import pulse from "@/data/pulse-reports.json";
import { GUEST_NAME } from "@/lib/me";

/** Every squad number that has published on the site, from the published reports. */
export const SQUAD_NUMBERS = [
  ...new Set(Object.values((pulse as { projects: Record<string, { author: number }[]> }).projects).flat().map((r) => r.author)),
].sort((a, b) => a - b);

/**
 * The two disclosures every visitor should see before they rely on the site:
 * who the Special Squad is, and what "Validated" means. Shared by the Terms,
 * the sign-up accept step and the About page so they never drift apart.
 */
export function SpecialSquadDisclosure() {
  return (
    <>
      <p>
        The Special Squad is the DeFiance team. Its DeFiants carry the emblem <TeamEmblem /> next to their number wherever it
        appears, and hovering it reads &ldquo;Special Squad&rdquo;. They have no rank and can do everything a Rank 3 DeFiant can.
      </p>
      <p>
        Pulse Reports and validations from Special Squad numbers are produced by the DeFiance team, with the help of AI tools, from
        public data. Several squad numbers can be operated by the same team. They are not independent members of the community,
        and their reports are not independent reviews. Each squad number writes in its own voice, from formal to blunt and informal,
        with emojis, strong opinions and the odd typo, but every report is based on the project&apos;s collected data.
      </p>
      <p>Special Squad reports never claim a token position: they always show &ldquo;No position disclosed&rdquo;.</p>
      <p>
        Special Squad numbers publishing today: {SQUAD_NUMBERS.map((n) => `DeFiant #${n}`).join(", ")}. They write Pulse Reports
        on a project&apos;s utility, team, supply and wallet distribution, and take part in validating contract addresses and
        official accounts. This list is updated whenever a number joins or leaves the squad.
      </p>
    </>
  );
}

export function ValidationDisclosure() {
  return (
    <>
      <p>
        <strong className="font-semibold text-ink">Validated</strong> means a contract address or official account passed DeFiance&apos;s
        checks. Validation combines three things:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>AI tools and automated checks that compare the item across independent sources (today CoinGecko, GeckoTerminal, DEX Screener and DefiLlama), and that re-check what people submit as well as their own results;</li>
        <li>DeFiants who confirm items blind and independently;</li>
        <li>{GUEST_NAME ? "members of the DeFiance team." : "members of the DeFiance team, including the Special Squad."}</li>
      </ul>
      <p>
        An item can be validated by any mix of these. Validated is not a guarantee and not financial advice: sources can be wrong
        or compromised. Always check an address on the chain explorer before sending funds, and never use an address sent to you in
        a DM.
      </p>
    </>
  );
}
