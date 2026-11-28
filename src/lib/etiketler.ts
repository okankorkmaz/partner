/** Veritabanı anahtarlarının Türkçe arayüz karşılıkları. Arayüzde ham anahtar gösterilmez. */

export type Rol = "ana_yonetici" | "yonetici" | "satis_yoneticisi" | "berber" | "musteri";

export const ROL_ADI: Record<Rol, string> = {
  ana_yonetici: "Ana Yönetici",
  yonetici: "Yönetici",
  satis_yoneticisi: "Satış Yöneticisi",
  berber: "İş Ortağı",
  musteri: "Müşteri",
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
  return `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(deger)} ${PARA_SIMGESI[para] ?? para}`;
}

export function tarihSaat(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("tr-TR", {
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
  return new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" }).format(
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
  return `${AYLAR[a - 1]} ${y}`;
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
  manuel: "Diğer",
};
/** Yeni müşteri panelindeki seçenekler */
export const KAYNAK_SECENEKLERI: [string, string][] = [
  ["berber", "İş Ortağı Yönlendirmesi"],
  ["form", "İnternet Sitesi"],
  ["telefon", "Telefon"],
  ["tavsiye", "Tavsiye"],
  ["manuel", "Diğer"],
];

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
  sunuldu: ["Sunuldu", "t-gold"],
  kabul: ["Kabul Edildi", "t-green"],
  ret: ["Reddedildi", "t-red"],
  gecersiz: ["Geçersiz", "t-gray"],
};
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
  return "₺" + new Intl.NumberFormat("tr-TR", { minimumFractionDigits: kurus ? 2 : 0, maximumFractionDigits: kurus ? 2 : 0 }).format(n);
}
/** Para birimi simgeli tutar */
export function paraBicim(n: number, para = "TRY", kurus = true) {
  const s = { TRY: "₺", EUR: "€", USD: "$" }[para] ?? "";
  return s + new Intl.NumberFormat("tr-TR", { minimumFractionDigits: kurus ? 2 : 0, maximumFractionDigits: kurus ? 2 : 0 }).format(n);
}
export function sayi(n: number) {
  return new Intl.NumberFormat("tr-TR").format(n);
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
  return new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(iso));
}
/** "Bugün", "Yarın" veya "29 Kas" */
export function gunEtiketi(iso: string, simdi: number) {
  const g = gunAnahtari(new Date(iso));
  if (g === gunAnahtari(new Date(simdi))) return "Bugün";
  if (g === gunAnahtari(new Date(simdi + 86400000))) return "Yarın";
  const d = new Date(iso);
  return `${new Intl.DateTimeFormat("tr-TR", { day: "numeric", timeZone: TZ }).format(d)} ${AYLAR[Number(new Intl.DateTimeFormat("en", { month: "numeric", timeZone: TZ }).format(d)) - 1]}`;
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
