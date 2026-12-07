import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, NextResponse, type NextRequest } from "next/server";
import { sendInquiryEmail } from "@/lib/notify/inquiryEmail";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/server";
import { inquirySchema } from "@/lib/validation/inquiry";

// Basic per-IP rate limiting (per server instance). Supabase RLS + constraints are the real guard.
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many inquiries were sent from this connection. Please try again in a few minutes." }, { status: 429 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = inquirySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Please check the form and try again." }, { status: 400 });
  }
  const v = parsed.data;
  if (v.website) {
    // Honeypot filled → silently accept without storing.
    return NextResponse.json({ message: "Thank you — your inquiry has been received." });
  }

  const record = {
    apartment_id: v.apartmentId || null,
    customer_name: v.customerName,
    email: v.email,
    phone: v.phone,
    message: v.message || null,
  };
  // Email the sales team after the response is sent (never delays or breaks the visitor's request).
  const notify = () => after(() => sendInquiryEmail(record, req.nextUrl.origin));

  if (isSupabaseConfigured) {
    const supabase = createPublicClient();
    // RLS allows anonymous INSERT only (no SELECT), so we do not request the row back.
    const { error } = await supabase.from("inquiries").insert(record);
    if (error) {
      console.error("[inquiries] insert failed:", error.message);
      const message = error.code === "23503" ? "The selected apartment no longer exists. Please choose another apartment." : "Your inquiry could not be saved. Please try again later.";
      return NextResponse.json({ error: message }, { status: 500 });
    }
    notify();
    return NextResponse.json({ message: "Thank you — your inquiry has been received. Our sales team will contact you shortly." }, { status: 201 });
  }

  // Development fallback without Supabase: store locally so the flow can be tested end to end.
  if (process.env.NODE_ENV !== "production") {
    try {
      const dir = path.join(process.cwd(), ".data");
      const file = path.join(dir, "inquiries.json");
      await mkdir(dir, { recursive: true });
      const existing = JSON.parse(await readFile(file, "utf8").catch(() => "[]")) as unknown[];
      existing.push({ id: randomUUID(), ...record, created_at: new Date().toISOString() });
      await writeFile(file, JSON.stringify(existing, null, 2));
      notify();
      return NextResponse.json({ message: "Thank you — your inquiry has been received. (Development mode: saved to .data/inquiries.json.)" }, { status: 201 });
    } catch (err) {
      console.error("[inquiries] local save failed:", err);
    }
  }

  return NextResponse.json({ error: "The inquiry service is not configured yet. Please contact the sales team directly." }, { status: 503 });
}
