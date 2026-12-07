import { unstable_cache } from "next/cache";
import { MARKA_ETIKETI } from "@/lib/marka";
import { supabaseServis } from "@/lib/supabase/servis";
import type { SirketAyari } from "@/lib/eylemler/ayar";

/** Ayarlar → Şirket Bilgileri (oturumsuz sayfalar için servis anahtarıyla, önbellekli). */
export const sirketBilgisi = unstable_cache(
  async (): Promise<Partial<SirketAyari>> => {
    const servis = supabaseServis();
    if (!servis) return {};
    const { data } = await servis.from("ayarlar").select("deger").eq("anahtar", "sirket").maybeSingle();
    return (data?.deger as Partial<SirketAyari> | null) ?? {};
  },
  ["sirket-bilgisi"],
  { tags: [MARKA_ETIKETI], revalidate: 3600 },
);
