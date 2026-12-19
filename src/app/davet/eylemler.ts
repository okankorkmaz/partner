"use server";

import { SERVIS_EKSIK, supabaseServis } from "@/lib/supabase/servis";
import { cepTelefonuGecerli, sifreHatasi } from "@/lib/sifre";
import { HIZ_SINIRI_MESAJI, SIZDIRILMIS_SIFRE_MESAJI, hizSiniri, zayifSifreMi } from "@/lib/guvenlik";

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
    sifre: !!sifreHatasi(sifre),
    tekrar: sifre !== tekrar,
    kvkk: !kvkk,
  };
  const deger = { ad, soyad, tel };
  if (Object.values(alan).some(Boolean)) return { alan, deger, ...(alan.sifre && sifre ? { hata: sifreHatasi(sifre) ?? undefined } : {}) };
  if (token.length < 32 || token.length > 128) return { hata: "Bu davetin süresi dolmuş veya daha önce kullanılmış.", deger };
  if (!(await hizSiniri("davet", 10, 60 * 60))) return { hata: HIZ_SINIRI_MESAJI, deger };

  const servis = supabaseServis();
  if (!servis) return { hata: SERVIS_EKSIK, deger };

  // Davet tek seferlik: tek sorguda doğrulanır ve kullanıldı olarak işaretlenir.
  // Aynı bağlantı aynı anda iki kez gönderilse bile yalnızca biri hesap açar.
  const simdi = new Date().toISOString();
  const { data: davet } = await servis
    .from("davetler")
    .update({ kullanildi_tarihi: simdi })
    .eq("token", token)
    .eq("iptal", false)
    .is("kullanildi_tarihi", null)
    .gt("son_gecerlilik", simdi)
    .select("id, e_posta, rol, hitap, is_ortagi_id, klinik_id")
    .maybeSingle();
  if (!davet) {
    return { hata: "Bu davetin süresi dolmuş veya daha önce kullanılmış.", deger };
  }
  if (!["yonetici", "satis_yoneticisi", "berber"].includes(davet.rol)) {
    return { hata: "Bu davet geçersiz. Yöneticinize başvurun.", deger };
  }

  const adSoyad = `${ad} ${soyad}`;
  const { data: olusan, error } = await servis.auth.admin.createUser({
    email: davet.e_posta,
    password: sifre,
    email_confirm: true,
    app_metadata: { rol: davet.rol, aktif: true, klinik_id: davet.klinik_id },
    user_metadata: { ad_soyad: adSoyad },
  });
  if (error || !olusan.user) {
    await servis.from("davetler").update({ kullanildi_tarihi: null }).eq("id", davet.id);
    if (zayifSifreMi(error)) return { hata: SIZDIRILMIS_SIFRE_MESAJI, alan: { sifre: true }, deger };
    return { hata: "Hesap oluşturulamadı. Bu e-posta ile kayıtlı bir hesap olabilir; yöneticinize başvurun.", deger };
  }
  const uid = olusan.user.id;
  const telefon = tel.replace(/\D/g, "").replace(/^(\d{4})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4");

  // Auth kaydı oluşurken app_metadata henüz yazılmamış olabiliyor; tetikleyici profili
  // "hasta / pasif" açar. Rol, aktiflik ve kliniği davetten açıkça yazıyoruz.
  const { error: profilHatasi } = await servis
    .from("profiller")
    .update({ ad_soyad: adSoyad, telefon, hitap: davet.hitap, rol: davet.rol, aktif: true, klinik_id: davet.klinik_id })
    .eq("id", uid);
  if (profilHatasi) {
    return { hata: "Hesap oluşturuldu ama profil tamamlanamadı. Lütfen yöneticinize başvurun.", deger };
  }
  await servis
    .from("davetler")
    .update({ kullanici_id: uid })
    .eq("id", davet.id);
  if (davet.rol === "berber" && davet.is_ortagi_id) {
    await servis
      .from("is_ortaklari")
      .update({ kullanici_id: uid, durum: "aktif" })
      .eq("id", davet.is_ortagi_id)
      .eq("klinik_id", davet.klinik_id);
  }
  return { tamam: true, ad, rol: davet.rol };
}
