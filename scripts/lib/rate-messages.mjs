/**
 * Rate community messages about a crypto project as good, bad or neutral
 * with Claude Haiku. Used by fetch-sentiment.mjs when ANTHROPIC_API_KEY is set.
 */
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const MODEL = "claude-haiku-5-5";
const BATCH = 50;

const Ratings = z.object({
  ratings: z.array(
    z.object({
      id: z.string(),
      label: z.enum(["good", "bad", "neutral"]),
      reason: z.string(),
    }),
  ),
});

const SYSTEM = `You rate messages people posted about a crypto project, for a public sentiment score.

For each message decide how the writer feels about the project itself:
- good: positive about the project, its team, product, community or prospects
- bad: negative, worried, angry, calling it a scam, reporting losses or problems
- neutral: questions, news without opinion, off-topic chat, price talk with no clear feeling, spam, bots

Read sarcasm and crypto slang as a native speaker would ("wen moon" is neutral, "rugged again" is bad, "this team ships" is good).
Rate the writer's feeling, not whether you agree. Give a reason of at most 12 words. Return every id you were given, exactly once.`;

let client = null;

/** Whether AI rating is available (an API key is configured). */
export const canRate = () => Boolean(process.env.ANTHROPIC_API_KEY);

/**
 * @param {string} project  e.g. "PancakeSwap (CAKE)"
 * @param {{id: string, text: string}[]} messages
 * @returns {Promise<Map<string, {label: "good"|"bad"|"neutral", reason: string}>>}
 */
export async function rateMessages(project, messages) {
  client ??= new Anthropic();
  const out = new Map();
  for (let i = 0; i < messages.length; i += BATCH) {
    const batch = messages.slice(i, i + BATCH);
    const listing = batch.map((m) => `<message id="${m.id}">\n${m.text.slice(0, 600)}\n</message>`).join("\n");
    try {
      const response = await client.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: "low", format: zodOutputFormat(Ratings) },
        system: SYSTEM,
        messages: [{ role: "user", content: `Project: ${project}\n\n${listing}` }],
      });
      if (response.stop_reason === "refusal" || !response.parsed_output) {
        console.warn(`  rating skipped for a batch of ${batch.length} (${response.stop_reason})`);
        continue;
      }
      const ids = new Set(batch.map((m) => m.id));
      for (const r of response.parsed_output.ratings) if (ids.has(r.id)) out.set(r.id, { label: r.label, reason: r.reason });
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) throw error;
      if (error instanceof Anthropic.RateLimitError) console.warn("  rate limited by the Claude API; batch skipped");
      else if (error instanceof Anthropic.APIError) console.warn(`  Claude API error ${error.status}; batch skipped`);
      else throw error;
    }
  }
  return out;
}
