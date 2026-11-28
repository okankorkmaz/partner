/**
 * Canlı Supabase projesinin herkese açık bağlantı bilgileri. Publishable anahtar
 * tarayıcıya zaten gönderilen, gizli olmayan bir anahtardır; erişim RLS ile korunur.
 * Ortam değişkeni tanımlıysa (ör. yerel geliştirme) o kullanılır.
 */
const VARSAYILAN_URL = "https://hebfiilfkvrgrceivfhc.supabase.co";
const VARSAYILAN_ANAHTAR = "sb_publishable_iIIBntAvM2yQpv0s4MgRdw_DUAqpbEa";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || VARSAYILAN_URL;
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  VARSAYILAN_ANAHTAR;

/** "Beni hatırla" seçilmediyse oturum çerezleri tarayıcı kapanınca silinir. */
export const HATIRLA_CEREZI = "crm_beni_hatirla";

export function cerezSecenekleri<T extends { maxAge?: number; expires?: Date }>(
  secenekler: T,
  hatirla: boolean,
): T {
  if (hatirla) return secenekler;
  const { maxAge: _m, expires: _e, ...kalan } = secenekler;
  void _m;
  void _e;
  return kalan as T;
}
