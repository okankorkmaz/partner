import type { SupabaseClient } from "@supabase/supabase-js";

export type ListeParametreleri = {
  d?: string;
  q?: string;
  asama?: string;
  kaynak?: string;
  sorumlu?: string;
  sira?: string;
  yon?: string;
  s?: string;
  n?: string;
  yeni?: string;
};

export type MusteriSatiri = {
  id: string;
  musteri_no: number;
  ad_soyad: string;
  telefon: string;
  kaynak: string;
  durum: string;
  is_ortagi_adi: string | null;
  sorumlu_id: string | null;
  sorumlu_adi: string | null;
  surec_id: string | null;
  asama_adi: string | null;
  asama_sira: number | null;
  son_iletisim: string | null;
  created_at: string;
};

export const SEKMELER = [
  ["aktif", "Aktif"],
  ["pasif", "Pasif"],
  ["arsiv", "Arşiv"],
] as const;

export function durumSec(d?: string) {
  return SEKMELER.some(([k]) => k === d) ? (d as string) : "aktif";
}

/** Arama metnini PostgREST "or" filtresine güvenle yerleştirir. */
function aramaFiltresi(q: string) {
  const temiz = q.replace(/[,()*\\"]/g, " ").trim();
  if (!temiz) return null;
  const parcalar = [`ad_soyad.ilike.*${temiz}*`];
  const rakam = temiz.replace(/\D/g, "");
  if (rakam.length >= 3) parcalar.push(`telefon_norm.ilike.*${rakam.replace(/^0/, "")}*`);
  const no = temiz.replace(/^(MÜŞ|MUS|MÜS)-?/i, "");
  if (/^\d{1,9}$/.test(no)) parcalar.push(`musteri_no.eq.${Number(no)}`);
  return parcalar.join(",");
}

/** Liste ve dışa aktarma için aynı filtrelerle sorgu kurar. */
export function musteriSorgusu(supabase: SupabaseClient, p: ListeParametreleri, secim = "*", sayim = false) {
  let s = supabase.from("musteri_listesi").select(secim, sayim ? { count: "exact" } : undefined).eq("durum", durumSec(p.d));
  const arama = p.q ? aramaFiltresi(p.q) : null;
  if (arama) s = s.or(arama);
  if (p.asama && /^\d+$/.test(p.asama)) s = s.eq("asama_id", Number(p.asama));
  if (p.kaynak) s = s.eq("kaynak", p.kaynak);
  if (p.sorumlu === "havuz") s = s.is("sorumlu_id", null);
  else if (p.sorumlu && /^[0-9a-f-]{36}$/.test(p.sorumlu)) s = s.eq("sorumlu_id", p.sorumlu);
  const artan = p.sira === "ad" ? p.yon !== "desc" : p.yon === "asc";
  if (p.sira === "ad") s = s.order("ad_soyad", { ascending: artan });
  else s = s.order("created_at", { ascending: artan });
  return s;
}
