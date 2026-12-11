/**
 * Hizmet kategorileri: saç ekimi (mevcut akış) + burun, göğüs, diş, obezite.
 * Anahtarlar veritabanıyla aynıdır (musteriler.kategori, kategori_detay). Metinler Türkçe yazılır,
 * ekranda `cevir()` ile gösterilir.
 */
export type Kategori = "sac" | "burun" | "gogus" | "dis" | "obezite";
export const KATEGORILER: Kategori[] = ["sac", "burun", "gogus", "dis", "obezite"];
export const kategoriGecerli = (k: unknown): k is Kategori => typeof k === "string" && (KATEGORILER as string[]).includes(k);

export const KATEGORI_ADI: Record<Kategori, string> = {
  sac: "Saç ekimi",
  burun: "Burun estetiği",
  gogus: "Göğüs estetiği",
  dis: "Diş estetiği ve tedavisi",
  obezite: "Obezite ve metabolik cerrahi",
};
export const KATEGORI_KISA: Record<Kategori, string> = {
  sac: "Saç",
  burun: "Burun",
  gogus: "Göğüs",
  dis: "Diş",
  obezite: "Obezite",
};
export const KATEGORI_ACIKLAMA: Record<Kategori, string> = {
  sac: "Saç, sakal ve kaş ekimi",
  burun: "Rinoplasti, burun ucu ve nefes sorunları",
  gogus: "Büyütme, dikleştirme, küçültme",
  dis: "Gülüş tasarımı, implant, zirkonyum",
  obezite: "Tüp mide, gastrik bypass, mide balonu",
};
/** QR afişi ve form başlığı için */
export const KATEGORI_AFIS: Record<Kategori, string> = {
  sac: "Ücretsiz saç analizi",
  burun: "Ücretsiz burun estetiği ön değerlendirmesi",
  gogus: "Ücretsiz göğüs estetiği ön değerlendirmesi",
  dis: "Ücretsiz diş ön değerlendirmesi",
  obezite: "Ücretsiz obezite cerrahisi ön değerlendirmesi",
};

/** Kategori cevaplarının etiketleri (kategori_detay anahtarı → değer → ad) */
export const DETAY_ETIKETI: Record<string, Record<string, string>> = {
  islem: {
    estetik: "Estetik (görünüm)",
    fonksiyonel: "Fonksiyonel (nefes)",
    ikisi: "Estetik ve fonksiyonel",
    revizyon: "Revizyon (daha önce ameliyat oldum)",
    buyutme: "Büyütme",
    diklestirme: "Dikleştirme",
    kucultme: "Küçültme",
    buyutme_diklestirme: "Büyütme + dikleştirme",
    tup_mide: "Tüp mide",
    bypass: "Gastrik bypass",
    balon: "Mide balonu",
    bilmiyorum: "Henüz karar vermedim",
  },
  profil: {
    duz: "Düz",
    kalkik: "Hafif kalkık",
    klasik: "Klasik",
    dogal_kavisli: "Doğal kavisli",
    ince_uc: "İnce uç",
    kisa: "Kısa",
  },
  sekil: { yuvarlak: "Yuvarlak", damla: "Damla (anatomik)" },
  boyut: { dogal: "Doğal", orta: "Orta", dolgun: "Dolgun" },
  tedavi: {
    gulus_tasarimi: "Gülüş tasarımı",
    zirkonyum: "Zirkonyum kaplama",
    lamina: "Lamina (yaprak porselen)",
    implant: "İmplant",
    beyazlatma: "Diş beyazlatma",
    ortodonti: "Ortodonti / şeffaf plak",
    genel: "Genel diş tedavisi",
    bilmiyorum: "Henüz karar vermedim",
  },
  dis_sayisi: { "1_3": "1–3 diş", "4_9": "4–9 diş", "10_ustu": "10 ve üzeri", tam_agiz: "Tam ağız", bilmiyorum: "Bilmiyorum" },
  hastaliklar: {
    diyabet: "Diyabet",
    hipertansiyon: "Yüksek tansiyon",
    uyku_apnesi: "Uyku apnesi",
    reflu: "Reflü",
    eklem: "Eklem sorunları",
    yok: "Hiçbiri",
  },
  nefes_sorunu: { evet: "Var", hayir: "Yok" },
  onceki_ameliyat: { evet: "Evet", hayir: "Hayır" },
};
export const DETAY_ALAN_ADI: Record<string, string> = {
  islem: "İşlem",
  profil: "Beğenilen burun profili",
  sekil: "Şekil",
  boyut: "Boyut",
  tedavi: "Tedavi",
  dis_sayisi: "Diş sayısı",
  boy_cm: "Boy (cm)",
  kilo_kg: "Kilo (kg)",
  vki: "Vücut kitle indeksi",
  hastaliklar: "Eşlik eden durumlar",
  nefes_sorunu: "Nefes alma sorunu",
  onceki_ameliyat: "Daha önce ameliyat",
  ai_gorsel: "AI temsili görsel",
};

