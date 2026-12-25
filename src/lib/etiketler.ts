/** Veritabanı anahtarlarının Türkçe arayüz karşılıkları. Arayüzde ham anahtar gösterilmez. */
import { cevir, yerel } from "@/lib/i18n";

export type Rol = "ana_yonetici" | "yonetici" | "satis_yoneticisi" | "berber" | "musteri";

export const ROL_ADI: Record<Rol, string> = {
  ana_yonetici: "Ana Yönetici",
  yonetici: "Yönetici",
  satis_yoneticisi: "Satış Yöneticisi",
  berber: "İş Ortağı",
  musteri: "Hasta",
};

export const RANDEVU_DURUMU: Record<string, string> = {
  talep_edildi: "Talep Edildi",
  onaylandi: "Onaylandı",
  tamamlandi: "Tamamlandı",
  iptal: "İptal Edildi",
};

export const MUSTERI_DURUMU: Record<string, string> = {
  aktif: "Aktif",
  pasif: "Pasif",
  arsiv: "Arşivlenmiş",
  birlesik: "Birleştirilmiş",
};

export const ODEME_DURUMU: Record<string, string> = {
  bekliyor: "Bekliyor",
  kismen_odendi: "Kısmen Ödendi",
  odendi: "Ödendi",
  gecikti: "Gecikti",
  iptal: "İptal Edildi",
};

export const PARA_SIMGESI: Record<string, string> = { TRY: "TL", EUR: "EUR", USD: "USD" };

export function tutar(deger: number, para = "TRY") {
  return `${new Intl.NumberFormat(yerel(), { maximumFractionDigits: 2 }).format(deger)} ${PARA_SIMGESI[para] ?? para}`;
}

export function tarihSaat(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(yerel(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  })
    .format(d)
    .replace(",", "");
}

export function tarih(iso: string) {
  return new Intl.DateTimeFormat(yerel(), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" }).format(
    new Date(iso),
  );
}

/** "2 saat önce" biçiminde göreli zaman */
export function goreliZaman(iso: string, simdi = Date.now()) {
  const fark = Math.max(0, simdi - new Date(iso).getTime());
  const dk = Math.floor(fark / 60000);
  if (dk < 1) return "az önce";
  if (dk < 60) return `${dk} dakika önce`;
  const sa = Math.floor(dk / 60);
  if (sa < 24) return `${sa} saat önce`;
  const gun = Math.floor(sa / 24);
  if (gun < 30) return `${gun} gün önce`;
  return tarih(iso);
}

const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
/** "2026-11" → "Kas 2026" */
export function ayEtiketi(yilAy: string) {
  const [y, a] = yilAy.split("-").map(Number);
  return `${cevir(AYLAR[a - 1])} ${y}`;
}

/** İstek anındaki zaman (sunucu bileşenleri için). */
export function suAn() {
  return Date.now();
}

// ---------------------------------------------------------------------
// Tasarım sistemi etiketleri (renk sınıfları globals.css: t-gray, t-blue…)
// ---------------------------------------------------------------------

export const KAYNAK_ADI: Record<string, string> = {
  berber: "İş Ortağı",
  form: "İnternet Sitesi",
  telefon: "Telefon",
  tavsiye: "Tavsiye",
  etkinlik: "Etkinlik / Fuar",
  manuel: "Diğer",
};
/** Yeni hasta panelindeki seçenekler */
export const KAYNAK_SECENEKLERI: [string, string][] = [
  ["berber", "İş Ortağı Yönlendirmesi"],
  ["form", "İnternet Sitesi"],
  ["telefon", "Telefon"],
  ["tavsiye", "Tavsiye"],
  ["etkinlik", "Etkinlik / Fuar"],
  ["manuel", "Diğer"],
];

