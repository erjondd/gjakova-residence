export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when the public Supabase URL and anon key are configured. */
export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && !supabaseUrl.includes("YOUR-PROJECT"),
);

export const STORAGE_BUCKETS = {
  floorPlans: "floor-plans",
  gallery: "gallery",
  models: "models",
} as const;
