import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { HATIRLA_CEREZI, SUPABASE_KEY, SUPABASE_URL, cerezSecenekleri } from "@/lib/supabase/ortam";

/** Giriş gerektirmeyen sayfalar */
const ACIK_YOLLAR = ["/giris", "/sifremi-unuttum", "/sifre-yenile", "/auth"];

export async function proxy(istek: NextRequest) {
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
