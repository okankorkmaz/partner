export type GorevSatiri = {
  id: string;
  gorev_no: number;
  ust_gorev_id: string | null;
  baslik: string;
  aciklama: string | null;
  sorumlu_id: string | null;
  sorumlu_adi: string | null;
  kategori: string | null;
  oncelik: string;
  durum: string;
  durum_gerekcesi: string | null;
  son_tarih: string | null;
  hatirlatma: string | null;
  musteri_id: string | null;
  musteri_adi: string | null;
  musteri_no: number | null;
  surec_id: string | null;
  surec_no: number | null;
  arsiv: boolean;
  olusturan_id: string | null;
  olusturan_adi: string | null;
  created_at: string;
  updated_at: string;
  alt_toplam: number;
  alt_tamam: number;
  yorum_sayisi: number;
};

export const GOREV_ALANLARI =
  "id, gorev_no, ust_gorev_id, baslik, aciklama, sorumlu_id, sorumlu_adi, kategori, oncelik, durum, durum_gerekcesi, son_tarih, hatirlatma, musteri_id, musteri_adi, musteri_no, surec_id, surec_no, arsiv, olusturan_id, olusturan_adi, created_at, updated_at, alt_toplam, alt_tamam, yorum_sayisi";

export type Kisi = { id: string; ad: string };

export type Gorunum = "liste" | "pano" | "takvim";

export const KAPALI = ["tamamlandi", "iptal"];
export const acikMi = (g: Pick<GorevSatiri, "durum">) => !KAPALI.includes(g.durum);
export const gecikmisMi = (g: Pick<GorevSatiri, "durum" | "son_tarih">, simdi: number) => acikMi(g) && !!g.son_tarih && Date.parse(g.son_tarih) < simdi;

/** "2 gün kaldı", "3 saat gecikti" */
export function kalanSure(iso: string, simdi: number) {
  const fark = Date.parse(iso) - simdi;
  const dk = Math.round(Math.abs(fark) / 60000);
  const metin = dk < 60 ? `${Math.max(dk, 1)} dk` : dk < 1440 ? `${Math.floor(dk / 60)} saat` : `${Math.floor(dk / 1440)} gün`;
  return fark >= 0 ? `${metin} kaldı` : `${metin} gecikti`;
}

/** ISO → "YYYY-MM-DDTHH:MM" (İstanbul saati, datetime-local için) */
export function yerelGirdi(iso: string | null) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .format(new Date(iso))
    .replace(" ", "T")
    .slice(0, 16);
}

export const gorevNo = (n: number | null | undefined) => (n ? `GRV-${String(n).padStart(4, "0")}` : "—");