/* ---------------- Aday saç analizi ---------------- */
export const NORWOOD_DERECELERI = ["1", "2", "3", "4", "5", "6", "7"] as const;
/** Kayıtlı derece Norwood değeriyse "Norwood 4", eski serbest metinse olduğu gibi. */
export function norwoodEtiketi(d: string | null | undefined) {
  if (!d) return null;
  return /^[1-7]$/.test(d) ? `Norwood ${d}` : d;
}
export const DOKULME_SURESI_SECENEKLERI: [string, string][] = [
  ["0", "1 yıldan az"],
  ...Array.from({ length: 9 }, (_, i) => [String(i + 1), `${i + 1} yıl`] as [string, string]),
  ["10", "10 yıl ve üzeri"],
];
export function dokulmeSuresiEtiketi(y: number | string | null | undefined) {
  if (y === null || y === undefined || y === "") return null;
  const n = Number(y);
  if (n <= 0) return "1 yıldan az";
  if (n >= 10) return "10 yıl ve üzeri";
  return `${n} yıl`;
}
export const ISLEM_ZAMANI: Record<string, string> = {
  hemen: "Hemen",
  uc_ay: "3 ay içinde",
  on_iki_ay: "12 ay içinde",
  bilgi: "Sadece bilgi almak istiyor",
};
export const TEKNIK_ADI: Record<string, string> = {
  fue: "FUE",
  dhi: "DHI",
  safir_fue: "Safir FUE",
  karar_verilmedi: "Henüz karar vermedi",
};
export const DIL_SECENEKLERI = ["Türkçe", "İngilizce", "Almanca", "Fransızca", "İspanyolca", "İtalyanca", "Rusça", "Arapça", "Lehçe", "Felemenkçe", "Özbekçe"];
export const ULKE_ONERILERI = [
  "Türkiye", "Almanya", "Birleşik Krallık", "Fransa", "Hollanda", "Belçika", "İtalya", "İspanya", "Polonya",
  "Avusturya", "İsviçre", "Rusya", "Azerbaycan", "Birleşik Arap Emirlikleri", "Suudi Arabistan", "Katar",
  "Kuveyt", "Irak", "Amerika Birleşik Devletleri", "Kanada", "Avustralya",
];
export const FOTO_ACILARI: [string, string][] = [
  ["on", "Ön"],
  ["arka", "Arka (tepe)"],
  ["sol", "Sol yan"],
  ["sag", "Sağ yan"],
];
export const FOTO_KOVASI = "aday-fotograflari";
export const FOTO_AZAMI_BAYT = 8 * 1024 * 1024;
export const FOTO_TURLERI = ["image/jpeg", "image/png", "image/webp"];

/** Aşama sırasına göre etiket sınıfı: başlangıç gri/mavi, değerlendirme altın, kazanım yeşil, kapanış lacivert. */
export function asamaSinifi(sira: number | null | undefined, grup?: string | null) {
  if (grup === "kayip") return "t-red";
  if (!sira) return "t-gray";
  if (sira <= 2) return "t-gray";
  if (sira <= 5) return "t-blue";
  if (sira <= 7) return "t-gold";
  if (sira === 8) return "t-orange";
  if (sira <= 11) return "t-green";
  return "t-navy";
}
export function asamaRengi(sira: number) {
  return ["#8A93A6", "#8A93A6", "#1E4FB8", "#1E4FB8", "#1E4FB8", "#C9A86A", "#C9A86A", "#C2610C", "#1F8A5B", "#1F8A5B", "#1F8A5B", "#0F1E3D"][sira - 1] ?? "#8A93A6";
}

