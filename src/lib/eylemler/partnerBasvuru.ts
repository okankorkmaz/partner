"use server";

import { supabaseServis } from "@/lib/supabase/servis";
import { istemciIp } from "@/lib/guvenlik";
import { aktifDil } from "@/lib/i18n";
import { klinikKoduGecerli } from "@/lib/klinik";

export type PartnerBasvuruGirdisi = {
  /** berber | guzellik_merkezi | influencer | diger */
  isletme_turu: string;
  isletme_adi: string;
  ad_soyad: string;
  telefon: string;
  /** ISO 3166-1 alfa-2 */
  ulke: string;
  sehir: string;
  not: string;
  /** Broşür / kampanya etiketi (QR bağlantısındaki ?kaynak=) */
  kaynak?: string;
  /** Başvurunun düşeceği klinik (bağlantıdaki ?klinik=); yoksa 1 numaralı klinik. */
  klinik?: string | null;
  kvkk: boolean;
  /** Bal küpü alanı: gerçek kullanıcı görmez, dolu gelirse bot kabul edilir. */
  web_sitesi: string;
  /** Formun açıldığı an (ms). Çok hızlı gönderimler bot kabul edilir. */
  acilis: number;
};

export type PartnerBasvuruSonucu = { tamam: true } | { hata: string };

const EN_AZ_SURE_MS = 3000;
const TURLER = ["berber", "guzellik_merkezi", "influencer", "diger"];

/** Broşürdeki QR kodla açılan herkese açık partner başvurusu. Kayıt sunucu anahtarıyla açılır. */
export async function partnerBasvuruGonder(g: PartnerBasvuruGirdisi): Promise<PartnerBasvuruSonucu> {
  // Bot gibi görünen gönderimlere başarılı yanıt verilir ama kayıt açılmaz.
  if (g.web_sitesi?.trim() || !Number.isFinite(g.acilis) || Date.now() - g.acilis < EN_AZ_SURE_MS) {
    return { tamam: true };
  }
  if (!g.kvkk) return { hata: "Devam etmek için aydınlatma metnini onaylayın." };
  if (!TURLER.includes(g.isletme_turu)) return { hata: "İşletme türünü seçin." };
  const isletme = (g.isletme_adi ?? "").trim();
  const ad = (g.ad_soyad ?? "").trim();
  const rakam = (g.telefon ?? "").replace(/\D/g, "");
  if (isletme.length < 2) return { hata: "İşletme adını yazın." };
  if (ad.length < 3) return { hata: "Adınızı ve soyadınızı yazın." };
  if (rakam.length < 10 || rakam.length > 15) return { hata: "Geçerli bir telefon numarası yazın." };
  if (!(g.sehir ?? "").trim()) return { hata: "Şehir yazın." };

  const servis = supabaseServis();
  if (!servis) return { hata: "Başvurunuz şu an alınamıyor. Lütfen daha sonra tekrar deneyin." };

  const { data, error } = await servis.rpc("ortak_basvuru", {
    p_isletme_turu: g.isletme_turu,
    p_isletme_adi: isletme.slice(0, 120),
    p_ad_soyad: ad.slice(0, 120),
    p_telefon: (g.telefon ?? "").trim().slice(0, 30),
    p_ulke: /^[A-Za-z]{2}$/.test(g.ulke ?? "") ? g.ulke.toUpperCase() : "TR",
    p_sehir: g.sehir.trim().slice(0, 80),
    p_not: g.not?.trim().slice(0, 1000) || null,
    p_kaynak: g.kaynak?.trim().slice(0, 40) || null,
    p_kvkk: true,
    p_ip: await istemciIp(),
    p_dil: aktifDil(),
    p_klinik: klinikKoduGecerli(g.klinik) ? g.klinik : null,
  });
  if (error) {
    const m = error.message ?? "";
    if (/onay|telefon|Ad soyad|İşletme adını/i.test(m)) return { hata: m };
    return { hata: "Başvurunuz şu an alınamıyor. Lütfen daha sonra tekrar deneyin." };
  }
  if ((data as { durum?: string } | null)?.durum === "cok_fazla") {
    return { hata: "Kısa sürede çok fazla başvuru yapıldı. Lütfen bir süre sonra tekrar deneyin." };
  }
  return { tamam: true };
}
