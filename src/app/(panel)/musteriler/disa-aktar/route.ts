import { NextResponse, type NextRequest } from "next/server";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { cevir } from "@/lib/i18n";
import { KAYNAK_ADI, musteriNo, tarih } from "@/lib/etiketler";
import { musteriSorgusu, type ListeParametreleri } from "../sorgu";

/** Filtrelenmiş müşteri listesini CSV olarak indirir (Excel uyumlu, ; ayraçlı). */
export async function GET(istek: NextRequest) {
  const p = Object.fromEntries(istek.nextUrl.searchParams) as ListeParametreleri;
  const supabase = await supabaseSunucu();
  const { data: k } = await supabase.auth.getClaims();
  if (!k?.claims?.sub) return new NextResponse(cevir("Oturum gerekli"), { status: 401 });
  const { data: profil } = await supabase.from("profiller").select("rol").eq("id", k.claims.sub).single();
  if (!profil || !["ana_yonetici", "yonetici", "satis_yoneticisi"].includes(profil.rol)) {
    return new NextResponse(cevir("Yetkiniz yok"), { status: 403 });
  }
  const { data, error } = await musteriSorgusu(
    supabase,
    p,
    "musteri_no, ad_soyad, telefon, e_posta, kaynak, is_ortagi_adi, sorumlu_adi, asama_adi, son_iletisim, created_at",
  ).limit(5000);
  if (error) return new NextResponse(cevir("Liste alınamadı"), { status: 500 });

  const hucre = (v: unknown) => {
    const s = v == null ? "" : cevir(String(v));
    // Formül enjeksiyonunu önle
    const g = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${g.replace(/"/g, '""')}"`;
  };
  const basliklar = ["Kayıt no", "Ad Soyad", "Telefon", "E-posta", "İlk başvuru kaynağı", "İş ortağı", "Sorumlu", "Satış aşaması", "Son iletişim", "Kayıt tarihi"];
  const satirlar = (data as unknown as Record<string, string | number | null>[]).map((r) =>
    [
      musteriNo(r.musteri_no as number),
      r.ad_soyad,
      r.telefon,
      r.e_posta,
      KAYNAK_ADI[r.kaynak as string] ?? r.kaynak,
      r.is_ortagi_adi,
      r.sorumlu_adi,
      r.asama_adi,
      r.son_iletisim ? tarih(r.son_iletisim as string) : "",
      tarih(r.created_at as string),
    ]
      .map(hucre)
      .join(";"),
  );
  const govde = "﻿" + [basliklar.map(hucre).join(";"), ...satirlar].join("\r\n");
  return new NextResponse(govde, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="musteriler-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
