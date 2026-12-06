import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./ortam";

/**
 * Yalnızca sunucu eylemlerinde kullanılan yönetici istemcisi (RLS'yi atlar).
 * Davetle hesap açma ve şifre yenileme için gereklidir. Anahtar tarayıcıya gönderilmez.
 */
export function supabaseServis() {
  const anahtar = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!anahtar) return null;
  return createClient(SUPABASE_URL, anahtar, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const SERVIS_EKSIK =
  "Sunucu yapılandırması eksik (SUPABASE_SECRET_KEY). Lütfen sistem yöneticinize bildirin.";
