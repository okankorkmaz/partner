"use server";

import { SERVIS_EKSIK, supabaseServis } from "@/lib/supabase/servis";
import { DAVET_SIFRE_KURALLARI, cepTelefonuGecerli, sifreGecerli } from "@/lib/sifre";

export interface DavetDurumu {
  hata?: string;
  alan?: Partial<Record<"ad" | "soyad" | "tel" | "sifre" | "tekrar" | "kvkk", boolean>>;
  tamam?: boolean;
  ad?: string;
  rol?: string;
  deger?: { ad: string; soyad: string; tel: string };
}

export async function davetiKabulEt(_o: DavetDurumu, form: FormData): Promise<DavetDurumu> {
  const token = String(form.get("token") ?? "");
  const ad = String(form.get("ad") ?? "").trim();
  const soyad = String(form.get("soyad") ?? "").trim();
  const tel = String(form.get("tel") ?? "").trim();
  const sifre = String(form.get("sifre") ?? "");
  const tekrar = String(form.get("tekrar") ?? "");
  const kvkk = form.get("kvkk") === "on";

  const alan = {
    ad: !ad,
    soyad: !soyad,
    tel: !cepTelefonuGecerli(tel),
    sifre: !sifreGecerli(sifre, DAVET_SIFRE_KURALLARI),
    tekrar: sifre !== tekrar,
    kvkk: !kvkk,
  };
  const deger = { ad, soyad, tel };
  if (Object.values(alan).some(Boolean)) return { alan, deger };

  const servis = supabaseServis();
  if (!servis) return { hata: SERVIS_EKSIK, deger };

  const { data: davet } = await servis
    .from("davetler")
    .select("id, e_posta, rol, hitap, is_ortagi_id, son_gecerlilik, kullanildi_tarihi, iptal")
    .eq("token", token)
    .maybeSingle();
  if (!davet || davet.iptal || davet.kullanildi_tarihi || new Date(davet.son_gecerlilik) < new Date()) {
    return { hata: "Bu davetin süresi dolmuş veya daha önce kullanılmış.", deger };
  }

  const adSoyad = `${ad} ${soyad}`;
  const { data: olusan, error } = await servis.auth.admin.createUser({
    email: davet.e_posta,
    password: sifre,
    email_confirm: true,
    app_metadata: { rol: davet.rol, aktif: true },
    user_metadata: { ad_soyad: adSoyad },
  });
  if (error || !olusan.user) {
    return { hata: "Hesap oluşturulamadı. Bu e-posta ile kayıtlı bir hesap olabilir; yöneticinize başvurun.", deger };
  }
  const uid = olusan.user.id;
  const telefon = tel.replace(/\D/g, "").replace(/^(\d{4})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4");

  // Auth kaydı oluşurken app_metadata henüz yazılmamış olabiliyor; tetikleyici profili
  // "müşteri / pasif" açar. Rol ve aktifliği davetten açıkça yazıyoruz.
  const { error: profilHatasi } = await servis
    .from("profiller")
    .update({ ad_soyad: adSoyad, telefon, hitap: davet.hitap, rol: davet.rol, aktif: true })
    .eq("id", uid);
  if (profilHatasi) {
    return { hata: "Hesap oluşturuldu ama profil tamamlanamadı. Lütfen yöneticinize başvurun.", deger };
  }
  await servis
    .from("davetler")
    .update({ kullanildi_tarihi: new Date().toISOString(), kullanici_id: uid })
    .eq("id", davet.id);
  if (davet.rol === "berber" && davet.is_ortagi_id) {
    await servis.from("is_ortaklari").update({ kullanici_id: uid, durum: "aktif" }).eq("id", davet.is_ortagi_id);
  }
  return { tamam: true, ad, rol: davet.rol };
}
