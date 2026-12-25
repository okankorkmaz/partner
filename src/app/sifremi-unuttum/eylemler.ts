"use server";

import { SERVIS_EKSIK, supabaseServis } from "@/lib/supabase/servis";
import { sifreHatasi } from "@/lib/sifre";
import { girisKimligi } from "@/lib/telefon";
import { HIZ_SINIRI_MESAJI, SIZDIRILMIS_SIFRE_MESAJI, hizSiniri, tumOturumlariKapat, zayifSifreMi } from "@/lib/guvenlik";

export interface TalepDurumu {
  hata?: boolean;
  gonderildi?: boolean;
  eposta?: string;
}

/**
 * Talep yöneticilere iletilir; bu ekran kimseye bağlantı veya şifre vermez.
 * Hesabın var olup olmadığı dışarıya açıklanmaz: her durumda aynı yanıt döner.
 */
export async function sifreTalebiGonder(_o: TalepDurumu, form: FormData): Promise<TalepDurumu> {
  const kimlik = String(form.get("eposta") ?? "").trim().toLocaleLowerCase("tr-TR").slice(0, 254);
  if (kimlik.length < 2) return { hata: true, eposta: kimlik };
  // IP başına saatte en çok 5 talep. Sınır aşılsa da yanıt aynıdır.
  if (await hizSiniri("sifre_talebi", 5, 60 * 60)) {
    const servis = supabaseServis();
    if (servis) await servis.rpc("sifre_talebi_olustur", { p_e_posta: girisKimligi(kimlik) });
  }
  return { gonderildi: true, eposta: kimlik };
}

export interface YeniSifreDurumu {
  hata?: string;
  tamam?: boolean;
}

export async function yeniSifreKaydet(_o: YeniSifreDurumu, form: FormData): Promise<YeniSifreDurumu> {
  const token = String(form.get("token") ?? "");
  const sifre = String(form.get("sifre") ?? "");
  const tekrar = String(form.get("tekrar") ?? "");
  if (token.length < 32 || token.length > 128) return { hata: "Bağlantının süresi doldu. Yeni bir talep oluşturun." };
  if (!(await hizSiniri("sifre_yenile", 10, 60 * 60))) return { hata: HIZ_SINIRI_MESAJI };
  if (sifre !== tekrar) return { hata: "Şifreler eşleşmiyor." };

  const servis = supabaseServis();
  if (!servis) return { hata: SERVIS_EKSIK };

  const { data: bilgi } = await servis
    .from("sifre_talepleri")
    .select("kullanici_id, profiller!sifre_talepleri_kullanici_id_fkey(kullanici_adi)")
    .eq("token", token)
    .maybeSingle();
  const kullaniciAdi = (bilgi?.profiller as unknown as { kullanici_adi: string | null } | null)?.kullanici_adi;
  const kuralHatasi = sifreHatasi(sifre, kullaniciAdi);
  if (kuralHatasi) return { hata: kuralHatasi };

  // Bağlantı tek seferlik: token tek bir sorguda hem doğrulanır hem silinir.
  // Aynı bağlantı aynı anda iki kez gönderilse bile yalnızca biri başarılı olur.
  const { data: talep } = await servis
    .from("sifre_talepleri")
    .update({ durum: "tamamlandi", tamamlanma: new Date().toISOString(), token: null })
    .eq("token", token)
    .eq("durum", "baglanti_hazir")
    .gt("token_son", new Date().toISOString())
    .select("id, kullanici_id, e_posta")
    .maybeSingle();
  if (!talep) return { hata: "Bağlantının süresi doldu. Yeni bir talep oluşturun." };

  const { data: kullanici, error } = await servis.auth.admin.updateUserById(talep.kullanici_id, { password: sifre });
  if (error || !kullanici.user) {
    // Bağlantı boşa harcanmasın: şifre kabul edilmediyse bağlantıyı yeniden geçerli yap.
    await servis
      .from("sifre_talepleri")
      .update({ durum: "baglanti_hazir", tamamlanma: null, token })
      .eq("id", talep.id);
    if (zayifSifreMi(error)) return { hata: SIZDIRILMIS_SIFRE_MESAJI };
    return { hata: "Şifre güncellenemedi. Yöneticinizden yeni bir bağlantı isteyin." };
  }
  const eposta = (kullanici.user.email ?? talep.e_posta).toLowerCase();
  await servis.from("giris_denemeleri").delete().eq("e_posta", eposta);
  // Diğer cihazlardaki oturumları kapat.
  await tumOturumlariKapat(talep.kullanici_id, eposta, sifre);
  return { tamam: true };
}
