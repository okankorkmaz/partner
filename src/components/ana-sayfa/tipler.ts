import type { Rol } from "@/lib/etiketler";

export interface PersonelOzeti {
  rol: Exclude<Rol, "berber" | "musteri">;
  kartlar: {
    toplam_musteri: number;
    toplam_musteri_onceki: number;
    yeni_lead: number;
    yeni_lead_onceki: number;
    havuzdaki_lead: number;
    bu_ay_randevu: number;
    onceki_ay_randevu: number;
    aktif_is_ortagi: number;
    aktif_is_ortagi_onceki: number;
    bekleyen_gorev: number;
    onay_bekleyen_tahsilat: number;
  };
  aylik_trend: { ay: string; musteri: number; lead: number; randevu: number; is_ortagi: number; teklif: number; satis: number }[];
  asama_dagilimi: { gorusme: number; teklif: number; satis: number; diger: number };
  yaklasan_randevular: { id: string; ad_soyad: string; baslangic: string; durum: string; tur: string }[];
  son_aktiviteler: { id: number; tur: string; aciklama: string; created_at: string }[];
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
