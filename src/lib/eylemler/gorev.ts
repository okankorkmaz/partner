"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import type { Sonuc } from "./musteri";

function hataMetni(e: { message?: string; code?: string } | null | undefined) {
  const m = e?.message ?? "";
  if (e?.code === "42501" || /row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  return m || "İşlem tamamlanamadı. Lütfen yeniden deneyin.";
}

function yenile(musteri?: string | null) {
  revalidatePath("/", "layout");
  if (musteri) revalidatePath(`/musteriler/${musteri}`);
}

/** Görevi tamamlandı olarak işaretler (RLS: yalnızca yetkili kullanıcı). */
export async function gorevTamamla(form: FormData) {
  const id = String(form.get("id") ?? "");
  if (!id) return;
  const supabase = await supabaseSunucu();
  await supabase.from("gorevler").update({ durum: "tamamlandi" }).eq("id", id);
  revalidatePath("/", "layout");
}

export type GorevGirdisi = {
  id?: string;
  ust_gorev_id?: string | null;
  baslik: string;
  aciklama?: string;
  sorumlu_id?: string;
  kategori?: string;
  oncelik: string;
  /** "YYYY-MM-DDTHH:MM" (İstanbul saati) */
  son_tarih?: string;
  hatirlatma?: string;
  musteri_id?: string;
};

const ONCELIKLER = ["yuksek", "normal", "dusuk"];
const DURUMLAR = ["yapilacak", "devam_ediyor", "beklemede", "tamamlandi", "iptal"];
const zaman = (s?: string) => (s ? new Date(`${s}:00+03:00`).toISOString() : null);

export async function gorevKaydet(g: GorevGirdisi): Promise<Sonuc<{ id: string }>> {
  if (!g.baslik?.trim()) return { hata: "Görev başlığı yazın." };
  if (!ONCELIKLER.includes(g.oncelik)) return { hata: "Öncelik seçin." };
  const son = zaman(g.son_tarih);
  const hat = zaman(g.hatirlatma);
  if (son && hat && hat > son) return { hata: "Hatırlatma zamanı son tarihten sonra olamaz." };
  const supabase = await supabaseSunucu();
  const { data: k } = await supabase.auth.getClaims();
  const kayit = {
    baslik: g.baslik.trim(),
    aciklama: g.aciklama?.trim() || null,
    kategori: g.kategori?.trim() || null,
    oncelik: g.oncelik,
    son_tarih: son,
    hatirlatma: hat,
    ...(g.ust_gorev_id ? {} : { sorumlu_id: g.sorumlu_id || (k?.claims?.sub as string), musteri_id: g.musteri_id || null }),
  };
  if (g.id) {
    const { data, error } = await supabase.from("gorevler").update(kayit).eq("id", g.id).select("id, musteri_id").single();
    if (error) return { hata: hataMetni(error) };
    yenile(data?.musteri_id);
    return { tamam: true, veri: { id: data.id } };
  }
  const { data, error } = await supabase
    .from("gorevler")
    .insert({ ...kayit, ust_gorev_id: g.ust_gorev_id || null })
    .select("id, musteri_id")
    .single();
  if (error) return { hata: hataMetni(error) };
  yenile(data?.musteri_id);
  return { tamam: true, veri: { id: data.id } };
}

/** Durum değişikliği. Beklemede ve iptal için neden zorunludur. */
export async function gorevDurum(id: string, durum: string, gerekce?: string): Promise<Sonuc> {
  if (!DURUMLAR.includes(durum)) return { hata: "Geçersiz durum." };
  if ((durum === "beklemede" || durum === "iptal") && !gerekce?.trim()) return { hata: "Bu durum için neden yazın." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase
    .from("gorevler")
    .update({ durum, ...(gerekce?.trim() ? { durum_gerekcesi: gerekce.trim() } : {}) })
    .eq("id", id)
    .select("musteri_id")
    .single();
  if (error) return { hata: hataMetni(error) };
  yenile(data?.musteri_id);
  return { tamam: true };
}

/** Teslim tarihini (ve varsa hatırlatmayı) belirtilen gün kadar ileri alır. */
export async function gorevErtele(id: string, gun: number): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { data: g, error: e1 } = await supabase.from("gorevler").select("son_tarih, hatirlatma, musteri_id").eq("id", id).single();
  if (e1 || !g) return { hata: hataMetni(e1) };
  const ileri = (iso: string | null) => (iso ? new Date(Math.max(new Date(iso).getTime(), Date.now()) + gun * 86400000).toISOString() : null);
  const son = ileri(g.son_tarih) ?? new Date(Date.now() + gun * 86400000).toISOString();
  const { error } = await supabase.from("gorevler").update({ son_tarih: son, hatirlatma: g.hatirlatma ? ileri(g.hatirlatma) : null }).eq("id", id);
  if (error) return { hata: hataMetni(error) };
  yenile(g.musteri_id);
  return { tamam: true };
}

export async function gorevArsiv(id: string, arsiv: boolean): Promise<Sonuc> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { hata: "Görev bulunamadı." };
  const supabase = await supabaseSunucu();
  // Alt görevler ana görevle birlikte arşivlenir.
  const { error } = await supabase.from("gorevler").update({ arsiv }).or(`id.eq.${id},ust_gorev_id.eq.${id}`);
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}

