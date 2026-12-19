import { unstable_cache } from "next/cache";
import { supabaseServis } from "@/lib/supabase/servis";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { VARSAYILAN_KLINIK_ID } from "@/lib/klinik";

export const VARSAYILAN_MARKA = "Proje 1";
/** Ayarlar → Şirket bilgileri kaydedilince bu etiket geçersiz kılınır. */
export const MARKA_ETIKETI = "marka";

function ayikla(deger: unknown) {
  const m = (deger as { marka?: unknown } | null)?.marka;
  return typeof m === "string" && m.trim() ? m.trim() : null;
}

/** Servis anahtarıyla okunur; giriş sayfası ve QR formu gibi oturumsuz ekranlarda da çalışır. */
const servistenOku = unstable_cache(
  async (klinikId: string) => {
    const servis = supabaseServis();
    if (!servis) return null;
    const { data } = await servis.from("ayarlar").select("deger").eq("klinik_id", klinikId).eq("anahtar", "sirket").maybeSingle();
    return ayikla(data?.deger);
  },
  ["marka-adi"],
  { tags: [MARKA_ETIKETI], revalidate: 3600 },
);

/**
 * Ayarlar → Şirket bilgileri'ndeki marka adı. Okunamazsa "Proje 1".
 * Klinik verilmezse 1 numaralı kliniğin adı (oturumsuz sayfalar).
 */
export async function markaAdi(klinikId: string | null = VARSAYILAN_KLINIK_ID): Promise<string> {
  try {
    const m = await servistenOku(klinikId ?? VARSAYILAN_KLINIK_ID);
    if (m) return m;
    if (!supabaseServis()) {
      // Servis anahtarı yoksa en azından personel oturumunda kendi yetkisiyle okunur.
      const supabase = await supabaseSunucu();
      const { data } = await supabase.from("ayarlar").select("deger").eq("anahtar", "sirket").maybeSingle();
      return ayikla(data?.deger) ?? VARSAYILAN_MARKA;
    }
  } catch {
    // Okuma hatasında varsayılan ad gösterilir.
  }
  return VARSAYILAN_MARKA;
}
