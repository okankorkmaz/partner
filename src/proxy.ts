import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { HATIRLA_CEREZI, SUPABASE_KEY, SUPABASE_URL, cerezSecenekleri } from "@/lib/supabase/ortam";
import { DIL_CEREZI, dilGecerli, type Dil } from "@/lib/i18n";
import { SITE_DIL_BASLIGI, SITE_URL } from "@/lib/site/ayar";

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
const ACIK_YOLLAR = ["/giris", "/gizlilik", "/hesap-silme", "/sifremi-unuttum", "/sifre-yenile", "/davet", "/auth", "/basvuru"];

/** Herkese açık tanıtım sitesi: oturum kontrolü yapılmaz, arama motorları dizinleyebilir. */
function siteDili(yol: string): "tr" | "en" | null {
  if (yol === "/tr" || yol.startsWith("/tr/")) return "tr";
  if (yol === "/en" || yol.startsWith("/en/")) return "en";
  return null;
}
/** Dizinlenebilir diğer adresler (tanıtım sayfaları dışında) */
const DIZINLENEBILIR = ["/gizlilik", "/robots.txt", "/sitemap.xml"];
/** Mobil uygulama (Capacitor) kullanıcı aracısına bu eki ekler; uygulama her zaman giriş ekranıyla açılır. */
const UYGULAMA_EKI = "FyndaCRM-Uygulama";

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

  // .com.tr alan adı ayrı bir kopya yayınlamaz: tek kanonik site www.fyndahealthclinic.com'dur
  // (yinelenen içerik sıralamayı böler). Ana sayfa Türkçe sürüme, diğer adresler aynı yola kalıcı yönlenir.
  const host = (istek.headers.get("host") ?? "").toLowerCase();
  if (host === "fyndahealthclinic.com.tr" || host.endsWith(".fyndahealthclinic.com.tr")) {
    return NextResponse.redirect(SITE_URL + (yol === "/" ? "/tr" : yol) + istek.nextUrl.search, 301);
  }

  // QR başvuru formu, dil seçilmemişse ziyaretçinin telefon/tarayıcı dilinde açılır.
  // Çerez yazılmaz: sayfadaki dil seçicisiyle yapılan seçim her zaman önceliklidir.
  if ((yol === "/basvuru" || yol.startsWith("/basvuru/")) && !dilGecerli(istek.cookies.get(DIL_CEREZI)?.value)) {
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

  // Tanıtım sayfaları oturumdan bağımsızdır: Supabase'e gidilmez, sayfa daha hızlı açılır.
  const sDil = siteDili(yol);
  istek.headers.delete(SITE_DIL_BASLIGI);
  if (sDil || DIZINLENEBILIR.includes(yol)) {
    if (sDil) istek.headers.set(SITE_DIL_BASLIGI, sDil);
    return cspEkle(NextResponse.next({ request: istek }));
  }
  // Bundan sonraki tüm yanıtlar (panel, giriş, başvuru formu, yönlendirmeler) dizinlenmez.
  const cspEkleGizli = <T extends NextResponse>(y: T) => {
    y.headers.set("X-Robots-Tag", "noindex, nofollow");
    return cspEkle(y);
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

  // Oturumsuz ziyaretçi ana adrese gelirse tanıtım sitesini görür (tarayıcı diline göre TR/EN).
  // Mobil uygulama ise doğrudan giriş ekranını açar.
  if (!girisli && yol === "/" && !(istek.headers.get("user-agent") ?? "").includes(UYGULAMA_EKI)) {
    const d = tarayiciDili(istek.headers.get("accept-language"));
    const url = istek.nextUrl.clone();
    url.pathname = !d || d === "tr" ? "/tr" : "/en";
    url.search = "";
    const y = NextResponse.redirect(url, 307);
    y.headers.set("Vary", "Accept-Language, User-Agent, Cookie");
    return cspEkle(y);
  }
  if (!girisli && !acik) {
    const url = istek.nextUrl.clone();
    url.pathname = "/giris";
    url.search = "";
    return cspEkleGizli(NextResponse.redirect(url));
  }
  if (girisli && yol === "/giris") {
    const url = istek.nextUrl.clone();
    url.pathname = "/";
    return cspEkleGizli(NextResponse.redirect(url));
  }
  return cspEkleGizli(yanit);
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
