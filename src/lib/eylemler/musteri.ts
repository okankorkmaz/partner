"use server";

import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";

export type Sonuc<T = undefined> = { hata: string } | { tamam: true; veri?: T };

/** Veritabanı hatalarını kullanıcıya gösterilebilir metne çevirir. */
function hataMetni(e: { message?: string; code?: string } | null | undefined) {
  const m = e?.message ?? "";
  if (e?.code === "42501" || /row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  if (/duplicate key/i.test(m)) return "Bu kayıt zaten var.";
  return m || "İşlem tamamlanamadı. Lütfen yeniden deneyin.";
}

function yenile(id?: string) {
  revalidatePath("/musteriler");
  revalidatePath("/musteri-adaylari");
  revalidatePath("/satis-yonetimi");
  if (id) revalidatePath(`/musteriler/${id}`);
  revalidatePath("/");
}

export type TelefonKontrol = { var: boolean; id?: string; musteri_no?: number; erisim?: boolean; ad?: string } | null;

export async function telefonKontrol(telefon: string): Promise<TelefonKontrol> {
  const supabase = await supabaseSunucu();
  const { data } = await supabase.rpc("telefon_kontrol", { p_telefon: telefon });
  return (data as TelefonKontrol) ?? null;
}

export async function musteriKaydet(girdi: {
  ad_soyad: string;
  telefon: string;
  e_posta?: string;
  kaynak: string;
  is_ortagi_id?: string;
  sorumlu_id?: string;
  not?: string;
}): Promise<Sonuc<{ id: string; musteri_no: number }>> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("musteri_olustur", {
    p_ad_soyad: girdi.ad_soyad.trim(),
    p_telefon: girdi.telefon,
    p_e_posta: girdi.e_posta?.trim() || null,
    p_kaynak: girdi.kaynak,
    p_is_ortagi_id: girdi.is_ortagi_id || null,
    p_sorumlu_id: girdi.sorumlu_id || null,
    p_not: girdi.not?.trim() || null,
  });
  if (error) return { hata: hataMetni(error) };
  const d = data as { durum: string; id: string; musteri_no: number; ad?: string };
  if (d.durum !== "olusturuldu") {
    return { hata: "Bu telefonla kayıtlı bir hasta var. Mevcut kayda yeni satış süreci ekleyin." };
  }
  yenile();
  return { tamam: true, veri: { id: d.id, musteri_no: d.musteri_no } };
}

/** Aktif / pasif / arşiv geçişi (pasif ve arşiv için gerekçe zorunlu). */
export async function musteriDurumDegistir(id: string, durum: "aktif" | "pasif" | "arsiv", gerekce?: string): Promise<Sonuc> {
  if (durum !== "aktif" && !gerekce?.trim()) return { hata: "Gerekçe yazın." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase
    .from("musteriler")
    .update({ durum, durum_gerekcesi: durum === "aktif" ? null : gerekce!.trim() })
    .eq("id", id);
  if (error) return { hata: hataMetni(error) };
  yenile(id);
  return { tamam: true };
}

export async function musteriSahiplen(id: string): Promise<Sonuc<{ durum: string; ad?: string; sahip?: string }>> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("musteri_sahiplen", { p_musteri: id });
  if (error) return { hata: hataMetni(error) };
  yenile(id);
  return { tamam: true, veri: data as { durum: string; ad?: string; sahip?: string } };
}

export async function musteriAta(id: string, sorumlu: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("musteri_ata", { p_musteri: id, p_sorumlu: sorumlu });
  if (error) return { hata: hataMetni(error) };
  yenile(id);
  return { tamam: true };
}