export const ONCELIK: Record<string, [string, string]> = {
  yuksek: ["Yüksek", "t-red"],
  normal: ["Normal", "t-blue"],
  dusuk: ["Düşük", "t-gray"],
};
export const GOREV_DURUMU: Record<string, [string, string]> = {
  yapilacak: ["Yapılacak", "t-gray"],
  devam_ediyor: ["Devam Ediyor", "t-blue"],
  beklemede: ["Beklemede", "t-orange"],
  tamamlandi: ["Tamamlandı", "t-green"],
  iptal: ["İptal Edildi", "t-red"],
};
export const GORUSME_SONUCU: Record<string, string> = {
  basarili: "Olumlu, takip edilecek",
  cevap_bekleniyor: "Düşünecek",
  ulasilamadi: "Ulaşılamadı",
  olumsuz: "Olumsuz",
};
export const GORUSME_TURLERI = ["Telefon", "Yüz yüze", "Görüntülü"] as const;
export const RANDEVU_DURUM_ETIKETI: Record<string, [string, string]> = {
  talep_edildi: ["Talep Edildi", "t-orange"],
  onaylandi: ["Planlandı", "t-blue"],
  tamamlandi: ["Gerçekleşti", "t-green"],
  iptal: ["İptal Edildi", "t-red"],
};
export function randevuTuruSinifi(tur: string) {
  if (tur === "Doktor Muayenesi") return "t-gold";
  if (tur === "Saç Ekimi İşlemi") return "t-navy";
  return "t-blue";
}
export const TEKLIF_DURUMU: Record<string, [string, string]> = {
  taslak: ["Taslak", "t-gray"],
  onay_bekliyor: ["Onay Bekliyor", "t-orange"],
  sunuldu: ["Sunuldu", "t-gold"],
  kabul: ["Kabul Edildi", "t-green"],
  ret: ["Reddedildi", "t-red"],
  gecersiz: ["Süresi Doldu", "t-gray"],
};
export const teklifNo = (n: number | null | undefined) => (n ? `TKL-${String(n).padStart(4, "0")}` : "—");
export const tahsilatNo = (n: number | null | undefined) => (n ? `THS-${String(n).padStart(4, "0")}` : "—");
export const destekNo = (n: number | null | undefined) => (n ? `DST-${String(n).padStart(4, "0")}` : "—");
export const PLAN_DURUMU: Record<string, [string, string]> = {
  odendi: ["Ödendi", "t-green"],
  onay_bekliyor: ["Onay Bekliyor", "t-orange"],
  kismen_odendi: ["Kısmen Ödendi", "t-blue"],
  gecikti: ["Gecikti", "t-red"],
  bekliyor: ["Bekliyor", "t-gray"],
};
export const TAHSILAT_YONTEMLERI = ["Nakit", "Havale / EFT", "Kredi kartı (fiziki POS)"] as const;
/** Paket / hizmet seçenekleri: yalnızca greft bilgisi; fiyat teklifte elle girilir. */
export const PAKETLER: string[] = ["FUE 3.000 greft", "FUE 4.000 greft", "FUE 5.000 greft", "DHI 3.000 greft", "Sakal ekimi", "Kaş ekimi"];
/** Paket kalemi önerileri: [ad, varsayılan detay] */
export const KALEM_ONERILERI: [string, string][] = [
  ["Otel konaklaması", "2 gece"],
  ["Havalimanı transferi", "Geliş ve dönüş"],
  ["Tercüman", ""],
  ["PRP", "1 seans"],
  ["Kontrol muayeneleri", ""],
  ["Bakım seti", ""],
  ["İlaçlar", ""],
  ["Şehir içi transfer", ""],
];
export const PARA_BIRIMLERI: [string, string][] = [
  ["TRY", "Türk lirası (₺)"],
  ["EUR", "Euro (€)"],
  ["USD", "ABD doları ($)"],
];
export const DAHIL_HIZMETLER = ["Konaklama (2 gece)", "Havalimanı transferi", "PRP 1 seans", "Kontrol muayeneleri", "Bakım seti", "Tercüman"];
export const ODEME_SECENEKLERI = ["Peşin", "Kapora + kalan işlem günü", "3 taksit"];
export const TAHSILAT_DURUMU: Record<string, [string, string]> = {
  onay_bekliyor: ["Onay Bekliyor", "t-orange"],
  onaylandi: ["Onaylandı", "t-green"],
  reddedildi: ["Reddedildi", "t-red"],
};
export const MUSTERI_DURUM_ETIKETI: Record<string, [string, string]> = {
  aktif: ["Aktif", "t-green"],
  pasif: ["Pasif", "t-gray"],
  arsiv: ["Arşiv", "t-orange"],
  birlesik: ["Birleştirilmiş", "t-gray"],
};

/** ₺1.164.000 */
export function tl(n: number | null | undefined, kurus = false) {
  if (n == null) return "—";
  return "₺" + new Intl.NumberFormat(yerel(), { minimumFractionDigits: kurus ? 2 : 0, maximumFractionDigits: kurus ? 2 : 0 }).format(n);
}
/** Para birimi simgeli tutar */
export function paraBicim(n: number, para = "TRY", kurus = true) {
  const s = { TRY: "₺", EUR: "€", USD: "$" }[para] ?? "";
  return s + new Intl.NumberFormat(yerel(), { minimumFractionDigits: kurus ? 2 : 0, maximumFractionDigits: kurus ? 2 : 0 }).format(n);
}
export function sayi(n: number) {
  return new Intl.NumberFormat(yerel()).format(n);
}

/** 0532 418 27 90 */
export function telefonBicim(t: string | null | undefined) {
  if (!t) return "—";
  let d = t.replace(/\D/g, "");
  if (d.startsWith("90") && d.length === 12) d = d.slice(2);
  if (d.length === 10) d = "0" + d;
  const m = d.match(/^(\d{4})(\d{3})(\d{2})(\d{2})$/);
  return m ? `${m[1]} ${m[2]} ${m[3]} ${m[4]}` : t;
}

export const musteriNo = (n: number | null | undefined) => (n ? `MÜŞ-${String(n).padStart(4, "0")}` : "—");
export const adayNo = (n: number | null | undefined) => (n ? `ADY-${String(n).padStart(4, "0")}` : "—");
export const surecNo = (n: number | null | undefined) => (n ? `SAT-${String(n).padStart(4, "0")}` : "—");

