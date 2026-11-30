import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const isConfigured =
  Boolean(url && anonKey) &&
  !url?.includes("your-project") &&
  anonKey !== "your-anon-key";

/** Browser client only: never put a Supabase service-role key here. */
export const supabase = isConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
  : null;
