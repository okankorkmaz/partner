import type { supabaseSunucu } from "@/lib/supabase/sunucu";

export type RandevuSatiri = {
  id: string;
  randevu_no: number;
  musteri_id: string;
  ad_soyad: string;
  musteri_no: number;
  surec_id: string | null;
  surec_no: number | null;
  tur_id: number;
  tur: string;
  baslangic: string;
  bitis: string;
  durum: string;
  notlar: string | null;
  iptal_nedeni: string | null;
  sorumlu_id: string;
  sorumlu_adi: string | null;
  doktor_id: string | null;
  doktor_adi: string | null;
  gorevli_adi: string | null;
  yer: string | null;
  cakisma_onayli: boolean;
  olusturan_adi: string | null;
  created_at: string;
  updated_at: string;
};

export const RANDEVU_ALANLARI =
  "id, randevu_no, musteri_id, ad_soyad, musteri_no, surec_id, surec_no, tur_id, tur, baslangic, bitis, durum, notlar, iptal_nedeni, sorumlu_id, sorumlu_adi, doktor_id, doktor_adi, gorevli_adi, yer, cakisma_onayli, olusturan_adi, created_at, updated_at";

export type Secenekler = {
  musteriler: { id: string; ad: string }[];
  turler: { id: number; ad: string }[];
  doktorlar: { id: string; ad: string; aktif: boolean }[];
  gorevliler: { id: string; ad: string }[];
};

/** Randevu formu ve filtreler için seçenekler. */
export async function secenekleriGetir(supabase: Awaited<ReturnType<typeof supabaseSunucu>>, ben: string, satisci: boolean): Promise<Secenekler> {
  let mq = supabase.from("musteri_listesi").select("id, ad_soyad, musteri_no").eq("durum", "aktif").order("ad_soyad").limit(1000);
  if (satisci) mq = mq.eq("sorumlu_id", ben);
  const gq = satisci
    ? supabase.from("profiller").select("id, ad_soyad").eq("id", ben)
    : supabase.from("profiller").select("id, ad_soyad").in("rol", ["yonetici", "satis_yoneticisi"]).eq("aktif", true).order("ad_soyad");
  const [m, t, d, g] = await Promise.all([
    mq,
    supabase.from("randevu_turleri").select("id, ad").order("id"),
    supabase.from("doktorlar").select("id, unvan, ad_soyad, aktif").order("ad_soyad"),
    gq,
  ]);
  return {
    musteriler: ((m.data ?? []) as { id: string; ad_soyad: string; musteri_no: number }[]).map((x) => ({ id: x.id, ad: x.ad_soyad })),
    turler: (t.data ?? []) as { id: number; ad: string }[],
    doktorlar: ((d.data ?? []) as { id: string; unvan: string; ad_soyad: string; aktif: boolean }[]).map((x) => ({ id: x.id, ad: `${x.unvan} ${x.ad_soyad}`, aktif: x.aktif })),
    gorevliler: ((g.data ?? []) as { id: string; ad_soyad: string }[]).map((x) => ({ id: x.id, ad: x.ad_soyad })),
  };
}

/** Görünürdeki randevular arasında çakışanlar (aynı doktor, aynı oda veya doktorsuz aynı görevli). */
export function cakisanlar(liste: RandevuSatiri[]) {
  const sonuc = new Map<string, RandevuSatiri[]>();
  const canli = liste.filter((r) => r.durum !== "iptal");
  for (const a of canli)
    for (const b of canli) {
      if (a.id >= b.id || !(a.baslangic < b.bitis && b.baslangic < a.bitis)) continue;
      const ayni =
        (a.doktor_id && a.doktor_id === b.doktor_id) ||
        (a.yer && a.yer !== "Görüntülü" && a.yer === b.yer) ||
        (!a.doktor_id && !b.doktor_id && a.sorumlu_id === b.sorumlu_id);
      if (!ayni) continue;
      sonuc.set(a.id, [...(sonuc.get(a.id) ?? []), b]);
      sonuc.set(b.id, [...(sonuc.get(b.id) ?? []), a]);
    }
  return sonuc;
}
