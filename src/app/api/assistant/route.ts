import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AssistantError, assistantEnabled, extractFilters } from "@/lib/assistant/ollama";
import { apartmentFiltersSchema, normalizeFilters, searchApartments } from "@/lib/assistant/search";
import { getApartments } from "@/lib/data/apartments";

/**
 * AI apartment finder.
 * The AI (a local Ollama model) only translates the visitor's words into structured search filters
 * plus a short reply. The search itself runs here on the real apartment data, so results can never be
 * invented, and the visitor can review and remove each filter in the UI.
 */

const requestSchema = z.object({
  message: z.string().trim().min(1).max(500),
  currentFilters: apartmentFiltersSchema.nullable(),
  locale: z.enum(["en", "sq"]).default("en"),
});

// Basic per-IP rate limiting (per server instance), like the inquiries route.
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function POST(req: NextRequest) {
  if (!assistantEnabled()) {
    return NextResponse.json({ error: "The AI assistant is not available on this site." }, { status: 404 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many searches from this connection. Please try again in a few minutes." }, { status: 429 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please type what kind of apartment you are looking for (up to 500 characters)." }, { status: 400 });
  }
  const { message, currentFilters, locale } = parsed.data;

  const { data: apartments, error: dataError } = await getApartments();
  if (dataError) return NextResponse.json({ error: dataError }, { status: 503 });

  // Facts about the building (not individual units), so the model can interpret "high floor" or "cheapest".
  const floors = [...new Set(apartments.map((a) => a.floor))].sort((a, b) => a - b);
  const range = (values: number[]) => `${Math.min(...values)}–${Math.max(...values)}`;
  const buildingSummary = apartments.length
    ? `Floors with apartments: ${floors.join(", ")}. Bedrooms: ${range(apartments.map((a) => a.bedrooms))}. Area: ${range(apartments.map((a) => a.area))} m². Prices: €${range(apartments.map((a) => a.price))}.`
    : "No apartments are listed yet.";

  try {
    const { reply, filters: raw } = await extractFilters(`Building summary: ${buildingSummary}
Current filters: ${currentFilters ? JSON.stringify(currentFilters) : "none"}
Website language: ${locale === "sq" ? "Albanian" : "English"}

Visitor message:
<message>${message}</message>`);
    const filters = normalizeFilters(raw, apartments);
    const matchIds = searchApartments(apartments, filters).map((a) => a.id);
    return NextResponse.json({ reply, filters, matchIds });
  } catch (err) {
    if (err instanceof AssistantError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[assistant] unexpected error:", err);
    return NextResponse.json({ error: "The assistant could not answer right now. Please try again." }, { status: 500 });
  }
}
