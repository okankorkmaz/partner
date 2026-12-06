import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabase/ortam";
import { supabaseServis } from "./supabase/servis";

/** İsteği yapan istemcinin IP adresi (Vercel x-forwarded-for başlığını kendisi yazar). */
export async function istemciIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "").trim() || "bilinmiyor";
}

/** IP adresi veritabanına açık yazılmaz; yalnızca özeti tutulur. */
function ozet(metin: string) {
  return createHash("sha256").update(metin).digest("hex").slice(0, 32);
}

/**
 * IP başına hız sınırı. İzin verilirse true döner ve denemeyi sayar.
 * Veritabanı fonksiyonu henüz yoksa veya servis anahtarı tanımlı değilse işlemi engellemez
 * (hesap kilidi ve Supabase Auth'un kendi sınırları yine geçerlidir).
 */
export async function hizSiniri(islem: string, limit: number, saniye: number): Promise<boolean> {
  const servis = supabaseServis();
  if (!servis) return true;
  const ip = await istemciIp();
  const { data, error } = await servis.rpc("hiz_siniri_kontrol", {
    p_anahtar: `${islem}:${ozet(ip)}`,
    p_limit: limit,
    p_saniye: saniye,
  });
  if (error) return true;
  return data !== false;
}

export const HIZ_SINIRI_MESAJI = "Çok fazla deneme yapıldı. Lütfen bir süre sonra tekrar deneyin.";

/**
 * Şifre değiştikten sonra kullanıcının tüm cihazlardaki oturumlarını kapatır.
 * Veritabanı fonksiyonu yoksa (eski kurulum) yeni şifreyle geçici oturum açıp "global" çıkış yapar.
 */
export async function tumOturumlariKapat(kullaniciId: string, eposta: string, sifre: string) {
  const servis = supabaseServis();
  if (servis) {
    const { error } = await servis.rpc("kullanici_oturumlarini_kapat", { p_kullanici: kullaniciId });
    if (!error) return;
  }
  const gecici = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await gecici.auth.signInWithPassword({ email: eposta, password: sifre });
  if (!error) await gecici.auth.signOut({ scope: "global" });
}

export const SIZDIRILMIS_SIFRE_MESAJI =
  "Bu şifre daha önce bir veri sızıntısında görülmüş veya güvenlik kurallarını karşılamıyor. Başka bir şifre seçin.";

/** Supabase Auth şifreyi reddettiyse (ör. sızdırılmış şifre koruması) kullanıcıya gösterilecek metin. */
export function zayifSifreMi(hata: { code?: string; message?: string } | null | undefined) {
  if (!hata) return false;
  return hata.code === "weak_password" || /weak.?password|pwned|leaked/i.test(hata.message ?? "");
}
