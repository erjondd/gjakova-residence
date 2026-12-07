import { z } from "zod";

/**
 * CSV import of apartments for the admin dashboard.
 * Builders keep their unit lists in Excel; they save it as CSV (comma or semicolon) and upload it.
 * Parsing runs in the browser for the preview; the server action validates every row again.
 */

export const IMPORT_COLUMNS = [
  "id",
  "apartment_number",
  "name",
  "unit_type",
  "floor",
  "area",
  "bedrooms",
  "bathrooms",
  "price",
  "status",
  "description",
] as const;
type Column = (typeof IMPORT_COLUMNS)[number];

/** Optional text columns: when a file leaves them out, existing values in the database are kept. */
export const OPTIONAL_TEXT_COLUMNS = ["name", "unit_type", "description"] as const;
export const MAX_IMPORT_ROWS = 500;

export const importRowSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "ID: lowercase letters, numbers and dashes only (e.g. f1-a)"),
  apartment_number: z.string().min(1, "apartment_number is required").max(20),
  name: z.string().max(80).optional(),
  unit_type: z.string().max(20).optional(),
  floor: z.number().int().min(0).max(199),
  area: z.number().positive("area must be greater than 0").max(10000),
  bedrooms: z.number().int().min(0).max(20),
  bathrooms: z.number().int().min(0).max(20),
  price: z.number().min(0).max(100_000_000),
  status: z.enum(["available", "reserved", "sold"]),
  description: z.string().max(5000).optional(),
});
export type ImportRow = z.infer<typeof importRowSchema>;

export interface ParsedImport {
  rows: ImportRow[];
  /** Problems by line number in the file (header = line 1). */
  errors: { line: number; message: string }[];
  /** Optional columns present in the file. */
  columns: Column[];
}

/** Header names people actually use, mapped to our columns (case and accents ignored). */
const HEADER_ALIASES: Record<string, Column> = {
  id: "id",
  apartment_number: "apartment_number", number: "apartment_number", nr: "apartment_number", unit: "apartment_number", numri: "apartment_number",
  name: "name", emri: "name",
  unit_type: "unit_type", type: "unit_type", tipi: "unit_type",
  floor: "floor", kati: "floor",
  area: "area", m2: "area", size: "area", siperfaqja: "area",
  bedrooms: "bedrooms", beds: "bedrooms", dhoma_gjumi: "bedrooms", dhoma: "bedrooms",
  bathrooms: "bathrooms", baths: "bathrooms", banjo: "bathrooms", tualete: "bathrooms",
  price: "price", cmimi: "price",
  status: "status", statusi: "status", gjendja: "status",
  description: "description", pershkrimi: "description",
};

const STATUS_ALIASES: Record<string, ImportRow["status"]> = {
  available: "available", free: "available", "e lire": "available", lire: "available", "": "available",
  reserved: "reserved", "e rezervuar": "reserved", rezervuar: "reserved",
  sold: "sold", "e shitur": "sold", shitur: "sold",
};

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** "Sipërfaqja (m²)", "Price €" and "Dhoma gjumi" map to area, price and bedrooms. */
function headerColumn(h: string): Column | undefined {
  const key = fold(h).replace(/²/g, "2").replace(/\(.*?\)/g, " ").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return HEADER_ALIASES[key] ?? HEADER_ALIASES[key.replace(/_(m2|eur|euro)$/, "")];
}

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  // Excel in Europe saves with semicolons.
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

/** "120.000 €", "€120,000" and "120 000" are all 120000. Prices are whole euros. */
function parsePrice(v: string) {
  const digits = v.replace(/[^\d]/g, "");
  return digits ? Number(digits) : NaN;
}

/** "76,5" and "76.5" are both 76.5. */
function parseDecimal(v: string) {
  const s = v.replace(/[^\d.,-]/g, "");
  return s ? Number(s.includes(",") && !s.includes(".") ? s.replace(",", ".") : s.replace(/,/g, "")) : NaN;
}

const parseInt10 = (v: string) => (v.trim() === "" ? NaN : Number(v.trim()));

export function parseApartmentsCsv(text: string): ParsedImport {
  const table = parseCsv(text);
  const errors: ParsedImport["errors"] = [];
  if (table.length < 2) return { rows: [], errors: [{ line: 1, message: "The file has no apartment rows." }], columns: [] };

  const header = table[0].map(headerColumn);
  const columns = [...new Set(header.filter(Boolean))] as Column[];
  const missing = (["apartment_number", "floor", "area", "price"] as Column[]).filter((c) => !columns.includes(c));
  if (missing.length) return { rows: [], errors: [{ line: 1, message: `Missing columns: ${missing.join(", ")}.` }], columns };
  if (table.length - 1 > MAX_IMPORT_ROWS) {
    return { rows: [], errors: [{ line: 1, message: `Too many rows (max ${MAX_IMPORT_ROWS}).` }], columns };
  }

  const rows: ImportRow[] = [];
  const seenIds = new Map<string, number>();
  const seenNumbers = new Map<string, number>();
  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (c: Column) => {
      const idx = header.indexOf(c);
      return idx === -1 ? undefined : (cells[idx] ?? "").trim();
    };
    const number = get("apartment_number") ?? "";
    const floor = parseInt10(get("floor") ?? "");
    const statusRaw = fold(get("status") ?? "");
    const status = STATUS_ALIASES[statusRaw];
    const candidate = {
      // Without an id column, ids are made from floor and number, e.g. "f1-a1".
      id: (get("id") || `f${Number.isFinite(floor) ? floor : "x"}-${number}`).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, ""),
      apartment_number: number,
      name: get("name"),
      unit_type: get("unit_type"),
      floor,
      area: parseDecimal(get("area") ?? ""),
      bedrooms: get("bedrooms") === undefined ? 0 : parseInt10(get("bedrooms")!),
      bathrooms: get("bathrooms") === undefined ? 1 : parseInt10(get("bathrooms")!),
      price: parsePrice(get("price") ?? ""),
      status: status ?? (statusRaw as ImportRow["status"]),
      description: get("description"),
    };
    const result = importRowSchema.safeParse(candidate);
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = String(issue?.path[0] ?? "");
      const message = field === "status" ? `status "${get("status")}" is not available, reserved or sold` : NUMERIC.has(field) ? `${field} must be a valid number` : issue?.message;
      errors.push({ line, message: message ?? "Invalid row." });
      return;
    }
    const dupId = seenIds.get(result.data.id);
    const dupNumber = seenNumbers.get(result.data.apartment_number);
    if (dupId) return errors.push({ line, message: `Same ID as line ${dupId} (${result.data.id}).` });
    if (dupNumber) return errors.push({ line, message: `Same apartment number as line ${dupNumber}.` });
    seenIds.set(result.data.id, line);
    seenNumbers.set(result.data.apartment_number, line);
    rows.push(result.data);
  });
  return { rows, errors, columns };
}

const NUMERIC = new Set(["floor", "area", "bedrooms", "bathrooms", "price"]);

/** Example file for builders to fill in. */
export const CSV_TEMPLATE = [
  "apartment_number,name,unit_type,floor,area,bedrooms,bathrooms,price,status,description",
  "A1,Apartment A1,A,0,66,1,1,69000,available,",
  "B1,Apartment B1,B,0,76.5,2,1,80000,reserved,Corner unit with two balconies",
  "PH1,Penthouse PH1,PH,5,148,3,3,215000,sold,",
].join("\n");
