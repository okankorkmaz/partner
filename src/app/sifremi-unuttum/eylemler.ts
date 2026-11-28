"use server";

import { headers } from "next/headers";
import { supabaseSunucu } from "@/lib/supabase/sunucu";

export interface SifirlamaDurumu {
  hata?: string;
  gonderildi?: boolean;
}

export async function sifirlamaIste(_o: SifirlamaDurumu, form: FormData): Promise<SifirlamaDurumu> {
  const eposta = String(form.get("eposta") ?? "").trim();
  if (!eposta.includes("@")) return { hata: "Lütfen geçerli bir e-posta adresi girin." };
  const h = await headers();
  const koken = h.get("origin") ?? `https://${h.get("host")}`;
  const supabase = await supabaseSunucu();
  await supabase.auth.resetPasswordForEmail(eposta, {
    redirectTo: `${koken}/auth/callback?sonraki=/sifre-yenile`,
  });
  // Hesabın var olup olmadığı açığa çıkarılmaz.
  return { gonderildi: true };
}

export async function sifreGuncelle(_o: SifirlamaDurumu, form: FormData): Promise<SifirlamaDurumu> {
  const sifre = String(form.get("sifre") ?? "");
  const tekrar = String(form.get("tekrar") ?? "");
  if (sifre.length < 8) return { hata: "Şifre en az 8 karakter olmalıdır." };
  if (sifre !== tekrar) return { hata: "Şifreler birbiriyle eşleşmiyor." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.auth.updateUser({ password: sifre });
  if (error) return { hata: "Şifre güncellenemedi. Bağlantının süresi dolmuş olabilir." };
  return { gonderildi: true };
}
