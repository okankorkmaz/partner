import type { MetadataRoute } from "next";

/**
 * Bu alan adı yalnızca CRM paneli ve QR başvuru formları için kullanılır; arama motorlarında
 * listelenecek herkese açık sayfa yoktur. Tüm site taramaya kapalıdır.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
