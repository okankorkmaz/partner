import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { HATIRLA_CEREZI, SUPABASE_KEY, SUPABASE_URL, cerezSecenekleri } from "@/lib/supabase/ortam";
import { DIL_CEREZI, dilGecerli, type Dil } from "@/lib/i18n";

/** Tarayıcının dil listesinden (Accept-Language) desteklenen ilk dili seçer. */
function tarayiciDili(baslik: string | null): Dil | null {
  if (!baslik) return null;
  const adaylar = baslik
    .split(",")
    .map((parca, sira) => {
      const [etiket, ...ek] = parca.trim().split(";");
      const q = Number(ek.find((e) => e.trim().startsWith("q="))?.trim().slice(2) ?? 1);
      return { dil: etiket.toLowerCase().split("-")[0], q: Number.isFinite(q) ? q : 0, sira };
    })
    .filter((a) => a.q > 0)
    .sort((a, b) => b.q - a.q || a.sira - b.sira);
  return adaylar.map((a) => a.dil).find(dilGecerli) ?? null;
}

/** Giriş gerektirmeyen sayfalar */
const ACIK_YOLLAR = ["/giris", "/gizlilik", "/hesap-silme", "/sifremi-unuttum", "/sifre-yenile", "/davet", "/auth", "/basvuru", "/partner-basvuru", "/robots.txt"];

const EKSIK_AYAR_SAYFASI = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Yapılandırma eksik</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#F4F5F8;font-family:system-ui,sans-serif;color:#0F1E3D">
<main style="max-width:520px;background:#fff;border:1px solid #E3E6EC;border-radius:16px;padding:32px;margin:20px">
<h1 style="margin:0 0 8px;font-size:22px">Sunucu yapılandırması eksik</h1>
<p style="margin:0;line-height:1.6;color:#46516A">Supabase bağlantı bilgileri bu dağıtımda tanımlı değil. Vercel proje ayarlarında
<b>NEXT_PUBLIC_SUPABASE_URL</b> ve <b>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</b> değişkenlerinin bu ortam (Production / Preview) için
eklendiğini kontrol edip dağıtımı yeniden başlatın.</p></main></body></html>`;

/** Her istek için yeni nonce ile içerik güvenlik politikası (CSP). Next.js nonce'u kendi betiklerine ekler. */
function guvenlikPolitikasi(nonce: string) {
  const supabase = SUPABASE_URL.replace(/\/$/, "");
  const ws = supabase.replace(/^http/, "ws");
  const gelistirme = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${gelistirme ? " 'unsafe-eval'" : ""}`,
    // Bileşenlerdeki style="" öznitelikleri nonce ile çalışmaz; stiller için satır içi izin gerekir.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabase}`,
    "font-src 'self' data:",
    `connect-src 'self' ${supabase} ${ws}`,
    `media-src 'self' blob: ${supabase}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(gelistirme ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export async function proxy(istek: NextRequest) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return new NextResponse(EKSIK_AYAR_SAYFASI, {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  const yol = istek.nextUrl.pathname;

  // QR başvuru formları (hasta ve partner), dil seçilmemişse ziyaretçinin telefon/tarayıcı dilinde açılır.
  // Çerez yazılmaz: sayfadaki dil seçicisiyle yapılan seçim her zaman önceliklidir.
  if ((yol === "/basvuru" || yol.startsWith("/basvuru/") || yol === "/partner-basvuru") && !dilGecerli(istek.cookies.get(DIL_CEREZI)?.value)) {
    const d = tarayiciDili(istek.headers.get("accept-language"));
    if (d) istek.cookies.set(DIL_CEREZI, d);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = guvenlikPolitikasi(nonce);
  istek.headers.set("x-nonce", nonce);
  istek.headers.set("content-security-policy", csp);
  const cspEkle = <T extends NextResponse>(y: T) => {
    y.headers.set("content-security-policy", csp);
    return y;
  };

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
  const acik = ACIK_YOLLAR.some((y) => yol === y || yol.startsWith(y + "/"));

  if (!girisli && !acik) {
    const url = istek.nextUrl.clone();
    url.pathname = "/giris";
    url.search = "";
    return cspEkle(NextResponse.redirect(url));
  }
  if (girisli && yol === "/giris") {
    const url = istek.nextUrl.clone();
    url.pathname = "/";
    return cspEkle(NextResponse.redirect(url));
  }
  return cspEkle(yanit);
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