/** Toplu işlem: durum, sorumlu veya öncelik. Her kayıt tek tek kurallardan geçer. */
export async function gorevToplu(ids: string[], alan: "durum" | "sorumlu_id" | "oncelik", deger: string, gerekce?: string): Promise<Sonuc<{ basarili: number; hatalar: string[] }>> {
  if (!ids.length) return { hata: "Görev seçin." };
  if (alan === "durum" && !DURUMLAR.includes(deger)) return { hata: "Geçersiz durum." };
  if (alan === "oncelik" && !ONCELIKLER.includes(deger)) return { hata: "Geçersiz öncelik." };
  if (alan === "durum" && (deger === "beklemede" || deger === "iptal") && !gerekce?.trim()) return { hata: "Bu durum için neden yazın." };
  const supabase = await supabaseSunucu();
  let basarili = 0;
  const hatalar: string[] = [];
  for (const id of ids) {
    const guncelle: Record<string, string> = { [alan]: deger };
    if (alan === "durum" && gerekce?.trim()) guncelle.durum_gerekcesi = gerekce.trim();
    const { data, error } = await supabase.from("gorevler").update(guncelle).eq("id", id).select("baslik").single();
    if (error) hatalar.push(hataMetni(error));
    else if (data) basarili++;
  }
  yenile();
  return { tamam: true, veri: { basarili, hatalar: [...new Set(hatalar)] } };
}

export async function yorumEkle(gorev_id: string, yorum: string): Promise<Sonuc> {
  if (!yorum.trim()) return { hata: "Yorum boş olamaz." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("gorev_yorumlari").insert({ gorev_id, yorum: yorum.trim() });
  if (error) return { hata: hataMetni(error) };
  revalidatePath("/gorevler");
  return { tamam: true };
}

export type Yorum = { id: number; yorum: string; created_at: string; yazan: string | null };

export async function yorumlariGetir(gorev_id: string): Promise<Yorum[]> {
  const supabase = await supabaseSunucu();
  const { data } = await supabase
    .from("gorev_yorumlari")
    .select("id, yorum, created_at, kullanici:profiller(ad_soyad)")
    .eq("gorev_id", gorev_id)
    .order("created_at");
  return ((data ?? []) as unknown as { id: number; yorum: string; created_at: string; kullanici: { ad_soyad: string } | null }[]).map((y) => ({
    id: y.id,
    yorum: y.yorum,
    created_at: y.created_at,
    yazan: y.kullanici?.ad_soyad ?? null,
  }));
}

/** Kişisel görünüm tercihi (Liste, Pano veya Takvim). */
export async function gorunumKaydet(gorunum: string) {
  if (!["liste", "pano", "takvim"].includes(gorunum)) return;
  (await cookies()).set("gorev_gorunum", gorunum, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
