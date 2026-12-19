/**
 * Çok klinikli yapı (migration 029). Her kullanıcı tek bir kliniğe bağlıdır ve
 * veritabanı (RLS) yalnızca o kliniğin verisini gösterir.
 *
 * 1 numaralı klinik (Fynda): bugünkü tüm veri. Oturumsuz sayfalar (giriş, gizlilik,
 * partner başvurusu bağlantısında klinik kodu yoksa) bu kliniğin bilgisini kullanır.
 */
export const VARSAYILAN_KLINIK_ID = "00000000-0000-4000-8000-000000000001";
export const VARSAYILAN_KLINIK_KODU = "fynda";

/** Herkese açık bağlantılardaki klinik kodu biçimi (klinikler.kod ile aynı kural). */
export function klinikKoduGecerli(kod: string | null | undefined): kod is string {
  return !!kod && /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(kod);
}
