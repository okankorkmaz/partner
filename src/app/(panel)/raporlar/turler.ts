/** Rapor türleri ve dönemler (sunucu ve istemci ortak). */
export type RaporTuru = "genel" | "satis" | "musteri" | "ortak" | "randevu" | "gorev" | "tahsilat" | "komisyon";
export type Donem = "bu-ay" | "gecen-ay" | "son-3" | "son-6" | "bu-yil" | "ozel";
export type Renk = "altin" | "mavi" | "yesil" | "kirmizi" | "turuncu";

export interface RaporModeli {
  baslik: string;
  aciklama: string;
  kpis: { baslik: string; deger: string; alt: string; renk?: Renk }[];
  grafikBaslik: string;
  grafikNot: string;
  tur: "bar" | "hbar";
  seri: { ad: string; deger: number; metin: string; renk?: Renk }[];
  one: string;
  tabloBaslik: string;
  basliklar: string[];
  satirlar: (string | number)[][];
}

export const RAPOR_TURLERI: { kod: RaporTuru; baslik: string; kisa: string; aciklama: string }[] = [
  { kod: "genel", baslik: "Genel Raporlar", kisa: "Genel Raporlar", aciklama: "İşletmenin tüm modüllerden dönemsel özeti." },
  { kod: "satis", baslik: "Satış Performans Raporu", kisa: "Satış Performans", aciklama: "Dönüşüm, satış süresi ve satış yöneticisi performansı." },
  { kod: "musteri", baslik: "Hasta Raporu", kisa: "Hasta", aciklama: "Hasta sayıları, ilk başvuru kaynakları ve şehirler." },
  { kod: "ortak", baslik: "İş Ortağı Performans Raporu", kisa: "İş Ortağı Performans", aciklama: "Yönlendirme, dönüşüm ve komisyon maliyeti." },
  { kod: "randevu", baslik: "Randevu Raporu", kisa: "Randevu", aciklama: "Randevu türleri, gerçekleşme ve iptal oranları." },
  { kod: "gorev", baslik: "Görev Raporu", kisa: "Görev", aciklama: "Açık, geciken ve tamamlanan görevler." },
  { kod: "tahsilat", baslik: "Tahsilat Raporu", kisa: "Tahsilat", aciklama: "Onaylı tahsilatlar, yöntemler ve bekleyen onaylar." },
  { kod: "komisyon", baslik: "Komisyon Raporu", kisa: "Komisyon", aciklama: "Hak edilen, ödenen ve itiraz edilen komisyonlar." },
];

/** Yalnızca Ana Yönetici'nin göreceği raporlar (tüm kliniğin iş ortağı ve komisyon verisi). */
export const YONETICI_RAPORLARI: RaporTuru[] = ["ortak", "komisyon"];

export const DONEMLER: { kod: Donem; ad: string }[] = [
  { kod: "bu-ay", ad: "Bu ay" },
  { kod: "gecen-ay", ad: "Geçen ay" },
  { kod: "son-3", ad: "Son 3 ay" },
  { kod: "son-6", ad: "Son 6 ay" },
  { kod: "bu-yil", ad: "Bu yıl" },
  { kod: "ozel", ad: "Özel aralık" },
];

