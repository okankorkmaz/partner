import type { Rol } from "@/lib/etiketler";

export interface PersonelOzeti {
  rol: Exclude<Rol, "berber" | "musteri">;
  donem_baslangic: string;
  kartlar: {
    toplam_musteri: number;
    donem_yeni_musteri: number;
    havuz: number;
    donem_yeni_aday: number;
    aktif_surec: number;
    donem_yeni_surec: number;
    donem_randevu: number;
    donem_islem: number;
    aktif_is_ortagi: number;
    donem_yeni_is_ortagi: number;
    bekleyen_gorev: number;
  };
  performans: {
    aylik: { ay: string; onaylanan: number }[];
    donem_onaylanan: number;
    donem_tahsilat: number;
    donusum_orani: number | null;
  };
  asama_dagilimi: { ad: string; sira: number; grup: string; sayi: number }[];
  donem_kayip: { kaybedildi: number; iptal: number };
  yaklasan_randevular: { id: string; musteri_id: string; ad_soyad: string; baslangic: string; durum: string; tur: string; sorumlu: string | null }[];
  bekleyen_gorevler: { id: string; baslik: string; son_tarih: string | null; oncelik: string; musteri_id: string | null; sorumlu: string | null }[];
  son_islemler: { id: number; tur: string; aciklama: string; created_at: string; musteri_id: string | null; kullanici: string | null }[];
  satis_yoneticileri: { id: string; ad_soyad: string; aktif: number; onaylanan: number; tahsilat: number }[] | null;
  is_ortaklari: { id: string; ad: string; yonlendirme: number; satis: number; bekleyen_komisyon: number }[] | null;
}

/** Yönetici ana sayfası: hangi iş ortağı hangi müşteriyi yönlendirdi */
export interface OrtakYonlendirmeleri {
  toplam: number;
  qr: number;
  liste: { id: string; musteri_no: number; ad_soyad: string; created_at: string; qr: boolean; is_ortagi_id: string; ortak: string; sorumlu: string | null; asama: string | null }[];
}

export interface BerberOzeti {
  rol: "berber";
  kartlar: {
    toplam_yonlendirme: number;
    bu_ay_yonlendirme: number;
    satisa_donusen: number;
    komisyon: Record<string, number>;
  };
  son_yonlendirmeler: { id: string; ad_soyad: string; asama: string | null; durum: string; created_at: string }[];
  yonlendirme_kodu: string | null;
}

export interface MusteriOzeti {
  rol: "musteri";
  randevular: { id: string; baslangic: string; durum: string; tur: string }[];
  asama: string | null;
  odemeler: { aciklama: string; tutar: number; para_birimi: string; vade: string; durum: string }[];
}

export type AnaSayfaOzeti = PersonelOzeti | BerberOzeti | MusteriOzeti;
