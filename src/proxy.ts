import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { HATIRLA_CEREZI, SUPABASE_KEY, SUPABASE_URL, cerezSecenekleri } from "@/lib/supabase/ortam";

/** Giriş gerektirmeyen sayfalar */
const ACIK_YOLLAR = ["/giris", "/sifremi-unuttum", "/sifre-yenile", "/davet", "/auth", "/basvuru"];

const EKSIK_AYAR_SAYFASI = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Yapılandırma eksik</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#F4F5F8;font-family:system-ui,sans-serif;color:#0F1E3D">
<main style="max-width:520px;background:#fff;border:1px solid #E3E6EC;border-radius:16px;padding:32px;margin:20px">
<h1 style="margin:0 0 8px;font-size:22px">Sunucu yapılandırması eksik</h1>
<p style="margin:0;line-height:1.6;color:#46516A">Supabase bağlantı bilgileri bu dağıtımda tanımlı değil. Vercel proje ayarlarında
<b>NEXT_PUBLIC_SUPABASE_URL</b> ve <b>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</b> değişkenlerinin bu ortam (Production / Preview) için
eklendiğini kontrol edip dağıtımı yeniden başlatın.</p></main></body></html>`;

export async function proxy(istek: NextRequest) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return new NextResponse(EKSIK_AYAR_SAYFASI, {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  let yanit = NextResponse.next({ request: istek });
  const hatirla = istek.cookies.get(HATIRLA_CEREZI)?.value !== "0";

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return istek.cookies.getAll();
      },
      setAll(yazilacaklar) {
        yazilacaklar.forEach(({ name, value }) => istek.cookies.set(name, value));
        yanit = NextResponse.next({ request: istek });
        yazilacaklar.forEach(({ name, value, options }) =>
          yanit.cookies.set(name, value, cerezSecenekleri(options, hatirla)),
        );
      },
    },
  });

  // Oturumu doğrular ve gerekirse yeniler.
  const { data } = await supabase.auth.getClaims();
  const girisli = Boolean(data?.claims?.sub);
  const yol = istek.nextUrl.pathname;
  const acik = ACIK_YOLLAR.some((y) => yol === y || yol.startsWith(y + "/"));

  if (!girisli && !acik) {
    const url = istek.nextUrl.clone();
    url.pathname = "/giris";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (girisli && yol === "/giris") {
    const url = istek.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return yanit;
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
