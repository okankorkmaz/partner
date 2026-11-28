/** Veritabanı anahtarlarının Türkçe arayüz karşılıkları. Arayüzde ham anahtar gösterilmez. */

export type Rol = "ana_yonetici" | "yonetici" | "satis_yoneticisi" | "berber" | "musteri";

export const ROL_ADI: Record<Rol, string> = {
  ana_yonetici: "Ana Yönetici",
  yonetici: "Yönetici",
  satis_yoneticisi: "Satış Yöneticisi",
  berber: "Berber / İş Ortağı",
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
