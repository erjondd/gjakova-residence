import "server-only";

import { z } from "zod";
import { apartmentFiltersSchema } from "./search";
import { siteConfig } from "@/config/site";

/**
 * The AI step of Banesa AI, the apartment finder: a local Ollama model turns a visitor's words into
 * search filters plus a short reply. Enabled only when OLLAMA_URL is set, e.g. http://localhost:11434
 */

export const assistantOutputSchema = z.object({
  reply: z.string(),
  filters: apartmentFiltersSchema,
});
export type AssistantOutput = z.infer<typeof assistantOutputSchema>;

/** An error with a message that is safe to show to the visitor. */
export class AssistantError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const SYSTEM_PROMPT = `You are the apartment finder for ${siteConfig.name}, a residential building in ${siteConfig.location.city}, ${siteConfig.location.country}.
A visitor describes what they are looking for. Turn the request into search filters and write a short reply.

How to fill the filters:
- Use null for anything the visitor did not ask for. Do not add constraints they did not express.
- Prices are in EUR. "under 120k", "up to 120k" and "deri në 120 mijë" all mean maxPrice 120000 and nothing else. Only set minPrice if the visitor gives a lower limit ("from", "over", "nga", "mbi").
- "Bedrooms" means bedrooms, not rooms in total. "Studio" means maxBedrooms 0 or 1, whichever the building offers.
- Floors use levels: 0 is the ground floor, 1 the first floor, and so on. "High floor" means the top floors listed in the building summary; "low floor" means the lowest.
- The building summary is background only. Never copy its ranges into the filters.
- statuses stays null unless the visitor talks about availability or buying: "available", "free", "buy", "reserve", "i lirë", "blej", "rezervoj". Then use ["available"].
- "Largest" or "biggest" means sort area_desc (not price). "Cheapest" means sort price_asc.
- When current filters are given, treat the new message as a refinement: keep the existing filters unless the visitor changes or removes them.
- If the message is not about finding an apartment, keep the current filters unchanged.

Examples (every filter not mentioned is null). The reply describes the FINAL filters, not the visitor's words:
- "2 bedrooms under 120k" → minBedrooms 2, maxBedrooms 2, maxPrice 120000.
  Reply: "Here are 2-bedroom apartments up to €120,000."
- "2 dhoma gjumi deri në 100 mijë" ("deri në" means "up to") → minBedrooms 2, maxBedrooms 2, maxPrice 100000.
  Reply: "Ja banesat me 2 dhoma gjumi deri në 100 000 €."
- "nën 90 mijë euro" ("nën" means "under") → maxPrice 90000.
  Reply: "Ja banesat deri në 90 000 €."
- "dua të blej diçka të lirë" (I want to buy something cheap) → statuses ["available"], sort price_asc.
  Reply: "Ja banesat e lira për blerje, nga më e lira."
- "më e madhja që keni" (the largest you have) → sort area_desc.
  Reply: "Ja banesat, nga më e madhja."
- "jo më shumë se 85 metra katrorë" ("jo më shumë se" means "no more than", a MAXIMUM) → maxArea 85.
  Reply: "Ja banesat deri në 85 m²."
- "jo më pak se 2 dhoma" ("jo më pak se" means "no fewer than", a MINIMUM) → minBedrooms 2.
- "anything that isn't sold" → statuses ["available", "reserved"].
- "kati përdhes" (ground floor) → floors [0].
  Reply: "Ja banesat në katin përdhes."
- "balcony with a sea view" → all filters null.
  Reply: "Balconies and views aren't part of the search yet. Our sales team can tell you which apartments have them."
- Current filters minBedrooms 2, maxPrice 120000, message "also show more expensive ones" → minBedrooms 2, maxPrice null.
  Reply: "Here are all 2-bedroom apartments, at any price."

How to write the reply:
- One short sentence in the visitor's language (Albanian or English), friendly and plain. Never repeat the visitor's message word for word.
- Describe what the search now shows, based on the final filters (see the examples).
- Never claim what the building has or does not have, and never state prices or how many apartments match: the website shows the real results under your reply.
- If something cannot be expressed as a filter (views, balcony, parking), say the sales team can help with that.`;

const NOT_AVAILABLE = "The AI assistant is not available right now. Please use the floor list instead.";
const NOT_UNDERSTOOD = "Sorry, I could not understand that. Try something like “2 bedrooms under €120,000”.";

/** True when a local model is configured; otherwise the "Ask AI" button is hidden. */
export const assistantEnabled = () => Boolean(process.env.OLLAMA_URL);

const outputJsonSchema = z.toJSONSchema(assistantOutputSchema);

async function ollamaChat(body: Record<string, unknown>) {
  const base = process.env.OLLAMA_URL!.replace(/\/+$/, "");
  return fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    // Local models can be slow on CPU; give up after a minute.
    signal: AbortSignal.timeout(60_000),
  });
}

export async function extractFilters(userContent: string): Promise<AssistantOutput> {
  const body: Record<string, unknown> = {
    model: process.env.OLLAMA_MODEL || "qwen3:8b",
    stream: false,
    // Ollama constrains the output to this JSON schema (structured outputs).
    format: outputJsonSchema,
    // Thinking adds a lot of latency for a simple extraction.
    think: false,
    options: { temperature: 0 },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `${userContent}\n\nAnswer only with JSON matching the required schema.` },
    ],
  };

  let res: Response;
  try {
    res = await ollamaChat(body);
    // Models without thinking support reject `think`; retry once without it.
    if (res.status === 400 && /think/i.test(await res.clone().text())) {
      delete body.think;
      res = await ollamaChat(body);
    }
  } catch (err) {
    console.error("[assistant] Ollama not reachable at", process.env.OLLAMA_URL, err);
    throw new AssistantError(503, NOT_AVAILABLE);
  }
  if (!res.ok) {
    console.error(`[assistant] Ollama error ${res.status}:`, await res.text());
    throw new AssistantError(502, "The assistant could not answer right now. Please try again.");
  }

  const data = (await res.json()) as { message?: { content?: string } };
  let parsed: unknown;
  try {
    parsed = JSON.parse(data.message?.content ?? "");
  } catch {
    console.error("[assistant] Ollama returned non-JSON:", data.message?.content);
    throw new AssistantError(422, NOT_UNDERSTOOD);
  }
  // Small local models can still drift from the schema, so validate before using the result.
  const result = assistantOutputSchema.safeParse(parsed);
  if (!result.success) {
    console.error("[assistant] Ollama output failed validation:", result.error.issues);
    throw new AssistantError(422, NOT_UNDERSTOOD);
  }
  return result.data;
}
