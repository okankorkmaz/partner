import type { Rol } from "./etiketler";
import { cevir, yerel } from "@/lib/i18n";

export type IkonAdi =
  | "ana-sayfa" | "musteriler" | "adaylar" | "satis" | "ortaklar" | "randevular"
  | "gorevler" | "teklif" | "komisyon" | "raporlar" | "kullanicilar" | "ayarlar" | "bildirimler"
  | "odeme" | "surec" | "destek" | "kilavuz";

export interface MenuOgesi {
  yol: string;
  ad: string;
  ikon: IkonAdi;
  roller: Rol[];
  /** Mobil alt menüde kısa ad */
  kisaAd?: string;
  /** Modül henüz hazır değilse gösterilen açıklama */
  aciklama: string;
  /** Yan menüde gösterilmez (yalnızca adres olarak erişilir) */
  gizli?: boolean;
}

/** Yalnızca süper admin (Ana Yönetici). Diğer personel yalnızca kendi kayıtlarını görür. */
const YONETIM: Rol[] = ["ana_yonetici"];
const PERSONEL: Rol[] = [...YONETIM, "yonetici", "satis_yoneticisi"];
const TUMU: Rol[] = [...PERSONEL, "berber", "musteri"];

/** Tasarım: Bileşen · Sol Menü. Sıra ve adlar kullanıcı isteğiyle: Ana Sayfa, Partnerler, Hasta Adayları, Hastalar, Satış, Teklifler ve Ödemeler, Randevular, Görevler, Komisyonlar, ardından diğerleri. */
export const MENU: MenuOgesi[] = [
  { yol: "/", ad: "Ana Sayfa", ikon: "ana-sayfa", roller: TUMU, aciklama: "" },
  { yol: "/is-ortaklari", ad: "Partnerler / İş Ortakları", ikon: "ortaklar", roller: YONETIM, aciklama: "İş ortağı kayıtları, davetler, yönlendirme bağlantıları ve komisyon anlaşmaları." },
  { yol: "/partner-adaylari", ad: "Partner Adayları", ikon: "adaylar", roller: PERSONEL, aciklama: "Broşür QR formundan gelen iş ortağı başvuruları, sahiplenme ve aşamalar." },
  { yol: "/musteri-adaylari", ad: "Hasta Adayları", kisaAd: "Adaylar", ikon: "adaylar", roller: PERSONEL, aciklama: "" },
  { yol: "/musteriler", ad: "Hastalar", ikon: "musteriler", roller: PERSONEL, aciklama: "" },
  { yol: "/satis-yonetimi", ad: "Satış Yönetimi", kisaAd: "Satış", ikon: "satis", roller: PERSONEL, aciklama: "" },
  { yol: "/teklif-ve-odemeler", ad: "Teklifler ve Ödemeler", ikon: "teklif", roller: PERSONEL, aciklama: "" },
  { yol: "/randevular", ad: "Randevular", ikon: "randevular", roller: PERSONEL, aciklama: "Günlük ve haftalık takvim, randevu listesi ve çakışma kontrolü." },
  { yol: "/gorevler", ad: "Görevler", ikon: "gorevler", roller: PERSONEL, aciklama: "Liste ve pano görünümü, alt görevler, yorumlar ve hatırlatmalar." },
  { yol: "/komisyonlar", ad: "Komisyonlar", ikon: "komisyon", roller: YONETIM, aciklama: "" },
  { yol: "/raporlar", ad: "Raporlar", ikon: "raporlar", roller: PERSONEL, aciklama: "" },
  { yol: "/kullanicilar", ad: "Kullanıcılar ve Yetkiler", ikon: "kullanicilar", roller: YONETIM, aciklama: "" },
  { yol: "/ayarlar", ad: "Ayarlar", ikon: "ayarlar", roller: YONETIM, aciklama: "" },

  // İş Ortağı (berber)
  { yol: "/yonlendirmelerim", ad: "Yönlendirdiğim Hastalar", kisaAd: "Hastalar", ikon: "musteriler", roller: ["berber"], aciklama: "Hasta kaydı oluşturma, yönlendirme bağlantınız ve yönlendirdiğiniz hastaların genel durumu." },
  { yol: "/komisyonlarim", ad: "Komisyonlarım", ikon: "komisyon", roller: ["berber"], aciklama: "Hak edilen, bekleyen ve ödenen komisyonlarınız ve itirazlarınız." },
  { yol: "/odeme-gecmisi", ad: "Ödeme Geçmişi", kisaAd: "Ödemeler", ikon: "odeme", roller: ["berber"], aciklama: "Size yapılan komisyon ödemelerinin geçmişi." },

  // Hasta portalı
  { yol: "/randevularim", ad: "Randevularım", ikon: "randevular", roller: ["musteri"], aciklama: "Randevularınız, değişiklik ve iptal talepleri." },
  { yol: "/surecim", ad: "Süreç Durumum", kisaAd: "Sürecim", ikon: "surec", roller: ["musteri"], aciklama: "Tedavi sürecinizin genel durumu." },
  { yol: "/odemelerim", ad: "Ödeme Planım", kisaAd: "Ödemeler", ikon: "odeme", roller: ["musteri"], aciklama: "Ödeme planınız ve ödeme durumlarınız." },

  // Menüde gösterilmeyen sayfalar
  { yol: "/bildirimler", ad: "Bildirim Merkezi", ikon: "bildirimler", roller: TUMU, aciklama: "", gizli: true },
  { yol: "/kullanim-kilavuzu", ad: "Kullanım Kılavuzu", ikon: "kilavuz", roller: TUMU, aciklama: "", gizli: true /* yan menünün altında ve profil menüsünde ayrı bağlantı */ },
  { yol: "/destek", ad: "Destek ve Hata Bildirimi", ikon: "destek", roller: TUMU, aciklama: "Sorun bildirimi ve destek talepleri.", gizli: true /* yan menünün altında ayrı bağlantı */ },
];

export function rolMenusu(rol: Rol) {
  return MENU.filter((m) => m.roller.includes(rol) && !m.gizli);
}

export function sayfaBul(yol: string) {
  return MENU.find((m) => m.yol === yol);
}

/** Yan menü başlığı: "ANA YÖNETİCİ MENÜSÜ" */
export function rolMenuBasligi(rolAdi: string) {
  return cevir("{0} MENÜSÜ", cevir(rolAdi).toLocaleUpperCase(yerel()));
}
