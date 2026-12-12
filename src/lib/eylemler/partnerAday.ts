"use server";

import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import type { Sonuc } from "./musteri";

function hataMetni(e: { message?: string; code?: string } | null | undefined) {
  const m = e?.message ?? "";
  if (e?.code === "42501" || /row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  return m || "İşlem tamamlanamadı. Lütfen yeniden deneyin.";
}

function yenile() {
  revalidatePath("/partner-adaylari");
}

export type PartnerGecmisi = { id: number; tur: "not" | "sistem"; metin: string; created_at: string; kullanici: string | null };

/** Adayın notları ve olayları (yeniden eskiye). RLS: adayı görebilen görür. */
export async function partnerAdayGecmisi(aday: string): Promise<PartnerGecmisi[]> {
  const supabase = await supabaseSunucu();
  const { data } = await supabase
    .from("ortak_adayi_gecmisi")
    .select("id, tur, metin, created_at, kullanici:profiller(ad_soyad)")
    .eq("aday_id", aday)
    .order("created_at", { ascending: false })
    .limit(200);
  return ((data ?? []) as unknown as { id: number; tur: "not" | "sistem"; metin: string; created_at: string; kullanici: { ad_soyad: string } | null }[]).map((r) => ({
    id: r.id,
    tur: r.tur,
    metin: r.metin,
    created_at: r.created_at,
    kullanici: r.kullanici?.ad_soyad ?? null,
  }));
}

export async function partnerAdaySahiplen(aday: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("ortak_adayi_sahiplen", { p_aday: aday });
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}

/** Yönetici: personele atar; kullanıcı boşsa havuza geri bırakır. */
export async function partnerAdayAta(aday: string, kullanici: string | null): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("ortak_adayi_ata", { p_aday: aday, p_kullanici: kullanici || null });
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}

export async function partnerAdayAsama(aday: string, asama: string, neden?: string): Promise<Sonuc> {
  if (asama === "olumsuz" && !neden?.trim()) return { hata: "Olumsuz sonuç için neden yazın." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("ortak_adayi_asama", { p_aday: aday, p_asama: asama, p_neden: neden?.trim() || null });
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}

export async function partnerAdayNot(aday: string, metin: string): Promise<Sonuc> {
  if (!metin.trim()) return { hata: "Not boş olamaz." };
  const supabase = await supabaseSunucu();
  const { error } = await supabase.rpc("ortak_adayi_not", { p_aday: aday, p_metin: metin.trim() });
  if (error) return { hata: hataMetni(error) };
  yenile();
  return { tamam: true };
}
