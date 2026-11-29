"use server";

import { headers } from "next/headers";
import { supabaseServis } from "@/lib/supabase/servis";
import { FOTO_ACILARI, FOTO_KOVASI } from "@/lib/etiketler";

export type BasvuruGirdisi = {
  kod: string;
  ad_soyad: string;
  telefon: string;
  talep: string;
  /** hemen | uc_ay | on_iki_ay | bilgi */
  zaman: string;
  cinsiyet: string;
  /** Norwood "1"-"7" veya "Ludwig 1"-"Ludwig 3"; boş: emin değil */
  derece: string;
  /** Yıl olarak dökülme süresi; boş: belirtilmedi */
  sure: string;
  /** Yüklenecek fotoğrafların açıları (on, arka, sol, sag) */
  fotolar: string[];
  not: string;
  kvkk: boolean;
  /** Bal küpü alanı: gerçek kullanıcı görmez, dolu gelirse bot kabul edilir. */
  web_sitesi: string;
  /** Formun açıldığı an (ms). Çok hızlı gönderimler bot kabul edilir. */
  acilis: number;
};

export type FotoYuklemesi = { aci: string; yol: string; token: string };
export type BasvuruSonucu = { tamam: true; yuklemeler?: FotoYuklemesi[] } | { hata: string };

const EN_AZ_SURE_MS = 3000;

/** QR kodlu herkese açık başvuru formu. Giriş gerektirmez; kayıt sunucu anahtarıyla açılır. */
export async function basvuruGonder(g: BasvuruGirdisi): Promise<BasvuruSonucu> {
  // Bot gibi görünen gönderimlere başarılı yanıt verilir ama kayıt açılmaz.
  if (g.web_sitesi?.trim() || !Number.isFinite(g.acilis) || Date.now() - g.acilis < EN_AZ_SURE_MS) {
    return { tamam: true };
  }
  if (!g.kvkk) return { hata: "Devam etmek için aydınlatma metnini onaylayın." };
  const ad = (g.ad_soyad ?? "").trim();
  const rakam = (g.telefon ?? "").replace(/\D/g, "");
  if (ad.length < 3) return { hata: "Adınızı ve soyadınızı yazın." };
  if (rakam.length < 10 || rakam.length > 15) return { hata: "Geçerli bir telefon numarası yazın." };

  const servis = supabaseServis();
  if (!servis) return { hata: "Başvurunuz şu an alınamıyor. Lütfen daha sonra tekrar deneyin." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "").trim();

  const { data, error } = await servis.rpc("qr_basvuru", {
    p_kod: g.kod,
    p_ad_soyad: ad.slice(0, 120),
    p_telefon: (g.telefon ?? "").trim().slice(0, 30),
    p_talep: g.talep?.slice(0, 60) || null,
    p_zaman: g.zaman?.slice(0, 60) || null,
    p_not: g.not?.trim().slice(0, 1000) || null,
    p_kvkk: true,
    p_ip: ip || null,
    p_cinsiyet: g.cinsiyet === "erkek" || g.cinsiyet === "kadin" ? g.cinsiyet : null,
    p_derece: g.derece || null,
    p_sure: /^\d{1,2}$/.test(g.sure ?? "") ? Number(g.sure) : null,
  });
  if (error) {
    const m = error.message ?? "";
    if (/onay|telefon|Ad soyad/i.test(m)) return { hata: m };
    return { hata: "Başvurunuz şu an alınamıyor. Lütfen daha sonra tekrar deneyin." };
  }
  const durum = (data as { durum?: string } | null)?.durum;
  if (durum === "gecersiz_kod") return { hata: "Bu başvuru bağlantısı artık geçerli değil." };
  if (durum === "cok_fazla") return { hata: "Kısa sürede çok fazla başvuru yapıldı. Lütfen bir süre sonra tekrar deneyin." };

  // Yeni kayıt açıldıysa seçilen açılar için tek kullanımlık yükleme izinleri
  const id = (data as { id?: string } | null)?.id;
  const acilar = new Set(FOTO_ACILARI.map(([a]) => a));
  const istenen = [...new Set((g.fotolar ?? []).filter((a) => acilar.has(a)))];
  const yuklemeler: FotoYuklemesi[] = [];
  if (id && istenen.length) {
    for (const aci of istenen) {
      const yol = `${id}/${aci}`;
      const { data: izin } = await servis.storage.from(FOTO_KOVASI).createSignedUploadUrl(yol, { upsert: true });
      if (izin?.token) yuklemeler.push({ aci, yol, token: izin.token });
    }
  }
  return { tamam: true, yuklemeler };
}
