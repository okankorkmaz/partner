import { NextResponse, type NextRequest } from "next/server";
import { supabaseSunucu } from "@/lib/supabase/sunucu";

/** Pasif hesaplar için oturumu kapatıp giriş ekranına döndürür. */
export async function GET(istek: NextRequest) {
  const supabase = await supabaseSunucu();
  await supabase.auth.signOut();
  const hata = istek.nextUrl.searchParams.get("hata");
  const url = new URL("/giris", istek.url);
  if (hata === "pasif") url.searchParams.set("hata", "pasif");
  return NextResponse.redirect(url);
}
