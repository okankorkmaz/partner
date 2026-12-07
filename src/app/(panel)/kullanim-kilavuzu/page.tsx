import { BookOpen, Download, ExternalLink } from "lucide-react";
import { oturumProfili } from "@/lib/oturum";
import { ROL_ADI, type Rol } from "@/lib/etiketler";
import { SayfaBasligi } from "@/components/ui";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Kullanım Kılavuzu") });

/** Kılavuz public/kilavuz altında statik HTML ve PDF olarak yayınlanır (scripts/kilavuz ile üretilir). */
const KILAVUZ = "/kilavuz/index.html";
const PDF = "/kilavuz/fynda-crm-kullanim-kilavuzu.pdf";

const ROL_BOLUMLERI: { rol: Rol; bolum: string; ad: string; aciklama: string; konular: string[] }[] = [
  {
    rol: "ana_yonetici",
    bolum: "ana-yonetici",
    ad: "Ana Yönetici",
    aciklama: "Sistemin tamamı, ayarlar, rol yönetimi ve denetim kayıtları.",
    konular: ["Şirket ve genel ayarlar", "Etiketler ve hasta özel alanları", "Denetim kayıtları"],
  },
  {
    rol: "yonetici",
    bolum: "yonetici",
    ad: "Yönetici",
    aciklama: "Ekip, iş ortakları, komisyonlar ve onay işlemleri.",
    konular: ["Kullanıcılar ve rol değiştirme", "İş ortakları ve QR kodu", "Komisyon ve tahsilat onayı"],
  },
  {
    rol: "satis_yoneticisi",
    bolum: "satis-yoneticisi",
    ad: "Satış Yöneticisi",
    aciklama: "Adaydan satışa günlük iş akışı.",
    konular: ["Hasta adayları ve sahiplenme", "Hasta kartı, teklif ve kapora", "Randevular ve görevler"],
  },
  {
    rol: "berber",
    bolum: "is-ortagi",
    ad: "Berber / İş Ortağı",
    aciklama: "Hasta yönlendirme, QR kodu ve komisyonlar.",
    konular: ["Hasta yönlendirme", "QR kodu ve bağlantı", "Komisyon ve itiraz"],
  },
];

const ORTAK_KONULAR: [string, string][] = [
  ["giris", "Giriş ve şifre"],
  ["ekran", "Ekran düzeni ve arama"],
  ["dil", "Arayüz dili"],
  ["bildirimler", "Bildirimler"],
  ["mobil", "Mobil uygulama"],
  ["destek", "Destek talebi"],
  ["hesap-silme", "Hesap ve veri silme"],
  ["sss", "Sık sorulan sorular"],
];

export default async function KullanimKilavuzu() {
  const profil = await oturumProfili();
  const benim = ROL_BOLUMLERI.find((r) => r.rol === profil.rol);
  const sirali = benim ? [benim, ...ROL_BOLUMLERI.filter((r) => r !== benim)] : ROL_BOLUMLERI;

  return (
    <div className="flex flex-col gap-5">
      <SayfaBasligi
        baslik="Kullanım Kılavuzu"
        aciklama="Sistemi rolünüze göre adım adım anlatan resmi kullanım kılavuzu. Çevrim içi okuyabilir veya PDF olarak indirebilirsiniz."
      >
        <a className="btn btn-s no-underline" href={PDF} download>
          <Download className="h-4 w-4" />
          {cevir("PDF İndir")}
        </a>
        <a className="btn btn-p no-underline" href={KILAVUZ}>
          <BookOpen className="h-4 w-4" />
          {cevir("Kılavuzu Aç")}
        </a>
      </SayfaBasligi>

      {benim && (
        <a
          href={`${KILAVUZ}#${benim.bolum}`}
          className="card flex flex-wrap items-center gap-5 border-0 bg-lacivert-900 p-6 text-white no-underline hover:text-white"
        >
          <span className="grid h-14 w-14 flex-none place-items-center rounded-2xl bg-altin-500/15 text-altin-500">
            <BookOpen className="h-7 w-7" />
          </span>
          <span className="min-w-[220px] flex-1">
            <span className="block text-xs font-semibold uppercase tracking-wider text-altin-500">{cevir("Sizin rolünüz")}</span>
            <span className="h-baslik mt-1 block text-xl font-extrabold">{cevir(ROL_ADI[profil.rol])}</span>
            <span className="mt-1 block text-sm text-yan-metin">{cevir(benim.aciklama)}</span>
          </span>
          <span className="btn bg-altin-500 font-semibold text-lacivert-900">
            {cevir("Bölümüme Git")}
            <ExternalLink className="h-4 w-4" />
          </span>
        </a>
      )}

      <section aria-labelledby="rb">
        <h2 id="rb" className="mb-3 mt-0 text-base font-semibold">
          {cevir("Rollere göre bölümler")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {sirali.map((r) => (
            <a
              key={r.rol}
              href={`${KILAVUZ}#${r.bolum}`}
              className={`card flex flex-col gap-2 p-5 text-metin no-underline hover:border-altin-500 ${r === benim ? "border-altin-500" : ""}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-bold">{cevir(r.ad)}</span>
                {r === benim && <span className="tag t-gold">{cevir("Sizin rolünüz")}</span>}
              </span>
              <span className="text-[13px] text-soluk">{cevir(r.aciklama)}</span>
              <ul className="m-0 mt-1 list-none space-y-1 p-0 text-[13px]">
                {r.konular.map((k) => (
                  <li key={k} className="flex gap-2">
                    <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-altin-500" />
                    {cevir(k)}
                  </li>
                ))}
              </ul>
              <span className="mt-auto pt-2 text-[13px] font-semibold text-lacivert-900">{cevir("Bölümü aç →")}</span>
            </a>
          ))}
        </div>
      </section>

      <section className="card p-5" aria-labelledby="ok">
        <h2 id="ok" className="m-0 text-base font-semibold">
          {cevir("Herkes için")}
        </h2>
        <p className="mb-3 mt-1 text-[13px] text-soluk">{cevir("Rolünüz ne olursa olsun her kullanıcının bilmesi gereken konular.")}</p>
        <div className="flex flex-wrap gap-2">
          {ORTAK_KONULAR.map(([id, ad]) => (
            <a key={id} href={`${KILAVUZ}#${id}`} className="btn btn-s btn-sm no-underline">
              {cevir(ad)}
            </a>
          ))}
        </div>
      </section>

      <p className="m-0 text-xs text-soluk">
        {cevir("Kılavuz Türkçe hazırlanmıştır. Ekran görüntüleri yalnızca deneme verisi içerir; kişi ve işletme adları gerçek değildir.")}
      </p>
    </div>
  );
}
