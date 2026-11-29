import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tüm panel sayfaları kullanıcıya özel ve oturuma bağlı olduğundan
  // dinamik olarak işlenir; Cache Components kullanılmaz.
  poweredByHeader: false,
  experimental: {
    // Sunucu (Tokyo) kullanıcıya uzak olduğundan, açılmış sayfalar istemcide 30 sn
    // tutulur: aynı sayfaya geri dönüş anında olur. Kayıt değiştiren eylemler
    // revalidatePath ile bu önbelleği zaten temizler.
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
