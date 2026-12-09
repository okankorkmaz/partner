import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site/ayar";

/**
 * Yalnızca tanıtım sayfaları (/tr, /en) ve gizlilik metni taranır. CRM paneli, başvuru formu ve
 * giriş/şifre sayfaları kapalıdır; bu sayfalar ayrıca X-Robots-Tag: noindex başlığı taşır (src/proxy.ts).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/$", "/tr", "/en", "/gizlilik", "/_next/static/", "/_next/image", "/favicon.ico"],
        disallow: ["/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
