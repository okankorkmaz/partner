"use server";

import { supabaseServis } from "@/lib/supabase/servis";
import { istemciIp } from "@/lib/guvenlik";
import { AI_KATEGORILERI, DETAY_ETIKETI, kategoriGecerli } from "@/lib/estetik";

/**
 * AI temsili görsel (yalnızca burun estetiği, yan profil fotoğrafından).
 *
 * Servis: Black Forest Labs FLUX (AB bölgesi uç noktası api.eu.bfl.ai; veri AB içinde işlenir).
 * Açmak için: Ayarlar → Hizmet Kategorileri → "AI temsili görsel" ve sunucuda BFL_API_KEY.
 * İsteğe bağlı: BFL_MODEL (varsayılan flux-kontext-pro), BFL_API_URL (varsayılan https://api.eu.bfl.ai/v1).
 *
 * Fotoğraf yalnızca bu istek süresince sunucu belleğinde tutulur; hasta başvuruyu göndermezse
 * hiçbir yere kaydedilmez. Sonuç görseli tarayıcıya döner, hasta gönderirse gizli depoya yüklenir.
 */

export type AiSonucu = { tamam: true; gorsel: string } | { hata: string };

const PROFIL_TARIFI: Record<string, string> = {
  duz: "a straight, smooth nasal bridge with a refined, natural tip",
  kalkik: "a gently upturned tip with a slightly scooped, smooth bridge",
  klasik: "a classic straight profile with a balanced, defined tip",
  dogal_kavisli: "a natural, softly curved bridge with a slightly reduced hump",
  ince_uc: "a refined, narrower and more defined nasal tip with a straight bridge",
  kisa: "a slightly shorter nose with a subtly lifted tip",
};

const AZAMI_BAYT = 1_400_000; // ~1 MB görsel (base64 ile)
const BEKLEME_MS = 45_000;

export async function aiGorselOlustur(g: { kod: string; kategori: string; profil: string; foto: string; riza: boolean }): Promise<AiSonucu> {
  if (!g.riza) return { hata: "AI görseli için fotoğrafınızın bu amaçla işlenmesine onay vermeniz gerekir." };
  if (!kategoriGecerli(g.kategori) || !AI_KATEGORILERI.includes(g.kategori)) return { hata: "Bu işlem için AI görseli sunulmuyor." };
  if (!(g.profil in DETAY_ETIKETI.profil)) return { hata: "Önce beğendiğiniz burun profilini seçin." };
  const eslesme = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(g.foto ?? "");
  if (!eslesme || g.foto.length > AZAMI_BAYT) return { hata: "Fotoğraf okunamadı. JPG, PNG veya WEBP bir yan profil fotoğrafı seçin." };

  const anahtar = process.env.BFL_API_KEY;
  const servis = supabaseServis();
  if (!anahtar || !servis) return { hata: "AI görseli şu an kullanılamıyor. Başvurunuza fotoğrafsız veya AI görselsiz devam edebilirsiniz." };

  const { data: izin } = await servis.rpc("ai_gorsel_izni", { p_kod: g.kod, p_ip: await istemciIp() });
  if (izin === "kapali" || izin === "gecersiz_kod") return { hata: "AI görseli şu an kullanılamıyor. Başvurunuza fotoğrafsız veya AI görselsiz devam edebilirsiniz." };
  if (izin === "cok_fazla") return { hata: "Kısa sürede çok fazla görsel istendi. Lütfen bir süre sonra tekrar deneyin." };
  if (izin === "gunluk_sinir") return { hata: "Bugünkü AI görsel kotası doldu. Başvurunuza devam edebilirsiniz; ekibimiz sizinle görüşecek." };
  if (izin !== "tamam") return { hata: "AI görseli şu an kullanılamıyor. Başvurunuza fotoğrafsız veya AI görselsiz devam edebilirsiniz." };

  const taban = (process.env.BFL_API_URL || "https://api.eu.bfl.ai/v1").replace(/\/$/, "");
  const model = process.env.BFL_MODEL || "flux-kontext-pro";
  const istem =
    `Edit only the nose of the person in this side-profile photo so that it has ${PROFIL_TARIFI[g.profil]}. ` +
    "Keep the same person, identity, skin tone, skin texture, lighting, hair, eyes, lips, chin, background, clothing and camera angle unchanged. " +
    "Subtle, realistic, medically plausible result. No makeup changes, no beautification, no text, no watermark.";

  try {
    const baslangic = Date.now();
    const yanit = await fetch(`${taban}/${model}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", accept: "application/json", "x-key": anahtar },
      body: JSON.stringify({ prompt: istem, input_image: eslesme[2], output_format: "jpeg", safety_tolerance: 2 }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!yanit.ok) throw new Error(`gonderim ${yanit.status}`);
    const is = (await yanit.json()) as { id?: string; polling_url?: string };
    const yoklama = is.polling_url || (is.id ? `${taban}/get_result?id=${encodeURIComponent(is.id)}` : "");
    // Yalnızca BFL alan adlarına yoklama yapılır
    if (!yoklama || !/^https:\/\/([a-z0-9-]+\.)*bfl\.ai\//.test(yoklama)) throw new Error("yoklama adresi");

    while (Date.now() - baslangic < BEKLEME_MS) {
      await new Promise((r) => setTimeout(r, 1200));
      const s = await fetch(yoklama, { headers: { accept: "application/json", "x-key": anahtar }, signal: AbortSignal.timeout(10_000) });
      if (!s.ok) continue;
      const d = (await s.json()) as { status?: string; result?: { sample?: string } };
      if (d.status === "Ready" && d.result?.sample) {
        const ornek = d.result.sample;
        if (!/^https:\/\/([a-z0-9-]+\.)*bfl\.ai\//.test(ornek)) {
          throw new Error("sonuç adresi");
        }
        // Sonuç bağlantısı 10 dakikada geçersiz olur ve CORS desteklemez: sunucuda indirilir.
        const r = await fetch(ornek, { signal: AbortSignal.timeout(15_000) });
        if (!r.ok) throw new Error("indirme");
        const tip = r.headers.get("content-type")?.startsWith("image/png") ? "image/png" : "image/jpeg";
        const veri = Buffer.from(await r.arrayBuffer());
        if (veri.length > 6 * 1024 * 1024) throw new Error("boyut");
        return { tamam: true, gorsel: `data:${tip};base64,${veri.toString("base64")}` };
      }
      if (d.status && /Error|Failed|Moderated|Content/i.test(d.status)) {
        return { hata: "Bu fotoğraftan görsel üretilemedi. Yüzünüzün yandan net göründüğü başka bir fotoğraf deneyin." };
      }
    }
    return { hata: "Görsel zamanında hazırlanamadı. Lütfen tekrar deneyin veya başvurunuza devam edin." };
  } catch {
    return { hata: "AI görseli şu an oluşturulamadı. Başvurunuza devam edebilirsiniz." };
  }
}
