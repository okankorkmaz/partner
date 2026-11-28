import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tüm panel sayfaları kullanıcıya özel ve oturuma bağlı olduğundan
  // dinamik olarak işlenir; Cache Components kullanılmaz.
  poweredByHeader: false,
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
