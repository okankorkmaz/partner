"use server";

import { cookies } from "next/headers";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { DIL_CEREZI, dilGecerli, type Dil } from "@/lib/i18n";

const BIR_YIL = 60 * 60 * 24 * 365;

export async function dilCereziYaz(dil: Dil) {
  const cerezler = await cookies();
  cerezler.set(DIL_CEREZI, dil, { path: "/", sameSite: "lax", maxAge: BIR_YIL, secure: process.env.NODE_ENV === "production" });
}

/** Kullanıcının arayüz dilini değiştirir: çerez + (oturum varsa) hesabın kendi tercihi. */
export async function dilDegistir(dil: string): Promise<{ tamam: true } | { hata: string }> {
  if (!dilGecerli(dil)) return { hata: "Geçersiz dil." };
  await dilCereziYaz(dil);
  try {
    const supabase = await supabaseSunucu();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) await supabase.auth.updateUser({ data: { dil } });
  } catch {
    // Tercih yalnızca bu tarayıcıda kalır.
  }
  return { tamam: true };
}
