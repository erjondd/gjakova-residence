"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { apartmentToRow } from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";
import { importRowSchema, MAX_IMPORT_ROWS, OPTIONAL_TEXT_COLUMNS } from "@/lib/import/apartmentsCsv";
import { apartmentSchema, meshMapSchema } from "@/lib/validation/apartment";
import type { ApartmentStatus } from "@/types";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

function refreshPublicPages() {
  revalidatePath("/", "layout");
}

function fail(err: unknown): ActionResult {
  const message = err instanceof Error ? err.message : "Unexpected error.";
  return { ok: false, error: message };
}

export async function saveApartment(input: unknown, mode: "create" | "update", originalId?: string): Promise<ActionResult> {
  try {
    const supabase = await requireAdmin();
    const parsed = apartmentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid data." };
    const row = apartmentToRow({ ...parsed.data, galleryUrls: parsed.data.galleryUrls });

    if (mode === "create") {
      const { error } = await supabase.from("apartments").insert(row);
      if (error) return { ok: false, error: error.code === "23505" ? "An apartment with this ID or number already exists." : error.message };
    } else {
      const { error } = await supabase.from("apartments").update(row).eq("id", originalId ?? row.id);
      if (error) return { ok: false, error: error.code === "23505" ? "An apartment with this ID or number already exists." : error.message };
    }
    refreshPublicPages();
    return { ok: true, message: "Apartment saved." };
  } catch (err) {
    return fail(err);
  }
}

export async function quickUpdateApartment(id: string, patch: { status?: ApartmentStatus; price?: number }): Promise<ActionResult> {
  try {
    const supabase = await requireAdmin();
    const update: Record<string, unknown> = {};
    if (patch.status) {
      if (!["available", "reserved", "sold"].includes(patch.status)) return { ok: false, error: "Invalid status." };
      update.status = patch.status;
    }
    if (patch.price != null) {
      if (!Number.isFinite(patch.price) || patch.price < 0) return { ok: false, error: "Invalid price." };
      update.price = patch.price;
    }
    const { error } = await supabase.from("apartments").update(update).eq("id", id);
    if (error) return { ok: false, error: error.message };
    refreshPublicPages();
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Adds or updates apartments from a CSV import (matched by ID). Only the columns in the file are written,
 * so floor plans, galleries and 3D links already set in the dashboard are kept.
 */
export async function importApartments(input: unknown, columns: string[]): Promise<ActionResult> {
  try {
    const supabase = await requireAdmin();
    const parsed = importRowSchema.array().min(1).max(MAX_IMPORT_ROWS).safeParse(input);
    if (!parsed.success) return { ok: false, error: "Some rows are invalid. Check the file and try again." };
    const keepText = OPTIONAL_TEXT_COLUMNS.filter((c) => !columns.includes(c));
    const rows = parsed.data.map((r) => {
      const row: Record<string, unknown> = { ...r };
      for (const c of keepText) delete row[c];
      for (const c of OPTIONAL_TEXT_COLUMNS) if (row[c] === undefined) delete row[c];
      return row;
    });
    const { error } = await supabase.from("apartments").upsert(rows, { onConflict: "id" });
    if (error) {
      return {
        ok: false,
        error: error.code === "23505" ? "An apartment number in the file already belongs to another apartment ID. Fix the file or the existing apartment." : error.message,
      };
    }
    refreshPublicPages();
    return { ok: true, message: `Imported ${rows.length} apartment${rows.length === 1 ? "" : "s"}.` };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteApartment(id: string): Promise<ActionResult> {
  try {
    const supabase = await requireAdmin();
    const { error } = await supabase.from("apartments").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    refreshPublicPages();
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteInquiry(id: string): Promise<ActionResult> {
  try {
    const supabase = await requireAdmin();
    const { error } = await supabase.from("inquiries").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/inquiries");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function saveBuildingSettings(input: { modelUrl: string | null; meshMap: unknown }): Promise<ActionResult> {
  try {
    const supabase = await requireAdmin();
    const meshMap = meshMapSchema.safeParse(input.meshMap);
    if (!meshMap.success) return { ok: false, error: "Mesh mapping must look like { \"apartments\": { \"f1-a\": [\"MeshName\"] }, \"floors\": { \"1\": [\"MeshName\"] } }" };
    const modelUrl = input.modelUrl?.trim() || "";
    if (modelUrl && !modelUrl.startsWith("/") && !/^https?:\/\//.test(modelUrl)) return { ok: false, error: "Model URL must be absolute or start with /" };

    const rows = [
      { key: "building_model_url", value: modelUrl, updated_at: new Date().toISOString() },
      { key: "building_mesh_map", value: meshMap.data, updated_at: new Date().toISOString() },
    ];
    const { error } = await supabase.from("site_settings").upsert(rows, { onConflict: "key" });
    if (error) return { ok: false, error: error.message };
    refreshPublicPages();
    return { ok: true, message: "Building settings saved." };
  } catch (err) {
    return fail(err);
  }
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
