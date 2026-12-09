import type { Kategori } from "@/lib/estetik";

export type Bolum = { baslik: string; paragraflar?: string[]; liste?: string[] };
export type Soru = { soru: string; cevap: string };

export type KategoriIcerigi = {
  /** Kısa ad: menü ve kartlar */
  ad: string;
  /** <title> (60 karakter civarı) */
  baslik: string;
  /** meta description (150–160 karakter) */
  aciklama: string;
  h1: string;
  giris: string;
  /** schema.org MedicalProcedure adı ve türü */
  islemAdi: string;
  islemTuru: "SurgicalProcedure" | "NoninvasiveProcedure" | "PercutaneousProcedure";
  vucutBolgesi: string;
  bolumler: Bolum[];
  sorular: Soru[];
};

export type SiteMetinleri = {
  dilAdi: string;
  digerDil: string;
  anaSayfa: { baslik: string; aciklama: string; h1: string; giris: string; bolumler: Bolum[] };
  menu: { anaSayfa: string; tedaviler: string; iletisim: string; personel: string };
  basvuru: string;
  basvuruAciklama: string;
  ara: string;
  sssBaslik: string;
  digerTedaviler: string;
  detayliBilgi: string;
  uyari: string;
  iletisimBaslik: string;
  iletisimAciklama: string;
  adres: string;
  telefon: string;
  eposta: string;
  calismaSaatleri: string;
  gizlilik: string;
  haklar: string;
  kategoriler: Record<Kategori, KategoriIcerigi>;
};
