"use server";

import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import type { Sonuc } from "./musteri";

function hataMetni(e: { message?: string; code?: string } | null | undefined) {
  const m = e?.message ?? "";
  if (e?.code === "42501" || /row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  return m || "İşlem tamamlanamadı. Lütfen yeniden deneyin.";
}

function yenile(musteri?: string) {
  revalidatePath("/teklif-ve-odemeler");
  revalidatePath("/teklif-ve-odemeler/tahsilatlar");
  revalidatePath("/satis-yonetimi");
  revalidatePath("/");
  if (musteri) revalidatePath(`/musteriler/${musteri}`);
}

const sayiOku = (s?: string | number | null) => {
  if (s == null || s === "") return 0;
  const n = Number(String(s).replace(/[₺\s.]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export type TeklifKalemi = { ad: string; detay: string; ucret: string };

/** Kur virgüllü ondalık kabul eder: "37,50" → 37.5 */
const kurOku = (s?: string | null) => {
  const n = Number(String(s ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export type TeklifGirdisi = {
  id?: string;
  musteri_id: string;
  paket: string;
  /** İşlem (paket) fiyatı; ücretli kalemler sunucuda eklenir. */
  normal: string;
  indirim: string;
  para_birimi: string;
  kur: string;
  kalemler: TeklifKalemi[];
  odeme: string[];
  /** "Kapora + kalan işlem günü" seçiliyse kapora tutarı */
  kapora: string;
  gecerlilik: string;
  notlar?: string;
};

export async function teklifKaydet(g: TeklifGirdisi, taslak: boolean): Promise<Sonuc<{ teklif_no: number; durum: string; versiyon: number }>> {
  if (!g.id && !g.musteri_id) return { hata: "Hasta seçin." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("teklif_kaydet", {
    p_id: g.id ?? null,
    p_musteri: g.musteri_id || null,
    p_paket: g.paket,
    p_normal: sayiOku(g.normal),
    p_indirim: sayiOku(g.indirim),
    p_dahil: null,
    p_odeme: g.odeme.join(" · "),
    p_gecerlilik: g.gecerlilik || null,
    p_notlar: g.notlar ?? null,
    p_taslak: taslak,
    p_para_birimi: g.para_birimi,
    p_kur: g.para_birimi === "TRY" ? 1 : kurOku(g.kur),
    p_kalemler: g.kalemler
      .filter((k) => k.ad.trim())
      .map((k) => ({ ad: k.ad.trim(), detay: k.detay.trim(), ucret: sayiOku(k.ucret) })),
    p_kapora: sayiOku(g.kapora) || null,
  });
  if (error) return { hata: hataMetni(error) };
  yenile(g.musteri_id);
  return { tamam: true, veri: data as { teklif_no: number; durum: string; versiyon: number } };
}

export async function teklifDurum(id: string, islem: "onayla" | "kabul" | "ret", plan?: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("teklif_durum", { p_id: id, p_islem: islem, p_plan: plan ?? "pesin" });
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}

export type TahsilatGirdisi = {
  teklif_id: string;
  tur: string;
  tutar: string;
  yontem: string;
  tarih: string;
  referans: string;
  teslim_alan?: string;
  aciklama?: string;
};

export async function tahsilatKaydet(g: TahsilatGirdisi): Promise<Sonuc<{ tahsilat_no: number }>> {
  if (!g.teklif_id) return { hata: "Hasta ve teklif seçin." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("tahsilat_kaydet", {
    p_teklif: g.teklif_id,
    p_tur: g.tur,
    p_tutar: sayiOku(g.tutar),
    p_yontem: g.yontem,
    p_tarih: g.tarih || null,
    p_referans: g.referans,
    p_teslim_alan: g.teslim_alan || null,
    p_aciklama: g.aciklama ?? null,
  });
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true, veri: data as { tahsilat_no: number } };
}

export async function tahsilatOnay(id: string, onay: boolean, gerekce?: string): Promise<Sonuc> {
  if (!onay && !gerekce?.trim()) return { hata: "Ret nedeni zorunludur." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase
    .from("tahsilatlar")
    .update(onay ? { durum: "onaylandi" } : { durum: "reddedildi", ret_gerekcesi: gerekce!.trim() })
    .eq("id", id)
    .eq("durum", "onay_bekliyor")
    .select("musteri_id");
  if (error) return { hata: hataMetni(error) };
  if (!data?.length) return { hata: "Onay bekleyen kayıt bulunamadı veya bu işlem için yetkiniz yok." };
  yenile(data[0].musteri_id as string);
  return { tamam: true };
}
