"use client";

import { createClient } from "./client";
import { STORAGE_BUCKETS } from "./env";

type Bucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

/**
 * Uploads a file straight from the admin's browser to Supabase Storage (RLS: admins only)
 * and returns its public URL. Large GLB files never pass through the Next.js server.
 */
export async function uploadPublicFile(bucket: Bucket, file: File, folder: string) {
  const supabase = createClient();
  const safeName = file.name.toLowerCase().replace(/[^a-z0-9.\-_]+/g, "-");
  const path = `${folder}/${Date.now()}-${safeName}`;
  const contentType = file.name.toLowerCase().endsWith(".glb") ? "model/gltf-binary" : file.type || "application/octet-stream";
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType, upsert: false, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
