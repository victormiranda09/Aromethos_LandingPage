import { createClient } from "@supabase/supabase-js";

export function getSupabase() {
  let url = process.env.SUPABASE_URL?.trim();
  let key = process.env.SUPABASE_ANON_KEY?.trim();

  // Compatibilidade temporária: usar sempre um par completo da mesma configuração.
  if (!url || !key) {
    url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  }
  if (!url || !key) throw new Error("Missing Supabase configuration");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
