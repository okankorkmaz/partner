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
}

/** Oturumdaki kullanıcının profili. Giriş yoksa giriş ekranına yönlendirir. */
export const oturumProfili = cache(async (): Promise<Profil> => {
  const supabase = await supabaseSunucu();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/giris");

  const { data: profil } = await supabase
    .from("profiller")
    .select("id, ad_soyad, e_posta, rol, aktif")
    .eq("id", uid)
    .single<Profil>();

  if (!profil || !profil.aktif) redirect("/auth/cikis?hata=pasif");
  return profil;
});
