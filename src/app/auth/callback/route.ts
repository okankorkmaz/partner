import { NextResponse, type NextRequest } from "next/server";
import { supabaseSunucu } from "@/lib/supabase/sunucu";

/** Şifre sıfırlama ve davet bağlantılarından dönüşte oturumu açar. */
export async function GET(istek: NextRequest) {
  const kod = istek.nextUrl.searchParams.get("code");
  const sonraki = istek.nextUrl.searchParams.get("sonraki") ?? "/";
  // Açık yönlendirmeyi önle: yalnızca site içi yollar ("//" ve "/\\" başka siteye gider).
  const guvenliSonraki = /^\/(?![/\\])/.test(sonraki) && !/[\r\n\t]/.test(sonraki) ? sonraki : "/";
  if (kod) {
    const supabase = await supabaseSunucu();
    const { error } = await supabase.auth.exchangeCodeForSession(kod);
    if (!error) return NextResponse.redirect(new URL(guvenliSonraki, istek.url));
  }
  return NextResponse.redirect(new URL("/giris?hata=baglanti", istek.url));
}
