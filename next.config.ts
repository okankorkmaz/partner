import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tüm panel sayfaları kullanıcıya özel ve oturuma bağlı olduğundan
  // dinamik olarak işlenir; Cache Components kullanılmaz.
  poweredByHeader: false,
  // Tüm yanıtlara güvenlik başlıkları. İçerik güvenlik politikası (CSP) her istekte yeni
  // nonce gerektirdiği için src/proxy.ts içinde eklenir.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "Cross-Origin-Resource-Policy", value: "same-site" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          // Panel ve QR formları arama sonuçlarında görünmemeli (robots.txt de taramayı kapatır).
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        // Gizlilik ekranının başlığı ve açıklaması ziyaretçinin diline göre değişir.
        source: "/gizlilik",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        // Şifre yenileme ve davet bağlantıları gizli anahtar taşır: arama motorları dizinlemesin,
        // tarayıcı önbelleğe almasın, başka sitelere adres bilgisi gitmesin.
        source: "/:yol(sifre-yenile|davet|sifremi-unuttum|giris)/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  experimental: {
    // Açılmış sayfalar istemcide 30 sn tutulur: aynı sayfaya geri dönüş anında olur.
    // Kayıt değiştiren eylemler revalidatePath ile bu önbelleği zaten temizler.
    staleTimes: { dynamic: 30, static: 30 },
    // Fare bir bağlantının üzerine gelince sayfanın verisi de önceden yüklenir;
    // tıklandığında çoğu zaman hazır olur.
    dynamicOnHover: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
