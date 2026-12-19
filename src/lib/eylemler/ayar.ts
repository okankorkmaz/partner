"use server";

import { revalidatePath, updateTag } from "next/cache";
import { MARKA_ETIKETI } from "@/lib/marka";
import { DIL_ETIKETI } from "@/lib/i18n/sistem";
import { sistemDiliniAyarla } from "@/lib/i18n/sunucu";
import { dilGecerli, type Dil } from "@/lib/i18n";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { EPOSTA_DESENI } from "@/lib/sifre";
import type { Sonuc } from "./musteri";

function hataMetni(m?: string) {
  if (!m) return "İşlem tamamlanamadı.";
  if (/row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  if (/etiketler_ad_key/.test(m)) return "Bu adla bir etiket zaten var.";
  if (/musteri_ozel_alanlari_ad_key/.test(m)) return "Bu adla bir alan zaten var.";
  return m;
}

export type Klinik = { ad: string; odalar: string; saatler: string; aktif: boolean };
export type SirketAyari = {
  unvan: string;
  marka: string;
  vergi_dairesi: string;
  vergi_no: string;
  telefon: string;
  e_posta: string;
  adres: string;
  klinikler: Klinik[];
};
export type GenelAyar = {
  saat_dilimi: string;
  /** Sistem varsayılan arayüz dili */
  dil: Dil;
  para_birimi: string;
  tarih_bicimi: string;
  ilk_iletisim_saat: number;
  gunluk_sahiplenme: number;
  indirim_esigi: number;
  teklif_gecerlilik_gun: number;
  komisyon_odeme_gunu: string;
  oturum_zaman_asimi: number;
  giris_siniri: string;
  bildirim_aday: boolean;
  bildirim_tahsilat: boolean;
  bildirim_itiraz: boolean;
  bildirim_gorev: boolean;
};

export type EstetikAyari = {
  /** Açık kategoriler; saç ekimi her zaman açıktır */
  kategoriler: string[];
  /** AI temsili görsel (burun). Sunucuda BFL_API_KEY de gerekir. */
  ai_gorsel: boolean;
  /** Sistem genelinde günlük en fazla AI görseli (maliyet sınırı) */
  ai_gunluk_sinir: number;
};

async function kaydet(anahtar: string, deger: unknown): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { hata: "Bu işlem için yetkiniz yok." };
  // Ayarlar klinik başınadır (birincil anahtar: klinik_id + anahtar).
  const { data: profil } = await supabase.from("profiller").select("klinik_id").eq("id", user.id).maybeSingle();
  if (!profil?.klinik_id) return { hata: "Bu işlem için yetkiniz yok." };
  const { error } = await supabase
    .from("ayarlar")
    .upsert(
      { klinik_id: profil.klinik_id, anahtar, deger, guncelleyen_id: user.id, updated_at: new Date().toISOString() },
      { onConflict: "klinik_id,anahtar" },
    );
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/ayarlar");
  revalidatePath("/teklif-ve-odemeler");
  return { tamam: true };
}

export async function sirketKaydet(g: SirketAyari): Promise<Sonuc> {
  const t = (s: string) => (s ?? "").trim();
  const alanlar: Record<string, string> = {};
  if (!t(g.unvan)) alanlar.unvan = "Ticari unvan zorunludur.";
  if (!t(g.marka)) alanlar.marka = "Marka adı zorunludur.";
  if (!t(g.telefon)) alanlar.telefon = "Telefon zorunludur.";
  if (!t(g.adres)) alanlar.adres = "Adres zorunludur.";
  if (t(g.e_posta) && !EPOSTA_DESENI.test(t(g.e_posta))) alanlar.e_posta = "Geçerli bir e-posta girin.";
  if (Object.keys(alanlar).length) return { hata: Object.values(alanlar)[0] };
  const klinikler = (g.klinikler ?? []).map((k) => ({ ad: t(k.ad), odalar: t(k.odalar), saatler: t(k.saatler), aktif: !!k.aktif })).filter((k) => k.ad);
  const sonuc = await kaydet("sirket", {
    unvan: t(g.unvan),
    marka: t(g.marka),
    vergi_dairesi: t(g.vergi_dairesi),
    vergi_no: t(g.vergi_no),
    telefon: t(g.telefon),
    e_posta: t(g.e_posta).toLowerCase(),
    adres: t(g.adres),
    klinikler,
  });
  if ("tamam" in sonuc) {
    // Marka adı menüde, sekme başlığında, giriş ve QR ekranlarında hemen yenilensin.
    updateTag(MARKA_ETIKETI);
    revalidatePath("/", "layout");
  }
  return sonuc;
}

