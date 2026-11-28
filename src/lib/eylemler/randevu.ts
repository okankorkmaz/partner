"use server";

import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { istanbulIso } from "@/lib/etiketler";
import type { Sonuc } from "./musteri";

function hataMetni(e: { message?: string; code?: string } | null | undefined) {
  const m = e?.message ?? "";
  if (e?.code === "42501" || /row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  return m || "İşlem tamamlanamadı. Lütfen yeniden deneyin.";
}

function yenile(musteri?: string) {
  revalidatePath("/randevular");
  revalidatePath("/randevular/liste");
  revalidatePath("/");
  if (musteri) revalidatePath(`/musteriler/${musteri}`);
}

export type RandevuGirdisi = {
  id?: string;
  musteri_id: string;
  tur_id: number;
  gun: string;
  saat: string;
  sure: number;
  /** "d:<doktor id>" veya "u:<kullanıcı id>" */
  gorevli: string;
  yer: string;
  notlar?: string;
  cakisma_onayli?: boolean;
};

function zaman(g: RandevuGirdisi) {
  const baslangic = istanbulIso(g.gun, g.saat);
  const bitis = new Date(new Date(baslangic).getTime() + g.sure * 60000).toISOString();
  return { baslangic, bitis };
}

async function sorumluBul(supabase: Awaited<ReturnType<typeof supabaseSunucu>>, g: RandevuGirdisi) {
  if (g.gorevli.startsWith("u:")) return { doktor: null, sorumlu: g.gorevli.slice(2) };
  const { data: oturum } = await supabase.auth.getClaims();
  const ben = oturum?.claims?.sub as string;
  const { data: p } = await supabase.from("profiller").select("rol").eq("id", ben).single();
  let sorumlu = ben;
  if (p?.rol !== "satis_yoneticisi") {
    const { data: m } = await supabase.from("musteriler").select("sorumlu_id").eq("id", g.musteri_id).single();
    sorumlu = m?.sorumlu_id ?? ben;
  }
  return { doktor: g.gorevli.startsWith("d:") ? g.gorevli.slice(2) : null, sorumlu };
}

export type Cakisma = { id: string; randevu_no: number; ad_soyad: string; baslangic: string; bitis: string; neden: string };

export async function cakismaKontrol(g: RandevuGirdisi): Promise<Cakisma[]> {
  if (!g.gun || !g.saat || !g.sure || !g.gorevli) return [];
  const supabase = await supabaseSunucu();
  const { baslangic, bitis } = zaman(g);
  const { doktor, sorumlu } = await sorumluBul(supabase, g);
  const { data } = await supabase.rpc("randevu_cakismalari", {
    p_baslangic: baslangic,
    p_bitis: bitis,
    p_sorumlu: sorumlu,
    p_doktor: doktor,
    p_yer: g.yer || null,
    p_haric: g.id ?? null,
  });
  return (data ?? []) as Cakisma[];
}

export async function randevuKaydet(g: RandevuGirdisi): Promise<Sonuc<{ randevu_no: number }>> {
  if (!g.musteri_id) return { hata: "Müşteri seçin." };
  if (!g.gorevli) return { hata: "Doktor veya görevli seçin." };
  if (!g.yer) return { hata: "Yer seçin." };
  const supabase = await supabaseSunucu();
  const { baslangic, bitis } = zaman(g);
  const { doktor, sorumlu } = await sorumluBul(supabase, g);
  const kayit = {
    musteri_id: g.musteri_id,
    tur_id: g.tur_id,
    baslangic,
    bitis,
    doktor_id: doktor,
    sorumlu_id: sorumlu,
    yer: g.yer,
    notlar: g.notlar?.trim() || null,
    cakisma_onayli: !!g.cakisma_onayli,
  };
  if (g.id) {
    const { data, error } = await supabase.from("randevular").update(kayit).eq("id", g.id).select("randevu_no").single();
    if (error) return { hata: hataMetni(error) };
    yenile(g.musteri_id);
    return { tamam: true, veri: data as { randevu_no: number } };
  }
  const { data: surec } = await supabase
    .from("satis_surecleri")
    .select("id")
    .eq("musteri_id", g.musteri_id)
    .eq("acik", true)
    .order("created_at", { ascending: false })
    .limit(1);
  const { data, error } = await supabase
    .from("randevular")
    .insert({ ...kayit, surec_id: surec?.[0]?.id ?? null, durum: "onaylandi" })
    .select("randevu_no")
    .single();
  if (error) return { hata: hataMetni(error) };
  yenile(g.musteri_id);
  return { tamam: true, veri: data as { randevu_no: number } };
}

export async function randevuIptal(id: string, neden: string): Promise<Sonuc> {
  if (!neden) return { hata: "İptal nedeni zorunludur." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.from("randevular").update({ durum: "iptal", iptal_nedeni: neden }).eq("id", id).select("musteri_id").single();
  if (error) return { hata: hataMetni(error) };
  yenile(data?.musteri_id);
  return { tamam: true };
}

export async function randevuGerceklesti(id: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.from("randevular").update({ durum: "tamamlandi" }).eq("id", id).select("musteri_id").single();
  if (error) return { hata: hataMetni(error) };
  yenile(data?.musteri_id);
  return { tamam: true };
}

export async function doktorKaydet(ad: string): Promise<Sonuc> {
  const temiz = ad.trim().replace(/^Dr\.?\s*/i, "");
  if (!temiz) return { hata: "Doktor adı zorunludur." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("doktorlar").insert({ ad_soyad: temiz });
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}

export async function doktorDurum(id: string, aktif: boolean): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("doktorlar").update({ aktif }).eq("id", id);
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}
