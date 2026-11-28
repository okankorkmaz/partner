"use server";

import { revalidatePath } from "next/cache";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import type { Sonuc } from "./musteri";

const DESTEK_TURLERI = ["Hata", "Öneri", "Soru", "Erişim talebi"];
const ETKILER = ["İşimi engelliyor", "Zorlaştırıyor", "Küçük sorun"];

export async function destekGonder(g: {
  tur: string;
  modul: string;
  etki: string;
  baslik: string;
  aciklama: string;
  adimlar: string;
  sayfa: string;
  tarayici: string;
}): Promise<Sonuc<{ no: number }>> {
  if (!DESTEK_TURLERI.includes(g.tur)) return { hata: "Talep türünü seçin." };
  if (!g.modul.trim()) return { hata: "Modül seçin." };
  if (!g.baslik.trim()) return { hata: "Kısa bir başlık yazın." };
  if (g.aciklama.trim().length < 20) return { hata: "Açıklama en az 20 karakter olmalıdır." };
  const hata = g.tur === "Hata";
  const supabase = await supabaseSunucu();
  const { data, error } = await supabase
    .from("destek_talepleri")
    .insert({
      tur: g.tur,
      modul: g.modul.trim().slice(0, 60),
      etki: hata && ETKILER.includes(g.etki) ? g.etki : null,
      baslik: g.baslik.trim().slice(0, 160),
      aciklama: g.aciklama.trim().slice(0, 4000),
      adimlar: hata ? g.adimlar.trim().slice(0, 4000) || null : null,
      sayfa: g.sayfa.slice(0, 200) || null,
      tarayici: g.tarayici.slice(0, 120) || null,
    })
    .select("talep_no")
    .single();
  if (error) return { hata: /row-level security/i.test(error.message) ? "Talep oluşturulamadı; oturumunuzu yenileyin." : error.message };
  revalidatePath("/destek");
  return { tamam: true, veri: { no: data.talep_no as number } };
}

export async function destekYanitla(id: string, durum: string, yanit: string): Promise<Sonuc> {
  if (!["acik", "inceleniyor", "planlandi", "cozuldu"].includes(durum)) return { hata: "Durum seçin." };
  const supabase = await supabaseSunucu();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("destek_talepleri")
    .update({ durum, yanit: yanit.trim() || null, yanitlayan_id: user?.id ?? null, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { hata: /row-level security|permission/i.test(error.message) ? "Bu işlem için yetkiniz yok." : error.message };
  revalidatePath("/destek");
  return { tamam: true };
}
