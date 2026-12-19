import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseSunucu } from "./supabase/sunucu";
import type { Rol } from "./etiketler";

export interface Profil {
  id: string;
  ad_soyad: string;
  e_posta: string | null;
  rol: Rol;
  aktif: boolean;
  hitap: string | null;
  /** Kullanıcının kliniği (migration 029). Kliniksiz hesap hiçbir veri göremez. */
  klinik_id: string | null;
}

export const PERSONEL_ROLLERI: Rol[] = ["ana_yonetici", "yonetici", "satis_yoneticisi"];

/** Oturumdaki kullanıcının profili. Giriş yoksa giriş ekranına yönlendirir. */
export const oturumProfili = cache(async (): Promise<Profil> => {
  const supabase = await supabaseSunucu();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/giris");

  const { data: profil } = await supabase
    .from("profiller")
    .select("id, ad_soyad, e_posta, rol, aktif, hitap, klinik_id")
    .eq("id", uid)
    .single<Profil>();

  if (!profil || !profil.aktif || !profil.klinik_id) redirect("/auth/cikis?hata=pasif");
  return profil;
});

/** Süper admin (Ana Yönetici): tüm verileri görür; Ayarlar, Kullanıcılar, Raporlar yalnızca ona açıktır. */
export function yoneticiMi(p: Pick<Profil, "rol">) {
  return p.rol === "ana_yonetici";
}

/** Yalnızca kendi kayıtlarını gören personel (Yönetici ve Satış Yöneticisi). */
export const SATIS_ROLLERI: Rol[] = ["yonetici", "satis_yoneticisi"];
export function satisciMi(p: Pick<Profil, "rol">) {
  return SATIS_ROLLERI.includes(p.rol);
}

/** "Okan Bey", hitap yoksa ad soyad */
export function hitapliAd(p: Pick<Profil, "ad_soyad" | "hitap">) {
  const ilk = p.ad_soyad.split(" ")[0] ?? p.ad_soyad;
  return p.hitap ? `${ilk} ${p.hitap}` : p.ad_soyad;
}