export async function genelKaydet(g: GenelAyar): Promise<Sonuc> {
  const sayi = (v: unknown, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : null;
  };
  const indirim = sayi(g.indirim_esigi, 0, 100);
  const sinir = sayi(g.gunluk_sahiplenme, 1, 200);
  const saat = sayi(g.ilk_iletisim_saat, 1, 168);
  const gecerlilik = sayi(g.teklif_gecerlilik_gun, 1, 90);
  if (indirim == null) return { hata: "İndirim eşiği 0 ile 100 arasında olmalı." };
  if (sinir == null) return { hata: "Günlük sahiplenme sınırı 1 ile 200 arasında olmalı." };
  if (saat == null || gecerlilik == null) return { hata: "Süre değerlerini kontrol edin." };
  const sonuc = await kaydet("genel", {
    saat_dilimi: "Europe/Istanbul",
    dil: dilGecerli(g.dil) ? g.dil : "tr",
    para_birimi: ["TRY", "EUR", "USD"].includes(g.para_birimi) ? g.para_birimi : "TRY",
    tarih_bicimi: g.tarih_bicimi === "uzun" ? "uzun" : "kisa",
    ilk_iletisim_saat: saat,
    gunluk_sahiplenme: sinir,
    indirim_esigi: indirim,
    teklif_gecerlilik_gun: gecerlilik,
    komisyon_odeme_gunu: g.komisyon_odeme_gunu === "ayin_15i" ? "ayin_15i" : "ilk_is_gunu",
    oturum_zaman_asimi: [30, 60, 480].includes(Number(g.oturum_zaman_asimi)) ? Number(g.oturum_zaman_asimi) : 30,
    giris_siniri: g.giris_siniri === "3_30" ? "3_30" : "5_15",
    bildirim_aday: !!g.bildirim_aday,
    bildirim_tahsilat: !!g.bildirim_tahsilat,
    bildirim_itiraz: !!g.bildirim_itiraz,
    bildirim_gorev: !!g.bildirim_gorev,
  });
  if ("tamam" in sonuc) {
    sistemDiliniAyarla(dilGecerli(g.dil) ? g.dil : "tr");
    updateTag(DIL_ETIKETI);
    revalidatePath("/", "layout");
  }
  return sonuc;
}

const KULLANIM = ["Hasta", "Hasta adayı", "Görev"];

export async function etiketKaydet(g: { id?: number; ad: string; renk: string; kullanim: string }): Promise<Sonuc> {
  const ad = g.ad.trim().replace(/\s+/g, " ");
  if (!ad) return { hata: "Etiket adı zorunludur." };
  if (ad.length > 40) return { hata: "Etiket adı en fazla 40 karakter olabilir." };
  if (!/^#[0-9a-fA-F]{6}$/.test(g.renk)) return { hata: "Renk seçin." };
  if (!KULLANIM.includes(g.kullanim)) return { hata: "Kullanım alanı seçin." };
  const supabase = await supabaseSunucu();
  const { error } = g.id
    ? await supabase.from("etiketler").update({ ad, renk: g.renk, kullanim: g.kullanim }).eq("id", g.id)
    : await supabase.from("etiketler").insert({ ad, renk: g.renk, kullanim: g.kullanim });
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/ayarlar");
  return { tamam: true };
}

export async function etiketSil(id: number): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("etiketler").delete().eq("id", id);
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/ayarlar");
  return { tamam: true };
}

const TURLER = ["Metin", "Sayı", "Tarih", "Seçim listesi", "Evet / Hayır"];

export async function ozelAlanEkle(g: { ad: string; tur: string; secenekler: string; zorunlu: boolean; ortak_gorur: boolean }): Promise<Sonuc> {
  const ad = g.ad.trim().replace(/\s+/g, " ");
  if (!ad) return { hata: "Alan adı zorunludur." };
  if (!TURLER.includes(g.tur)) return { hata: "Alan türü seçin." };
  const secenekler = g.tur === "Seçim listesi" ? [...new Set(g.secenekler.split("\n").map((s) => s.trim()).filter(Boolean))] : [];
  if (g.tur === "Seçim listesi" && secenekler.length < 2) return { hata: "Seçim listesi için en az iki seçenek girin." };
  const supabase = await supabaseSunucu();
  const { data: son } = await supabase.from("musteri_ozel_alanlari").select("sira").order("sira", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase
    .from("musteri_ozel_alanlari")
    .insert({ ad, tur: g.tur, secenekler, zorunlu: !!g.zorunlu, ortak_gorur: !!g.ortak_gorur, sira: (son?.sira ?? 0) + 1 });
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/ayarlar");
  return { tamam: true };
}

export async function ozelAlanDurumu(id: number, aktif: boolean): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("musteri_ozel_alanlari").update({ aktif }).eq("id", id);
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/ayarlar");
  return { tamam: true };
}

/** Sıra değiştirme: komşu alanla yer değiştirir. */
export async function ozelAlanSira(id: number, yon: -1 | 1): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { data } = await supabase.from("musteri_ozel_alanlari").select("id, sira").order("sira").order("id");
  const liste = (data ?? []) as { id: number; sira: number }[];
  const i = liste.findIndex((x) => x.id === id);
  const j = i + yon;
  if (i < 0 || j < 0 || j >= liste.length) return { tamam: true };
  const a = liste[i], b = liste[j];
  const r1 = await supabase.from("musteri_ozel_alanlari").update({ sira: j + 1 }).eq("id", a.id);
  const r2 = await supabase.from("musteri_ozel_alanlari").update({ sira: i + 1 }).eq("id", b.id);
  if (r1.error || r2.error) return { hata: hataMetni((r1.error ?? r2.error)?.message) };
  // Diğer kayıtların sırası da 1..n olarak düzenlenir
  await Promise.all(liste.map((x, k) => (k !== i && k !== j && x.sira !== k + 1 ? supabase.from("musteri_ozel_alanlari").update({ sira: k + 1 }).eq("id", x.id) : null)));
  revalidatePath("/ayarlar");
  return { tamam: true };
}

/** Hizmet kategorileri ve AI temsili görsel ayarı (yalnızca yöneticiler; RLS ayar_yonet). */
export async function estetikKaydet(g: EstetikAyari): Promise<Sonuc> {
  const izinli = ["sac", "burun", "gogus", "dis", "obezite"];
  const kategoriler = ["sac", ...izinli.filter((k) => k !== "sac" && (g.kategoriler ?? []).includes(k))];
  const sinir = Number(g.ai_gunluk_sinir);
  if (!Number.isInteger(sinir) || sinir < 0 || sinir > 1000) return { hata: "Günlük AI görsel sınırı 0 ile 1000 arasında olmalı." };
  return kaydet("estetik", { kategoriler, ai_gorsel: !!g.ai_gorsel, ai_gunluk_sinir: sinir });
}

