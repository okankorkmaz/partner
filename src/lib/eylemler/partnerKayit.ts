"use server";

import { supabaseServis } from "@/lib/supabase/servis";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { HIZ_SINIRI_MESAJI, SIZDIRILMIS_SIFRE_MESAJI, hizSiniri, istemciIp, zayifSifreMi } from "@/lib/guvenlik";
import { aktifDil } from "@/lib/i18n";
import { klinikKoduGecerli } from "@/lib/klinik";
import { sifreHatasi } from "@/lib/sifre";
import { telefonGecerli, telefonNormallestir } from "@/lib/telefon";

export type PartnerKayitGirdisi = {
  /** berber | guzellik_merkezi | influencer | diger */
  isletme_turu: string;
  isletme_adi: string;
  ad_soyad: string;
  telefon: string;
  /** ISO 3166-1 alfa-2 */
  ulke: string;
  sehir: string;
  sifre: string;
  /** Broşür / kampanya etiketi (QR bağlantısındaki ?kaynak=) */
  kaynak?: string;
  /** Üyeliğin açılacağı klinik (bağlantıdaki ?klinik=); yoksa 1 numaralı klinik. */
  klinik?: string | null;
  kvkk: boolean;
  /** Bal küpü alanı: gerçek kullanıcı görmez, dolu gelirse bot kabul edilir. */
  web_sitesi: string;
  /** Formun açıldığı an (ms). Çok hızlı gönderimler bot kabul edilir. */
  acilis: number;
};

/** girisli: hesap açıldı ve bu tarayıcıda oturum başlatıldı. */
export type PartnerKayitSonucu = { tamam: true; girisli: boolean } | { hata: string };

const EN_AZ_SURE_MS = 3000;
const TURLER = ["berber", "guzellik_merkezi", "influencer", "diger"];
const ACILAMADI = "Hesabınız şu an açılamadı. Lütfen biraz sonra tekrar deneyin.";
const KAYITLI = "Bu telefon numarası zaten kayıtlı. Hesabınız varsa giriş yapın; yoksa bizimle iletişime geçin.";

/**
 * Broşürdeki QR kodla açılan herkese açık iş ortağı üyeliği: hesabı açar, iş ortağı kaydını
 * bağlar ve oturumu başlatır. Giriş adı telefon numarasıdır; komisyon sonradan girilir.
 */
export async function partnerKayitOl(g: PartnerKayitGirdisi): Promise<PartnerKayitSonucu> {
  if (g.web_sitesi?.trim() || !Number.isFinite(g.acilis) || Date.now() - g.acilis < EN_AZ_SURE_MS) return { hata: ACILAMADI };
  if (!g.kvkk) return { hata: "Devam etmek için aydınlatma metnini onaylayın." };
  if (!TURLER.includes(g.isletme_turu)) return { hata: "İşletme türünü seçin." };
  const isletme = String(g.isletme_adi ?? "").trim().slice(0, 120);
  const ad = String(g.ad_soyad ?? "").trim().slice(0, 120);
  const telefon = String(g.telefon ?? "").trim().slice(0, 30);
  const sehir = String(g.sehir ?? "").trim().slice(0, 80);
  const sifre = String(g.sifre ?? "");
  if (isletme.length < 2) return { hata: "İşletme adını yazın." };
  if (ad.length < 3) return { hata: "Adınızı ve soyadınızı yazın." };
  if (!telefonGecerli(telefon)) return { hata: "Geçerli bir telefon numarası yazın." };
  if (!sehir) return { hata: "Şehir yazın." };
  const girisAdi = telefonNormallestir(telefon);
  if (sifre.includes(girisAdi)) return { hata: "Şifre telefon numaranızı içermemelidir." };
  const sifreSorunu = sifreHatasi(sifre);
  if (sifreSorunu) return { hata: sifreSorunu };

  // Başarısız denemeler de sayılır: numara deneyerek kimin kayıtlı olduğu taranamasın.
  if (!(await hizSiniri("partner_kayit", 10, 60 * 60))) return { hata: HIZ_SINIRI_MESAJI };
  const servis = supabaseServis();
  if (!servis) return { hata: ACILAMADI };

  // Hesap etkin olmadan açılır; ortak_kayit iş ortağı kaydını bağlayınca etkinleştirir.
  const eposta = `${girisAdi}@proje1.local`;
  const { data: olusan, error } = await servis.auth.admin.createUser({
    email: eposta,
    password: sifre,
    email_confirm: true,
    app_metadata: { rol: "berber", aktif: false },
    user_metadata: { ad_soyad: ad, dil: aktifDil() },
  });
  if (error || !olusan.user) {
    if (zayifSifreMi(error)) return { hata: SIZDIRILMIS_SIFRE_MESAJI };
    return { hata: /already|exists|registered/i.test(error?.message ?? "") ? KAYITLI : ACILAMADI };
  }
  const uid = olusan.user.id;

  const { data, error: kayitHatasi } = await servis.rpc("ortak_kayit", {
    p_kullanici: uid,
    p_isletme_turu: g.isletme_turu,
    p_isletme_adi: isletme,
    p_ad_soyad: ad,
    p_telefon: telefon,
    p_ulke: /^[A-Za-z]{2}$/.test(g.ulke ?? "") ? g.ulke.toUpperCase() : "TR",
    p_sehir: sehir,
    p_kaynak: g.kaynak?.trim().slice(0, 40) || null,
    p_kvkk: true,
    p_ip: await istemciIp(),
    p_dil: aktifDil(),
    p_klinik: klinikKoduGecerli(g.klinik) ? g.klinik : null,
  });
  const durum = (data as { durum?: string } | null)?.durum;
  if (kayitHatasi || durum !== "olusturuldu") {
    // Kayıt açılmadı: hesabı geri al. (Kayıt aslında açıldıysa veritabanı silmeye izin vermez.)
    await servis.auth.admin.deleteUser(uid);
    if (durum === "cok_fazla") return { hata: "Kısa sürede çok fazla başvuru yapıldı. Lütfen bir süre sonra tekrar deneyin." };
    return { hata: durum === "kayitli" || kayitHatasi?.code === "23505" ? KAYITLI : ACILAMADI };
  }

  // Tarayıcıda başka bir hesap açıksa (ör. formu deneyen personel) o oturum bozulmaz.
  const supabase = await supabaseSunucu();
  const { data: oturum } = await supabase.auth.getClaims();
  if (oturum?.claims?.sub) return { tamam: true, girisli: false };
  const { error: girisHatasi } = await supabase.auth.signInWithPassword({ email: eposta, password: sifre });
  return { tamam: true, girisli: !girisHatasi };
}
