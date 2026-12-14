import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const globalForSupabase = globalThis as typeof globalThis & {
  __dhlBrowserSupabase?: SupabaseClient;
  __dhlServerSupabaseAdmin?: SupabaseClient;
};

// Singleton browser client for Realtime & client-side reads
export const supabase: SupabaseClient =
  globalForSupabase.__dhlBrowserSupabase ??
  createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storageKey: "dhl-tracker-browser-auth",
    },
  });

if (typeof window !== "undefined") {
  globalForSupabase.__dhlBrowserSupabase = supabase;
}

// Server-only admin client (reused on server, never uses anon key with same storage key)
export const supabaseAdmin: SupabaseClient =
  typeof window === "undefined"
    ? (globalForSupabase.__dhlServerSupabaseAdmin ??= createClient(
        supabaseUrl,
        supabaseServiceKey || supabaseAnonKey,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
            storageKey: "dhl-tracker-server-auth",
          },
        }
      ))
    : supabase;