import type { Kategori } from "@/lib/estetik";

/**
 * Herkese açık tanıtım sitesi (arama motorlarında görünen sayfalar).
 * CRM paneli giriş arkasındadır ve dizinlenmez; bu sayfalar /tr ve /en altında yayınlanır.
 * Tek kanonik alan adı www.fyndahealthclinic.com'dur; .com.tr alan adı buraya kalıcı yönlenir (src/proxy.ts).
 */
export const SITE_URL = (process.env.SITE_URL || "https://www.fyndahealthclinic.com").replace(/\/$/, "");
export const SITE_ADI = "Fynda Health Clinic";

export type SiteDili = "tr" | "en";
export const SITE_DILLERI: SiteDili[] = ["tr", "en"];
/** hreflang x-default: uluslararası ziyaretçiler için İngilizce */
export const VARSAYILAN_SITE_DILI: SiteDili = "en";
/** Proxy'nin kök yerleşime bildirdiği başlık: herkese açık sayfa ve dili */
export const SITE_DIL_BASLIGI = "x-site-dil";

/** Kategori → her dilde adres parçası (slug). Anahtarlar CRM kategorileriyle aynıdır. */
export const KATEGORI_SLUG: Record<Kategori, Record<SiteDili, string>> = {
  sac: { tr: "sac-ekimi", en: "hair-transplant" },
  burun: { tr: "burun-estetigi", en: "rhinoplasty" },
  gogus: { tr: "meme-estetigi", en: "breast-aesthetic-surgery" },
  dis: { tr: "dis-tedavileri", en: "dental-treatments" },
  obezite: { tr: "obezite-cerrahisi", en: "obesity-surgery" },
};

export const sayfaYolu = (dil: SiteDili, kategori?: Kategori) => (kategori ? `/${dil}/${KATEGORI_SLUG[kategori][dil]}` : `/${dil}`);

export function slugdanKategori(dil: SiteDili, slug: string): Kategori | null {
  const bulunan = (Object.keys(KATEGORI_SLUG) as Kategori[]).find((k) => KATEGORI_SLUG[k][dil] === slug);
  return bulunan ?? null;
}

/** Bir sayfanın tüm dil karşılıkları (hreflang). */
export function dilKarsiliklari(kategori?: Kategori): Record<string, string> {
  const d: Record<string, string> = {};
  for (const dil of SITE_DILLERI) d[dil] = SITE_URL + sayfaYolu(dil, kategori);
  d["x-default"] = SITE_URL + sayfaYolu(VARSAYILAN_SITE_DILI, kategori);
  return d;
}

/**
 * Başvuru formu: panelde "Web Sitesi" adlı bir iş ortağı açılıp QR kodu SITE_BASVURU_KODU ortam
 * değişkenine yazılırsa sitedeki başvuru düğmeleri mevcut QR formunu açar ve başvurular
 * hasta adayı havuzuna "Web Sitesi" kaynağıyla düşer. Tanımlı değilse telefon bağlantısı gösterilir.
 */
export function basvuruAdresi(kategori?: Kategori): string | null {
  const kod = process.env.SITE_BASVURU_KODU?.trim();
  if (!kod) return null;
  return `/basvuru/${encodeURIComponent(kod)}${kategori ? `?k=${kategori}` : ""}`;
}