/** Formda sorulan seçenekler (sıra önemlidir) */
export const SECENEKLER = {
  burunIslem: ["estetik", "fonksiyonel", "ikisi", "revizyon"],
  burunProfil: ["duz", "kalkik", "klasik", "dogal_kavisli", "ince_uc", "kisa"],
  gogusIslem: ["buyutme", "diklestirme", "kucultme", "buyutme_diklestirme"],
  gogusSekil: ["yuvarlak", "damla"],
  gogusBoyut: ["dogal", "orta", "dolgun"],
  disTedavi: ["gulus_tasarimi", "zirkonyum", "lamina", "implant", "beyazlatma", "ortodonti", "genel", "bilmiyorum"],
  disSayisi: ["1_3", "4_9", "10_ustu", "tam_agiz", "bilmiyorum"],
  obeziteIslem: ["tup_mide", "bypass", "balon", "bilmiyorum"],
  hastaliklar: ["diyabet", "hipertansiyon", "uyku_apnesi", "reflu", "eklem", "yok"],
} as const;

/** Göğüs estetiği: işlem + hedef görünüm kartları (QR formunda tek adımda seçilir) */
export const GOGUS_SECIMLERI = [
  { grup: "buyutme", baslik: "Büyütme / Doğal form / Damla (anatomik)", islem: "buyutme", sekil: "damla", boyut: "dogal" },
  { grup: "buyutme", baslik: "Büyütme / Belirgin dolgunluk / Yuvarlak", islem: "buyutme", sekil: "yuvarlak", boyut: "dolgun" },
  { grup: "diklestirme", baslik: "Dikleştirme / Doğal toparlama", islem: "diklestirme", sekil: "damla", boyut: "dogal" },
  { grup: "diklestirme", baslik: "Dikleştirme / Dolgun ve dik", islem: "diklestirme", sekil: "yuvarlak", boyut: "orta" },
  { grup: "buyutme_diklestirme", baslik: "Büyütme + dikleştirme / Doğal hatlar", islem: "buyutme_diklestirme", sekil: "damla", boyut: "dogal" },
  { grup: "buyutme_diklestirme", baslik: "Büyütme + dikleştirme / Dolgun hatlar", islem: "buyutme_diklestirme", sekil: "yuvarlak", boyut: "dolgun" },
  { grup: "kucultme", baslik: "Küçültme / Doğal oran", islem: "kucultme", sekil: "damla", boyut: "dogal" },
  { grup: "kucultme", baslik: "Küçültme + toparlama", islem: "kucultme", sekil: "yuvarlak", boyut: "orta" },
] as const;
export const GOGUS_GRUBU: Record<string, string> = {
  buyutme: "Büyütme (hacim artırma)",
  diklestirme: "Dikleştirme (toparlama)",
  buyutme_diklestirme: "Büyütme + dikleştirme (kombine)",
  kucultme: "Küçültme (hafifletme ve form)",
};

/** Kategoriye göre istenen fotoğraf açıları (depo yolu: <hasta_id>/<aci>) */
export const KATEGORI_FOTOLARI: Record<Kategori, [string, string][]> = {
  sac: [
    ["on", "Ön"],
    ["arka", "Arka (tepe)"],
    ["sol", "Sol yan"],
    ["sag", "Sağ yan"],
  ],
  burun: [
    ["on", "Önden yüz"],
    ["sol", "Sol profil"],
    ["sag", "Sağ profil"],
    ["alt", "Alttan (burun tabanı)"],
  ],
  gogus: [
    ["on", "Önden"],
    ["sol", "Sol yan"],
    ["sag", "Sağ yan"],
  ],
  dis: [
    ["gulus", "Gülümserken"],
    ["on", "Dişler kapalı, önden"],
  ],
  obezite: [],
};
/** Panelde gösterilen tüm açılar (yeni kategoriler ve AI görseli dahil) */
export const TUM_FOTO_ADLARI: Record<string, string> = {
  on: "Ön",
  arka: "Arka (tepe)",
  sol: "Sol",
  sag: "Sağ",
  alt: "Alttan",
  gulus: "Gülüş",
  ai_temsili: "AI temsili görsel",
};
export const AI_GORSEL_YOLU = "ai_temsili";
/** AI temsili görsel yalnızca bu kategorilerde ve bu fotoğraftan üretilir */
export const AI_KATEGORILERI: Kategori[] = ["burun"];
export const AI_KAYNAK_FOTO: Partial<Record<Kategori, string>> = { burun: "sol" };

/** Onay metinlerinin sürümü: metin değişince artırılır, riza_kayitlari'na yazılır. */
export const RIZA_SURUMU = "2026-12-v1";

export const AI_UYARISI =
  "Bu görsel yapay zekâ ile üretilmiş temsili bir canlandırmadır. Ameliyat sonucunu göstermez ve hiçbir sonuç garantisi vermez. Gerçek sonuç; anatominize, doku yapınıza ve doktor muayenesine göre değişir.";
