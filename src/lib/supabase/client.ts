"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "./env";

/** Browser client — uses only the public anon key; all access is governed by RLS. */
export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
