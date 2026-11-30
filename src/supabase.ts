import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const legacyAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const apiKey = publishableKey || legacyAnonKey;
const isConfigured =
  Boolean(url && apiKey) &&
  !url?.includes("your-project") &&
  apiKey !== "your-publishable-key" &&
  apiKey !== "your-anon-key";

/** Browser client only: never put a Supabase service-role key here. */
export const supabase = isConfigured
  ? createClient(url!, apiKey!, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
  : null;
