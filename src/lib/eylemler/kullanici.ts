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

export async function davetOlustur(girdi: {
  e_posta: string;
  rol: string;
  hitap: string;
  is_ortagi_id?: string;
  ad_soyad?: string;
  telefon?: string;
}): Promise<Sonuc<{ baglanti: string; son: string }>> {
  const e = girdi.e_posta.trim().toLowerCase();
  const ad = (girdi.ad_soyad ?? "").trim().replace(/\s+/g, " ");
  const tel = (girdi.telefon ?? "").replace(/\D/g, "");
  if (!ad) return { hata: "Ad soyad zorunludur." };
  if (!EPOSTA_DESENI.test(e)) return { hata: "Geçerli bir e-posta adresi girin." };
  if (tel && !/^0?5\d{9}$/.test(tel)) return { hata: "Telefon numarası 05XX XXX XX XX biçiminde olmalı." };
  if (!["yonetici", "satis_yoneticisi", "berber"].includes(girdi.rol)) return { hata: "Rol seçin." };
  if (girdi.rol === "berber" && !girdi.is_ortagi_id) return { hata: "İş ortağı hesabı için iş ortağı kaydını seçin." };
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase
    .from("davetler")
    .insert({
      e_posta: e,
      rol: girdi.rol,
      hitap: girdi.hitap || null,
      is_ortagi_id: girdi.rol === "berber" ? girdi.is_ortagi_id : null,
      ad_soyad: ad,
      telefon: tel ? (tel.startsWith("0") ? tel : "0" + tel) : null,
    })
    .select("token, son_gecerlilik")
    .single();
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true, veri: { baglanti: `${await koken()}/davet/${data.token}`, son: data.son_gecerlilik as string } };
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

/** Talep beklemeden kullanıcıya 24 saatlik şifre yenileme bağlantısı */
export async function kullaniciSifreBaglantisi(kullanici: string): Promise<Sonuc<{ baglanti: string }>> {
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.rpc("kullanici_sifre_baglantisi", { p_kullanici: kullanici });
  if (error) return { hata: hataMetni(error.message) };
  revalidatePath("/kullanicilar");
  return { tamam: true, veri: { baglanti: `${await koken()}/sifre-yenile?t=${data as string}` } };
}

/** Süresi dolan daveti aynı bilgilerle yeniden oluşturur; eski bağlantı geçersiz olur. */
export async function davetYenile(id: string): Promise<Sonuc<{ baglanti: string; son: string }>> {
  const supabase = await supabaseSunucu();
  const { data: d, error: e1 } = await supabase.from("davetler").select("e_posta, rol, hitap, is_ortagi_id, ad_soyad, telefon").eq("id", id).single();
  if (e1 || !d) return { hata: "Davet bulunamadı." };
  const { error: e2 } = await supabase.from("davetler").update({ iptal: true }).eq("id", id);
  if (e2) return { hata: hataMetni(e2.message) };
  return davetOlustur({ e_posta: d.e_posta, rol: d.rol, hitap: d.hitap ?? "", is_ortagi_id: d.is_ortagi_id ?? undefined, ad_soyad: d.ad_soyad ?? d.e_posta.split("@")[0], telefon: d.telefon ?? "" });
}
