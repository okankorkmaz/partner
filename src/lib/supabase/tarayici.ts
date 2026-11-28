"use client";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./ortam";

export function supabaseTarayici() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
}