/** Boş → null; geçersiz veya sıfır/negatif → NaN. "12.500" ve "12500,50" kabul edilir. */
function tutarOku(s?: string) {
  if (!s?.trim()) return null;
  const n = Number(s.replace(/[₺€$\s.]/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : NaN;
}

export async function gorusmeEkle(girdi: {
  musteri_id: string;
  surec_id?: string | null;
  tur: string;
  sonuc: string;
  tarih?: string;
  notlar?: string;
  /** İsteğe bağlı: görüşmede konuşulan teklif tutarı ve harcama */
  teklif_tutari?: string;
  harcama_tutari?: string;
  harcama_aciklama?: string;
  para_birimi?: string;
}): Promise<Sonuc> {
  const teklif = tutarOku(girdi.teklif_tutari);
  const harcama = tutarOku(girdi.harcama_tutari);
  if (Number.isNaN(teklif) || Number.isNaN(harcama)) return { hata: "Tutarlar sıfırdan büyük bir sayı olmalıdır." };
  if (girdi.harcama_aciklama?.trim() && !harcama) return { hata: "Harcama açıklaması için harcama tutarını girin." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("gorusmeler").insert({
    musteri_id: girdi.musteri_id,
    surec_id: girdi.surec_id || null,
    tur: girdi.tur,
    sonuc: girdi.sonuc,
    tarih: girdi.tarih ? new Date(girdi.tarih).toISOString() : undefined,
    notlar: girdi.notlar?.trim() || null,
    teklif_tutari: teklif,
    harcama_tutari: harcama,
    harcama_aciklama: harcama ? girdi.harcama_aciklama?.trim() || null : null,
    para_birimi: ["TRY", "EUR", "USD"].includes(girdi.para_birimi ?? "") ? girdi.para_birimi : "TRY",
  });
  if (error) return { hata: hataMetni(error) };
  yenile(girdi.musteri_id);
  return { tamam: true };
}

export async function notEkle(musteri_id: string, metin: string, ozel: boolean): Promise<Sonuc> {
  if (!metin.trim()) return { hata: "Not boş olamaz." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("musteri_notlari").insert({ musteri_id, metin: metin.trim(), ozel });
  if (error) return { hata: hataMetni(error) };
  yenile(musteri_id);
  return { tamam: true };
}

export async function gorevEkle(girdi: {
  musteri_id: string;
  baslik: string;
  son_tarih?: string;
  oncelik: string;
  sorumlu_id?: string;
}): Promise<Sonuc> {
  if (!girdi.baslik.trim()) return { hata: "Görev başlığı yazın." };
  const supabase = await supabaseSunucu();
  const { data: k } = await supabase.auth.getClaims();
  const { error } = await supabase.from("gorevler").insert({
    musteri_id: girdi.musteri_id,
    baslik: girdi.baslik.trim(),
    oncelik: girdi.oncelik,
    son_tarih: girdi.son_tarih ? new Date(girdi.son_tarih).toISOString() : null,
    sorumlu_id: girdi.sorumlu_id || k?.claims?.sub,
  });
  if (error) return { hata: hataMetni(error) };
  yenile(girdi.musteri_id);
  revalidatePath("/gorevler");
  return { tamam: true };
}

/** Satış sürecinin aşamasını değiştirir (kayıp/iptal için neden zorunlu; geçmiş tetikleyiciyle yazılır). */
export async function asamaDegistir(surec_id: string, asama_id: number, neden?: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase
    .from("satis_surecleri")
    .update({ asama_id, kayip_nedeni: neden?.trim() || null })
    .eq("id", surec_id);
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}

export async function surecAc(musteri_id: string, hizmet: string, sorumlu_id?: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  let sorumlu = sorumlu_id || null;
  if (!sorumlu) {
    const { data } = await supabase.from("musteriler").select("sorumlu_id").eq("id", musteri_id).single();
    sorumlu = data?.sorumlu_id ?? null;
  }
  const { error } = await supabase.from("satis_surecleri").insert({
    musteri_id,
    hizmet: hizmet.trim() || null,
    sorumlu_id: sorumlu,
  });
  if (error) return { hata: hataMetni(error) };
  yenile(musteri_id);
  return { tamam: true };
}

/** Yeni süreç penceresinde hasta arama (yalnızca erişilebilen aktif hastalar). */
export async function musteriAra(q: string): Promise<{ id: string; musteri_no: number; ad_soyad: string; telefon: string }[]> {
  const temiz = q.replace(/[,()*\\"]/g, " ").trim();
  if (temiz.length < 2) return [];
  const supabase = await supabaseSunucu();
  const rakam = temiz.replace(/\D/g, "").replace(/^0/, "");
  const kosul = [`ad_soyad.ilike.*${temiz}*`];
  if (rakam.length >= 3) kosul.push(`telefon_norm.ilike.*${rakam}*`);
  const { data } = await supabase
    .from("musteri_listesi")
    .select("id, musteri_no, ad_soyad, telefon")
    .eq("durum", "aktif")
    .or(kosul.join(","))
    .order("ad_soyad")
    .limit(8);
  return (data ?? []) as { id: string; musteri_no: number; ad_soyad: string; telefon: string }[];
}

export type AdayAnalizi = {
  sac_dokulme_derecesi: string;
  dokulme_suresi_yil: string;
  islem_zamani: string;
  tercih_edilen_teknik: string;
  ulke: string;
  dil: string;
};

/** Aday saç analizi alanlarını kaydeder (Norwood, dökülme süresi, işlem zamanı, teknik, ülke, dil). */
export async function adayAnaliziKaydet(musteri_id: string, ek: AdayAnalizi): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("aday_analizi_kaydet", { p_musteri: musteri_id, p_ek: ek });
  if (error) return { hata: hataMetni(error) };
  yenile(musteri_id);
  return { tamam: true };
}

/** Fotoğraf yüklendikten veya silindikten sonra ekranları tazeler. */
export async function fotograflarDegisti(musteri_id: string) {
  yenile(musteri_id);
}

/** Hasta kartında hizmet kategorisini değiştirir (saç ekimi, burun, göğüs, diş, obezite). */
export async function musteriKategoriKaydet(musteri_id: string, kategori: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("musteri_kategori_kaydet", { p_musteri: musteri_id, p_kategori: kategori, p_detay: null });
  if (error) return { hata: hataMetni(error) };
  yenile(musteri_id);
  return { tamam: true };
}
