// Checks the AI apartment finder against real model output (local Ollama model). Start the dev server first.
// Usage: npm run eval:assistant  (or: node scripts/eval-assistant.mjs http://localhost:3000)
const base = process.argv[2] || "http://localhost:3000";
const F = (o = {}) => ({ minBedrooms: null, maxBedrooms: null, minBathrooms: null, minArea: null, maxArea: null, minPrice: null, maxPrice: null, floors: null, statuses: null, sort: null, ...o });
const has = (arr, v) => Array.isArray(arr) && arr.includes(v);
const bedsAtLeast2 = (f) => f.minBedrooms === 2 && (f.maxBedrooms == null || f.maxBedrooms === 2);

const cases = [
  { msg: "2 bedrooms under 120k", locale: "en", ok: (f) => bedsAtLeast2(f) && f.maxPrice === 120000 },
  { msg: "cheapest available apartment", locale: "en", ok: (f) => has(f.statuses, "available") && f.sort === "price_asc" },
  { msg: "something on a high floor", locale: "en", ok: (f) => has(f.floors, 2) && !has(f.floors, 0) },
  { msg: "a 3 bedroom penthouse", locale: "en", ok: (f) => f.minBedrooms === 3 },
  { msg: "at least 90 square meters", locale: "en", ok: (f) => f.minArea === 90 && f.maxPrice == null },
  { msg: "balcony with a sea view", locale: "en", ok: (f) => Object.values(f).every((v) => v == null) },
  { msg: "2 dhoma gjumi nën 120 mijë euro", locale: "sq", ok: (f) => bedsAtLeast2(f) && f.maxPrice === 120000 },
  { msg: "banesë në katin përdhes", locale: "sq", ok: (f) => JSON.stringify(f.floors) === "[0]" },
  { msg: "dua të blej, deri në 100 mijë", locale: "sq", ok: (f) => has(f.statuses, "available") && f.maxPrice === 100000 },
  { msg: "më e madhja që keni", locale: "sq", ok: (f) => f.sort === "area_desc" },
  {
    msg: "also show more expensive ones",
    locale: "en",
    current: F({ minBedrooms: 2, maxPrice: 120000 }),
    ok: (f) => f.minBedrooms === 2 && f.maxPrice == null,
  },
  { msg: "what's the weather tomorrow?", locale: "en", current: F({ minBedrooms: 2 }), ok: (f) => f.minBedrooms === 2 && f.maxPrice == null },
];

let pass = 0;
for (const c of cases) {
  const t0 = Date.now();
  const res = await fetch(`${base}/api/assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0." + Math.floor(Math.random()*250) },
    body: JSON.stringify({ message: c.msg, currentFilters: c.current ?? null, locale: c.locale }),
  });
  const data = await res.json();
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const good = res.ok && c.ok(data.filters);
  if (good) pass++;
  const set = res.ok ? Object.fromEntries(Object.entries(data.filters).filter(([, v]) => v != null)) : null;
  console.log(`${good ? "PASS" : "FAIL"} ${secs}s [${c.locale}] ${c.msg}\n   filters: ${JSON.stringify(set)}  matches: ${data.matchIds?.length ?? "-"}\n   reply: ${data.reply ?? data.error}`);
}
console.log(`\n${pass}/${cases.length} passed`);
