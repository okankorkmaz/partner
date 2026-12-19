import "server-only";
import { unstable_cache } from "next/cache";
import { supabaseServis } from "@/lib/supabase/servis";
import { klinikKoduGecerli } from "@/lib/klinik";

/**
 * Herkese açık bağlantıdaki klinik kodundan klinik (oturumsuz sayfalar için servis anahtarıyla).
 * Bulunamazsa veya klinik askıdaysa null.
 */
export const klinikKodundan = unstable_cache(
  async (kod: string): Promise<{ id: string; kod: string; ad: string } | null> => {
    if (!klinikKoduGecerli(kod)) return null;
    const servis = supabaseServis();
    if (!servis) return null;
    const { data } = await servis
      .from("klinikler")
      .select("id, kod, ad")
      .eq("kod", kod)
      .in("durum", ["deneme", "aktif"])
      .maybeSingle();
    return (data as { id: string; kod: string; ad: string } | null) ?? null;
  },
  ["klinik-kodu"],
  { revalidate: 600 },
);
