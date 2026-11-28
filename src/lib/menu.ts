import type { Rol } from "./etiketler";

export type IkonAdi =
  | "ana-sayfa" | "musteriler" | "lead" | "satis" | "berberler" | "randevular"
  | "gorevler" | "teklif" | "raporlar" | "ayarlar" | "bildirimler" | "yonlendirme"
  | "komisyon" | "surec" | "odeme";

export interface MenuOgesi {
  yol: string;
  ad: string;
  ikon: IkonAdi;
  roller: Rol[];
  /** Modül hangi geliştirme aşamasında açılacak (sayfa henüz hazır değilse gösterilir) */
  aciklama: string;
}

const PERSONEL: Rol[] = ["ana_yonetici", "yonetici", "satis_yoneticisi"];
const YONETIM: Rol[] = ["ana_yonetici", "yonetici"];

export const MENU: MenuOgesi[] = [
  { yol: "/", ad: "Ana Sayfa", ikon: "ana-sayfa", roller: ["ana_yonetici", "yonetici", "satis_yoneticisi", "berber", "musteri"], aciklama: "" },
  { yol: "/musteriler", ad: "Müşteriler", ikon: "musteriler", roller: PERSONEL, aciklama: "Müşteri kayıtları, müşteri kartı, görüşmeler, etiketler ve filtreleme." },
  { yol: "/lead-yonetimi", ad: "Lead Yönetimi", ikon: "lead", roller: PERSONEL, aciklama: "Ortak müşteri adayı havuzu ve “Müşteriyi üzerime al” işlemi." },
  { yol: "/satis-yonetimi", ad: "Satış Yönetimi", ikon: "satis", roller: PERSONEL, aciklama: "Satış aşamaları, Kanban ve liste görünümü, aşama geçmişi." },
  { yol: "/berberler", ad: "Berberler / İş Ortakları", ikon: "berberler", roller: YONETIM, aciklama: "Berber kayıtları, davetler, yönlendirme bağlantıları ve komisyon anlaşmaları." },
  { yol: "/randevular", ad: "Randevular", ikon: "randevular", roller: PERSONEL, aciklama: "Günlük ve haftalık takvim, randevu listesi ve çakışma kontrolü." },
  { yol: "/gorevler", ad: "Görevler", ikon: "gorevler", roller: PERSONEL, aciklama: "Liste ve Kanban görünümü, alt görevler, yorumlar ve hatırlatmalar." },
  { yol: "/teklif-ve-odemeler", ad: "Teklif ve Ödemeler", ikon: "teklif", roller: PERSONEL, aciklama: "Teklif versiyonları, ödeme planı, tahsilat kaydı ve onayı." },
  { yol: "/komisyonlar", ad: "Komisyonlar", ikon: "komisyon", roller: YONETIM, aciklama: "Berber hak edişleri, ödeme durumu ve komisyon itirazları." },
  { yol: "/raporlar", ad: "Raporlar", ikon: "raporlar", roller: PERSONEL, aciklama: "Satış, kaynak, randevu, tahsilat ve komisyon raporları; Excel dışa aktarma." },
  { yol: "/ayarlar", ad: "Ayarlar", ikon: "ayarlar", roller: YONETIM, aciklama: "Kullanıcılar, roller ve yetkiler, satış aşamaları, etiketler ve randevu türleri." },

  // Berber / İş Ortağı
  { yol: "/yonlendirmelerim", ad: "Yönlendirmelerim", ikon: "yonlendirme", roller: ["berber"], aciklama: "Müşteri kaydı oluşturma, yönlendirme bağlantınız ve yönlendirdiğiniz müşterilerin süreç durumu." },
  { yol: "/komisyonlarim", ad: "Komisyonlarım", ikon: "komisyon", roller: ["berber"], aciklama: "Hak edilen, bekleyen ve ödenen komisyonlarınız ve itirazlarınız." },

  // Müşteri
  { yol: "/randevularim", ad: "Randevularım", ikon: "randevular", roller: ["musteri"], aciklama: "Randevularınız, değişiklik ve iptal talepleri." },
  { yol: "/surecim", ad: "Süreç Durumum", ikon: "surec", roller: ["musteri"], aciklama: "Tedavi sürecinizin genel durumu." },
  { yol: "/odemelerim", ad: "Ödeme Planım", ikon: "odeme", roller: ["musteri"], aciklama: "Ödeme planınız ve ödeme durumlarınız." },

  { yol: "/bildirimler", ad: "Bildirimler", ikon: "bildirimler", roller: ["ana_yonetici", "yonetici", "satis_yoneticisi", "berber", "musteri"], aciklama: "Sistem içi bildirimleriniz." },
];

export function rolMenusu(rol: Rol) {
  return MENU.filter((m) => m.roller.includes(rol));
}

export function sayfaBul(yol: string) {
  return MENU.find((m) => m.yol === yol);
}
