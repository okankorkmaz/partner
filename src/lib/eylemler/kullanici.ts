"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { EPOSTA_DESENI } from "@/lib/sifre";
import type { Sonuc } from "./musteri";

async function koken() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function hataMetni(m?: string) {
  if (!m) return "İşlem tamamlanamadı.";
  if (/row-level security|permission denied/i.test(m)) return "Bu işlem için yetkiniz yok.";
  if (/davetler_bekleyen_tekil|duplicate key/i.test(m)) return "Bu e-posta için bekleyen bir davet zaten var.";
  return m;
}

export async function davetOlustur(girdi: { e_posta: string; rol: string; hitap: string; is_ortagi_id?: string }): Promise<Sonuc<{ baglanti: string }>> {
  const e = girdi.e_posta.trim().toLowerCase();
  if (!EPOSTA_DESENI.test(e)) return { hata: "Geçerli bir e-posta adresi girin." };
  if (!["yonetici", "satis_yoneticisi", "berber"].includes(girdi.rol)) return { hata: "Rol seçin." };
  if (girdi.rol === "berber" && !girdi.is_ortagi_id) return { hata: "İş ortağı hesabı için iş ortağı kaydını seçin." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase
    .from("davetler")
    .insert({ e_posta: e, rol: girdi.rol, hitap: girdi.hitap || null, is_ortagi_id: girdi.rol === "berber" ? girdi.is_ortagi_id : null })
    .select("token")
    .single();
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true, veri: { baglanti: `${await koken()}/davet/${data.token}` } };
}

export async function davetIptal(id: string): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("davetler").update({ iptal: true }).eq("id", id);
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true };
}

export async function davetBaglantisi(token: string) {
  return `${await koken()}/davet/${token}`;
}

export async function sifreBaglantisiOlustur(talep: string): Promise<Sonuc<{ baglanti: string }>> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("sifre_baglantisi_olustur", { p_talep: talep });
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true, veri: { baglanti: `${await koken()}/sifre-yenile?t=${data as string}` } };
}

export async function kullaniciDurumu(id: string, aktif: boolean): Promise<Sonuc> {
  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("profiller").update({ aktif }).eq("id", id);
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true };
}
