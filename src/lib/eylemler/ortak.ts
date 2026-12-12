"use server";

import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { davetOlustur } from "./kullanici";
import type { Sonuc } from "./musteri";

function hataMetni(e: { message?: string; code?: string } | null | undefined) {
  const m = e?.message ?? "";
  if (e?.code === "42501" || /row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  if (/duplicate key/i.test(m)) return "Bu kayıt zaten var.";
  return m || "İşlem tamamlanamadı. Lütfen yeniden deneyin.";
}

function yenile(id?: string) {
  revalidatePath("/is-ortaklari");
  revalidatePath("/komisyonlar");
  if (id) revalidatePath(`/is-ortaklari/${id}`);
  revalidatePath("/");
}

const sayiOku = (s?: string | number | null) => {
  if (s == null || s === "") return null;
  const n = Number(String(s).replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

export async function ortakTelefonKontrol(telefon: string, haric?: string): Promise<{ id: string; ad: string; ortak_no: number } | null> {
  const d = telefon.replace(/\D/g, "");
  if (d.length < 10) return null;
  const supabase = await supabaseSunucu();
  const norm = d.slice(-10);
  let q = supabase.from("is_ortagi_listesi").select("id, ad, ortak_no").like("telefon_norm", `%${norm}`).limit(1);
  if (haric) q = q.neq("id", haric);
  const { data } = await q;
  return (data?.[0] as { id: string; ad: string; ortak_no: number }) ?? null;
}

/** ISO 3166-1 alfa-2 ülke kodu; geçersiz ya da boşsa Türkiye. */
const ulkeKodu = (u?: string) => (/^[A-Za-z]{2}$/.test(u?.trim() ?? "") ? u!.trim().toUpperCase() : "TR");

export type YeniOrtak = {
  isletme: string;
  yetkili: string;
  telefon: string;
  e_posta?: string;
  ulke: string;
  sehir: string;
  ilce: string;
  model: string;
  deger?: string;
  aciklama?: string;
  baslangic: string;
  kosul: string;
  davet: boolean;
  /** Partner adayından dönüştürülüyorsa aday kaydı (ortak_adaylari.id) */
  aday_id?: string;
};

export async function isOrtagiOlustur(g: YeniOrtak): Promise<Sonuc<{ id: string; ortak_no: number; baglanti?: string; davetHatasi?: string }>> {
  if (g.davet && !g.e_posta?.trim()) return { hata: "Panel daveti için e-posta adresi girin." };
  const deger = sayiOku(g.deger);
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("is_ortagi_olustur", {
    p_isletme: g.isletme,
    p_yetkili: g.yetkili,
    p_telefon: g.telefon,
    p_e_posta: g.e_posta || null,
    p_sehir: g.sehir,
    p_ilce: g.ilce,
    p_model: g.model,
    p_tutar: g.model === "sabit" || g.model === "ozel" ? deger : null,
    p_yuzde: g.model === "yuzde" ? deger : null,
    p_baslangic: g.baslangic,
    p_kosul: g.kosul,
    p_aciklama: g.aciklama?.trim() || null,
    p_ulke: ulkeKodu(g.ulke),
  });
  if (error) return { hata: hataMetni(error) };
  const d = data as { durum: string; id: string; ortak_no: number; ad?: string };
  if (d.durum === "mukerrer") return { hata: `Bu telefon ${d.ad} kaydında kullanılıyor. Mevcut iş ortağına şube ekleyin.` };
  if (g.aday_id) {
    const { error: e2 } = await supabase.rpc("ortak_adayi_donustur", { p_aday: g.aday_id, p_ortak: d.id });
    if (e2) return { hata: `İş ortağı kaydı açıldı, ancak aday güncellenemedi: ${hataMetni(e2)}` };
    revalidatePath("/partner-adaylari");
  }
  let baglanti: string | undefined;
  let davetHatasi: string | undefined;
  if (g.davet && g.e_posta) {
    const r = await davetOlustur({ e_posta: g.e_posta, rol: "berber", hitap: "Bey", is_ortagi_id: d.id });
    if ("hata" in r) davetHatasi = r.hata;
    else baglanti = r.veri?.baglanti;
  }
  yenile();
  return { tamam: true, veri: { id: d.id, ortak_no: d.ortak_no, baglanti, davetHatasi } };
}

export async function ortakDurumDegistir(id: string, durum: string, gerekce?: string): Promise<Sonuc> {
  if (durum !== "aktif" && !gerekce?.trim()) return { hata: "Askıya alma ve pasife alma için neden zorunludur." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("is_ortagi_durum_degistir", { p_ortak: id, p_durum: durum, p_gerekce: gerekce?.trim() || null });
  if (error) return { hata: hataMetni(error) };
  yenile(id);
  return { tamam: true };
}

export async function ortakGuncelle(
  id: string,
  g: { isletme: string; yetkili: string; telefon: string; e_posta?: string; ulke?: string; sehir?: string; ilce?: string; adres?: string; isletme_turu?: string; vergi_no?: string; sorumlu_id?: string },
): Promise<Sonuc> {
  if (!g.isletme.trim() || !g.yetkili.trim()) return { hata: "İşletme adı ve yetkili kişi zorunludur." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase
    .from("is_ortaklari")
    .update({
      isletme_adi: g.isletme.trim(),
      ad_soyad: g.yetkili.trim(),
      telefon: g.telefon.trim(),
      e_posta: g.e_posta?.trim().toLowerCase() || null,
      ulke: ulkeKodu(g.ulke),
      sehir: g.sehir?.trim() || null,
      ilce: g.ilce?.trim() || null,
      adres: g.adres?.trim() || null,
      isletme_turu: g.isletme_turu?.trim() || null,
      vergi_no: g.vergi_no?.trim() || null,
      sorumlu_id: g.sorumlu_id || null,
    })
    .eq("id", id);
  if (error) return { hata: hataMetni(error) };
  yenile(id);
  return { tamam: true };
}

export async function subeEkle(ortak: string, g: { ad: string; adres?: string; sorumlu?: string }): Promise<Sonuc> {
  if (!g.ad.trim()) return { hata: "Şube adı zorunludur." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase
    .from("is_ortagi_subeleri")
    .insert({ is_ortagi_id: ortak, ad: g.ad.trim(), adres: g.adres?.trim() || null, sorumlu: g.sorumlu?.trim() || null });
  if (error) return { hata: hataMetni(error) };
  yenile(ortak);
  return { tamam: true };
}

export async function anlasmaOlustur(
  ortak: string,
  g: { model: string; deger?: string; aciklama?: string; baslangic: string; kosul: string },
): Promise<Sonuc<{ anlasma_no: number }>> {
  const deger = sayiOku(g.deger);
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("komisyon_anlasmasi_olustur", {
    p_ortak: ortak,
    p_model: g.model,
    p_tutar: g.model === "sabit" || g.model === "ozel" ? deger : null,
    p_yuzde: g.model === "yuzde" ? deger : null,
    p_baslangic: g.baslangic,
    p_kosul: g.kosul,
    p_aciklama: g.aciklama?.trim() || null,
  });
  if (error) return { hata: hataMetni(error) };
  yenile(ortak);
  return { tamam: true, veri: data as { anlasma_no: number } };
}

export async function odemeKaydet(
  ortak: string,
  g: { komisyonlar: string[]; yontem: string; tarih: string; aciklama?: string },
): Promise<Sonuc<{ odeme_no: number; tutar: number; adet: number }>> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("komisyon_odemesi_kaydet", {
    p_ortak: ortak,
    p_komisyonlar: g.komisyonlar,
    p_yontem: g.yontem,
    p_tarih: g.tarih,
    p_aciklama: g.aciklama?.trim() || null,
  });
  if (error) return { hata: hataMetni(error) };
  yenile(ortak);
  return { tamam: true, veri: data as { odeme_no: number; tutar: number; adet: number } };
}

export async function odemeOnayla(ortak: string, odeme: string, onay: boolean, gerekce?: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("komisyon_odemesi_onayla", { p_odeme: odeme, p_onay: onay, p_gerekce: gerekce?.trim() || null });
  if (error) return { hata: hataMetni(error) };
  yenile(ortak);
  return { tamam: true };
}

export async function itirazSonuclandir(ortak: string, komisyon: string, sonuc: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("komisyon_itiraz_sonuclandir", { p_komisyon: komisyon, p_sonuc: sonuc });
  if (error) return { hata: hataMetni(error) };
  yenile(ortak);
  return { tamam: true };
}

// ----- İş ortağı paneli -----

export async function itirazEt(komisyon: string, neden: string, aciklama: string): Promise<Sonuc> {
  if (!neden) return { hata: "İtiraz nedeni seçin." };
  if (!aciklama.trim()) return { hata: "Açıklama zorunludur." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("komisyon_itiraz", { p_komisyon: komisyon, p_neden: neden, p_aciklama: aciklama.trim() });
  if (error) return { hata: hataMetni(error) };
  revalidatePath("/");
  return { tamam: true };
}

export async function musteriYonlendir(g: { ad_soyad: string; telefon: string; sube?: string; talep?: string; not?: string }): Promise<Sonuc<{ durum: string }>> {
  if (!g.ad_soyad.trim()) return { hata: "Hasta adı zorunludur." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("musteri_yonlendir", {
    p_ad_soyad: g.ad_soyad.trim(),
    p_telefon: g.telefon,
    p_sube: g.sube || null,
    p_talep: g.talep || null,
    p_not: g.not?.trim() || null,
  });
  if (error) return { hata: hataMetni(error) };
  revalidatePath("/");
  return { tamam: true, veri: data as { durum: string } };
}

export async function itirazKarari(komisyon: string, kabul: boolean, tutar: string | null, aciklama: string): Promise<Sonuc> {
  if (!aciklama.trim()) return { hata: "Karar açıklaması zorunludur; iş ortağına gösterilir." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("komisyon_itiraz_karar", { p_komisyon: komisyon, p_kabul: kabul, p_tutar: kabul ? sayiOku(tutar) : null, p_aciklama: aciklama.trim() });
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}

/** QR kodunu yeniler; eski QR bağlantısı geçersiz olur (yalnızca yöneticiler). */
export async function qrKoduYenile(ortak: string): Promise<Sonuc<{ kod: string }>> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("yonlendirme_kodu_yenile", { p_ortak: ortak });
  if (error) return { hata: hataMetni(error) };
  yenile(ortak);
  return { tamam: true, veri: { kod: data as string } };
}