const TZ = "Europe/Istanbul";
function gunAnahtari(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}
export function saat(iso: string) {
  return new Intl.DateTimeFormat(yerel(), { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(iso));
}
/** "Bugün", "Yarın" veya "29 Kas" */
export function gunEtiketi(iso: string, simdi: number) {
  const g = gunAnahtari(new Date(iso));
  if (g === gunAnahtari(new Date(simdi))) return "Bugün";
  if (g === gunAnahtari(new Date(simdi + 86400000))) return "Yarın";
  const d = new Date(iso);
  return `${new Intl.DateTimeFormat(yerel(), { day: "numeric", timeZone: TZ }).format(d)} ${cevir(AYLAR[Number(new Intl.DateTimeFormat("en", { month: "numeric", timeZone: TZ }).format(d)) - 1])}`;
}
/** "14:20" bugünse, "Dün 17:05", değilse "27.11.2026 16:12" */
export function kisaZaman(iso: string, simdi: number) {
  const g = gunAnahtari(new Date(iso));
  if (g === gunAnahtari(new Date(simdi))) return saat(iso);
  if (g === gunAnahtari(new Date(simdi - 86400000))) return `Dün ${saat(iso)}`;
  return tarihSaat(iso);
}
/** Bekleme süresi: "1 sa", "1 gün 10 sa", "2 ay" */
export function sureMetni(iso: string, simdi: number) {
  const dk = Math.max(0, Math.floor((simdi - new Date(iso).getTime()) / 60000));
  if (dk < 60) return dk < 1 ? "şimdi" : `${dk} dk`;
  const sa = Math.floor(dk / 60);
  if (sa < 24) return `${sa} sa`;
  const gun = Math.floor(sa / 24);
  if (gun < 30) return sa % 24 && gun < 3 ? `${gun} gün ${sa % 24} sa` : `${gun} gün`;
  return `${Math.floor(gun / 30)} ay`;
}
export const AY_ADLARI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const AY_KISA = AYLAR;

// ---------------------------------------------------------------------
// İş ortakları, komisyonlar ve randevular
// ---------------------------------------------------------------------
export const ortakNo = (n: number | null | undefined) => (n ? `İO-${String(n).padStart(3, "0")}` : "—");
export const anlasmaNo = (n: number | null | undefined) => (n ? `KA-${String(n).padStart(4, "0")}` : "—");
export const odemeNo = (n: number | null | undefined) => (n ? `ÖDM-${String(n).padStart(4, "0")}` : "—");
export const randevuNo = (n: number | null | undefined) => (n ? `RND-${String(n).padStart(4, "0")}` : "—");

/** Arayüzdeki üç iş ortaklığı durumu */
export const ORTAK_DURUM: Record<string, [string, string]> = {
  aktif: ["Aktif", "t-green"],
  askida: ["Askıda", "t-orange"],
  pasif: ["Pasif", "t-gray"],
};
/** Veritabanı durumu → arayüz durumu */
export const ortakDurumGrubu = (d: string) =>
  d === "aktif" || d === "davet_bekliyor" ? "aktif" : d === "askiya_alindi" || d === "beklemede" ? "askida" : "pasif";
/** Partner (iş ortağı) adayı: broşür QR formundan gelen başvurular (ortak_adaylari). */
export const partnerAdayNo = (n: number | null | undefined) => (n ? `PA-${String(n).padStart(4, "0")}` : "—");
export const PARTNER_ISLETME_TURU: Record<string, string> = {
  berber: "Berber / Kuaför",
  guzellik_merkezi: "Güzellik merkezi",
  influencer: "İnfluencer / YouTuber",
  diger: "Diğer",
};
/** Eski kayıtlar için (formda artık sunulmuyor) */
export const partnerIsletmeTuru = (k: string) => PARTNER_ISLETME_TURU[k] ?? (k === "dis_klinigi" ? "Diş kliniği" : k);
/** Aşama → [ad, rozet sınıfı]. "donustu" yalnızca iş ortağı kaydı açılınca olur. */
export const PARTNER_ASAMA: Record<string, [string, string]> = {
  yeni: ["Yeni başvuru", "t-blue"],
  iletisim: ["İletişim kuruldu", "t-orange"],
  gorusme: ["Görüşme yapıldı", "t-orange"],
  onay: ["Onay bekliyor", "t-gold"],
  donustu: ["İş ortağı oldu", "t-green"],
  olumsuz: ["Olumsuz", "t-gray"],
};
export const ORTAK_DURUM_KODU: Record<string, string> = { aktif: "aktif", askida: "askiya_alindi", pasif: "sonlandirildi" };

export const KOMISYON_MODELI: Record<string, string> = {
  sabit: "Sabit Tutar",
  yuzde: "Yüzde",
  ozel: "Özel Anlaşma",
  komisyonsuz: "Komisyonsuz",
};
export const HAK_EDIS_KOSULU: Record<string, string> = {
  islem_tamamlandi: "İşlem tamamlandığında",
  tahsilat_onaylandi: "Tahsilat onaylandığında",
};
/** "₺4.000 / satış", "%3 · son fiyat" */
export function komisyonDegeri(model: string | null, tutarDeger: number | null, yuzde: number | null, aciklama?: string | null) {
  if (model === "sabit") return `${tl(tutarDeger)} / satış`;
  if (model === "yuzde") return cevir("%{0} · son fiyat", new Intl.NumberFormat(yerel(), { maximumFractionDigits: 2 }).format(yuzde ?? 0));
  if (model === "komisyonsuz") return "Tanıtım ortaklığı";
  if (model === "ozel") return aciklama || (tutarDeger ? `${tl(tutarDeger)} / satış` : "Özel");
  return "—";
}

export const KOMISYON_DURUM: Record<string, [string, string]> = {
  bekleyen: ["Bekliyor", "t-gray"],
  hak_edildi: ["Hak Edildi", "t-gold"],
  odendi: ["Ödendi", "t-green"],
  iptal: ["İptal", "t-gray"],
  itiraz: ["İtiraz Edildi", "t-red"],
};
export const komisyonEtiketi = (durum: string, itiraz?: boolean) => KOMISYON_DURUM[itiraz ? "itiraz" : durum] ?? ["—", "t-gray"];

export const ODEME_KAYIT_DURUM: Record<string, [string, string]> = {
  onay_bekliyor: ["Onay Bekliyor", "t-orange"],
  odendi: ["Ödendi", "t-green"],
  reddedildi: ["Reddedildi", "t-red"],
};

export const YONLENDIRME_DURUM: Record<string, [string, string]> = {
  degerlendirme: ["Değerlendiriliyor", "t-gray"],
  randevu: ["Randevu Aşamasında", "t-blue"],
  satis: ["Satış Gerçekleşti", "t-green"],
  sonuclanmadi: ["Sonuçlanmadı", "t-red"],
};

export const RANDEVU_YERLERI = ["Görüşme Odası", "Muayene Odası 1", "Muayene Odası 2", "Ameliyathane", "Görüntülü"] as const;
/** Veritabanında saklanan bazı sabit metinler eski "Müşteri" adıyla kalır; arayüzde "Hasta" olarak gösterilir. */
const VERI_GORUNUMU: Record<string, string> = {
  "Müşteri": "Hasta",
  "Müşteri adayı": "Hasta adayı",
  "Müşteri talebi": "Hasta talebi",
  "Müşteri gelmedi": "Hasta gelmedi",
};
export const veriMetni = (s: string) => VERI_GORUNUMU[s] ?? s;

export const IPTAL_NEDENLERI = ["Müşteri talebi", "Doktor uygun değil", "Müşteri gelmedi", "Sağlık durumu", "Diğer"] as const;
/** Liste ve takvimdeki randevu durumu: Planlandı, Gerçekleşti, Gelmedi, İptal */
export function randevuDurumu(durum: string, iptalNedeni?: string | null): [string, string] {
  if (durum === "iptal") return iptalNedeni === "Müşteri gelmedi" ? ["Gelmedi", "t-orange"] : ["İptal", "t-red"];
  if (durum === "tamamlandi") return ["Gerçekleşti", "t-green"];
  if (durum === "talep_edildi") return ["Talep Edildi", "t-orange"];
  return ["Planlandı", "t-blue"];
}
/** İstanbul saatine göre "YYYY-MM-DD" */
export function gunKodu(d: Date | string | number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(d));
}
/** İstanbul saatinde (UTC+3, yaz saati yok) gün + "HH:MM" → ISO */
export function istanbulIso(gun: string, saatDk: string) {
  return new Date(`${gun}T${saatDk}:00+03:00`).toISOString();
}

/** Görev kategorileri (serbest metin olarak saklanır). */
export const GOREV_KATEGORILERI = ["Arama", "Teklif takibi", "Randevu", "Tahsilat", "Evrak", "Operasyon", "Diğer"] as const;
