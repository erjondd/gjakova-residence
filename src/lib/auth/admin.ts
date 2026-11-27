import "server-only";

import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type AdminContext =
  | { status: "not-configured" }
  | { status: "signed-out" }
  | { status: "forbidden"; email: string | undefined }
  | { status: "ok"; email: string | undefined; supabase: Awaited<ReturnType<typeof createClient>> };

/** Resolves the current visitor's admin status (verified against Supabase on every call). */
export async function getAdminContext(): Promise<AdminContext> {
  if (!isSupabaseConfigured) return { status: "not-configured" };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "signed-out" };
  const { data: isAdmin, error } = await supabase.rpc("is_admin");
  if (error || !isAdmin) return { status: "forbidden", email: user.email };
  return { status: "ok", email: user.email, supabase };
}

/** For server actions: returns an authenticated admin Supabase client or throws. */
export async function requireAdmin() {
  const ctx = await getAdminContext();
  if (ctx.status !== "ok") throw new Error("Not authorised.");
  return ctx.supabase;
}
