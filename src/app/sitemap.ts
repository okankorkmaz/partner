import type { MetadataRoute } from "next";
import { KATEGORILER, type Kategori } from "@/lib/estetik";
import { SITE_DILLERI, SITE_URL, sayfaYolu } from "@/lib/site/ayar";

/** Tanıtım sayfaları, her dil karşılığı hreflang olarak eklenir. */
export default function sitemap(): MetadataRoute.Sitemap {
  const sayfalar: (Kategori | undefined)[] = [undefined, ...KATEGORILER];
  return sayfalar.flatMap((k) =>
    SITE_DILLERI.map((dil) => ({
      url: SITE_URL + sayfaYolu(dil, k),
      changeFrequency: "monthly" as const,
      priority: k ? 0.8 : 1,
      alternates: { languages: Object.fromEntries(SITE_DILLERI.map((d) => [d, SITE_URL + sayfaYolu(d, k)])) },
    })),
  );
}
