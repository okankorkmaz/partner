import { unstable_cache } from "next/cache";
import { supabaseServis } from "@/lib/supabase/servis";
import { dilGecerli, type Dil } from "./index";
import { sistemDiliniAyarla } from "./sunucu";

/** Ayarlar → Genel Ayarlar kaydedilince geçersiz kılınır. */
export const DIL_ETIKETI = "sistem-dili";

const oku = unstable_cache(
  async (): Promise<Dil> => {
    const servis = supabaseServis();
    if (!servis) return "tr";
    const { data } = await servis.from("ayarlar").select("deger").eq("anahtar", "genel").maybeSingle();
    const d = (data?.deger as { dil?: unknown } | null)?.dil;
    return dilGecerli(d) ? d : "tr";
  },
  ["sistem-dili"],
  { tags: [DIL_ETIKETI], revalidate: 600 },
);

/** Sistem varsayılan dilini okur ve sunucu okuyucusuna bildirir. */
export async function sistemDiliniYukle(): Promise<Dil> {
  let d: Dil = "tr";
  try {
    d = await oku();
  } catch {
    // Okunamazsa Türkçe.
  }
  sistemDiliniAyarla(d);
  return d;
}
