import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Lock, Minus } from "lucide-react";
import { oturumProfili, yoneticiMi } from "@/lib/oturum";
import { supabaseSunucu } from "@/lib/supabase/sunucu";
import { SayfaBasligi } from "@/components/ui";
import { cevir } from "@/lib/i18n";

export const generateMetadata = () => ({ title: cevir("Rol ve Yetki Yönetimi") });

const YETKILER = ["Görüntüleme", "Oluşturma", "Düzenleme", "Silme", "Onaylama", "Dışa Aktarma", "Yönetme"];
const HARF: Record<string, number> = { G: 0, O: 1, D: 2, S: 3, N: 4, A: 5, Y: 6 };

/** [modül, uygulanabilir yetkiler, not] — harfler: G O D S N A Y */
const GRUPLAR: [string, [string, string, string?][]][] = [
  ["MÜŞTERİ YÖNETİMİ", [["Müşteriler", "GODSA"], ["Müşteri iletişim bilgileri", "GD", "Telefon ve e-posta"], ["Özel görüşme notları", "GOD", "İş ortakları hiçbir profilde göremez"], ["Müşteri arşivi", "GY"]]],
  ["SATIŞ", [["Müşteri adayları havuzu", "GOY", "Oluşturma = sahiplenme"], ["Satış süreçleri", "GODA"]]],
  ["OPERASYON", [["Randevular", "GODSA"], ["Görevler", "GODS"]]],
  ["FİNANS", [["Teklifler", "GODNA", "Onaylama = eşik üzeri indirim"], ["Tahsilatlar", "GONA", "Kişi kendi kaydını onaylayamaz"], ["Komisyonlar", "GODNAY"]]],
  ["YÖNETİM", [["İş ortakları", "GODAY"], ["Raporlar", "GA"], ["Kullanıcılar ve Yetkiler", "GODY"], ["Ayarlar", "GY"], ["Denetim kayıtları", "GA", "Yalnızca Ana Yönetici"]]],
];

type ProfilKodu = "ana_yonetici" | "yonetici" | "satis_yoneticisi" | "berber";
/** Sistemde uygulanan kurallar (veritabanı güvenlik politikalarıyla aynı). */
const PROFILLER: { kod: ProfilKodu; ad: string; aciklama: string; yetki: Record<string, string> | "tam" }[] = [
  { kod: "ana_yonetici", ad: "Ana Yönetici", aciklama: "Tüm modüllerde tam yetki.", yetki: "tam" },
  {
    kod: "yonetici",
    ad: "Yönetici",
    aciklama: "Operasyon, satış ve finansı yönetir; tahsilat ve indirim onaylarını verir. Denetim kayıtları kapalıdır.",
    yetki: {
      Müşteriler: "GODSA",
      "Müşteri iletişim bilgileri": "GD",
      "Özel görüşme notları": "GOD",
      "Müşteri arşivi": "GY",
      "Müşteri adayları havuzu": "GOY",
      "Satış süreçleri": "GODA",
      Randevular: "GODSA",
      Görevler: "GODS",
      Teklifler: "GODNA",
      Tahsilatlar: "GONA",
      Komisyonlar: "GODNAY",
      "İş ortakları": "GODAY",
      Raporlar: "GA",
      "Kullanıcılar ve Yetkiler": "GODY",
      Ayarlar: "GY",
    },
  },
  {
    kod: "satis_yoneticisi",
    ad: "Satış Yöneticisi",
    aciklama: "Aday sahiplenir, müşteri ve satış süreçlerini yürütür; teklif hazırlar ve tahsilat kaydı girer.",
    yetki: {
      Müşteriler: "GODA",
      "Müşteri iletişim bilgileri": "GD",
      "Özel görüşme notları": "GOD",
      "Müşteri adayları havuzu": "GO",
      "Satış süreçleri": "GODA",
      Randevular: "GODA",
      Görevler: "GODS",
      Teklifler: "GODA",
      Tahsilatlar: "GOA",
      Raporlar: "GA",
    },
  },
  {
    kod: "berber",
    ad: "İş Ortağı",
    aciklama: "Yalnızca kendi yönlendirmeleri ve komisyonları; iletişim bilgisi ve notlar kapalı.",
    yetki: { Müşteriler: "GO", Komisyonlar: "G" },
  },
];

const ROLLER: { kod: ProfilKodu | "musteri"; ad: string; rozet: string; sinif: string; aciklama: string; maddeler: string[] }[] = [
  { kod: "ana_yonetici", ad: "Ana Yönetici", rozet: "Sistem rolü", sinif: "t-navy", aciklama: "Tüm sistemi yönetir; yönetici davet eder ve denetim kayıtlarını görür.", maddeler: ["Tüm modüller ve ayarlar", "Kullanıcı ve yetki yönetimi", "En az bir Ana Yönetici zorunlu"] },
  { kod: "yonetici", ad: "Yönetici", rozet: "Profil ile", sinif: "t-blue", aciklama: "Operasyon, satış ve finans işlemlerini yönetir.", maddeler: ["Tahsilat ve indirim onayı", "Satış yöneticisi ve iş ortağı davet eder"] },
  { kod: "satis_yoneticisi", ad: "Satış Yöneticisi", rozet: "Profil ile", sinif: "t-gold", aciklama: "Müşteri adaylarını sahiplenir, müşterileri ve satış süreçlerini yönetir.", maddeler: ["Sahiplendiği adayların iletişim bilgilerini görür", "Özel görüşme notu yazar"] },
  { kod: "berber", ad: "Berber / İş Ortağı", rozet: "Kısıtlı", sinif: "t-orange", aciklama: "Kendi yönlendirdiği müşterilerin genel durumunu ve komisyonlarını görür.", maddeler: ["Özel notlara ve görüşmelere erişemez", "Müşteri yönlendirme ve itiraz"] },
  { kod: "musteri", ad: "Müşteri", rozet: "Sonraki sürüm", sinif: "t-gray", aciklama: "Müşteri portalı için ayrılmış rol. Bu sürümde davetle açılmaz.", maddeler: ["Randevu ve ödeme planını görme", "Belge yükleme"] },
];

export default async function YetkiSayfasi({ searchParams }: { searchParams: Promise<{ sekme?: string; profil?: string }> }) {
  const p = await searchParams;
  const profil = await oturumProfili();
  if (!yoneticiMi(profil)) redirect("/");
  const supabase = await supabaseSunucu();
  const { data } = await supabase.from("profiller").select("rol").eq("aktif", true);
  const sayilar: Record<string, number> = {};
  for (const r of (data ?? []) as { rol: string }[]) sayilar[r.rol] = (sayilar[r.rol] ?? 0) + 1;

  const sekme = p.sekme === "profil" ? "profil" : "rol";
  const secili = PROFILLER.find((x) => x.kod === p.profil) ?? PROFILLER[2];
  const tam = secili.yetki === "tam";
  const acik = (modul: string, i: number, uygulanir: string) => {
    if (tam) return true;
    const y = (secili.yetki as Record<string, string>)[modul] ?? "";
    return y.split("").some((h) => HARF[h] === i) && uygulanir.split("").some((h) => HARF[h] === i);
  };

  return (
    <>
      <SayfaBasligi
        baslik="Kullanıcılar ve Yetkiler"
        aciklama="Roller ve rollere bağlı yetki profilleri. Yetkiler veritabanı güvenlik kurallarıyla uygulanır."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Kullanıcılar ve Yetkiler", yol: "/kullanicilar" }, { ad: sekme === "rol" ? "Rol Yönetimi" : "Yetki Profilleri" }]}
      />
      <nav aria-label={cevir("Kullanıcılar ve Yetkiler bölümleri")} className="flex flex-wrap border-b border-cizgi">
        <Link className="tab no-underline" href="/kullanicilar">
          {cevir("Kullanıcılar")}
        </Link>
        <Link className="tab no-underline" href="/kullanicilar/yetkiler" aria-current={sekme === "rol" ? "page" : undefined}>
          {cevir("Rol Yönetimi")}
        </Link>
        <Link className="tab no-underline" href="/kullanicilar/yetkiler?sekme=profil" aria-current={sekme === "profil" ? "page" : undefined}>
          {cevir("Yetki Profilleri")}
        </Link>
      </nav>

      {sekme === "rol" ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
          {ROLLER.map((r) => (
            <article key={r.kod} className={`card flex flex-col gap-3 p-5 ${r.kod === "musteri" ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="h-baslik m-0 text-[17px] font-bold">{cevir(r.ad)}</h2>
                <span className={`tag ${r.sinif}`}>{cevir(r.rozet)}</span>
              </div>
              <p className="m-0 text-[13px] leading-normal text-soluk">{cevir(r.aciklama)}</p>
              <ul className="m-0 flex flex-col gap-1.5 p-0 text-[13px] text-ikincil">
                {r.maddeler.map((m) => (
                  <li key={m} className="flex gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 flex-none text-altin-600" /> {cevir(m)}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-cizgi pt-3">
                <span className="text-[13px] font-semibold">{cevir(r.kod === "musteri" ? "—" : `${sayilar[r.kod] ?? 0} kullanıcı`)}</span>
                {r.kod !== "musteri" && r.kod !== "ana_yonetici" && (
                  <Link className="btn btn-s btn-sm no-underline" href={`/kullanicilar/yetkiler?sekme=profil&profil=${r.kod}`}>
                    {cevir("Yetki profilini aç")}
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <nav aria-label={cevir("Yetki profilleri")} className="card flex w-full gap-1 overflow-x-auto p-2 md:w-60 md:flex-none md:flex-col md:gap-0.5">
            {PROFILLER.map((x) => {
              const aktif = x.kod === secili.kod;
              return (
                <Link
                  key={x.kod}
                  href={`/kullanicilar/yetkiler?sekme=profil&profil=${x.kod}`}
                  aria-current={aktif ? "page" : undefined}
                  className={`flex flex-none items-center justify-between gap-2 whitespace-nowrap rounded-[10px] px-3 py-2.5 no-underline ${aktif ? "bg-lacivert-900 text-white" : "text-metin hover:bg-zemin"}`}
                >
                  <span className="flex flex-col">
                    <span className="text-sm font-semibold">{cevir(x.ad)}</span>
                    <span className={`text-xs ${aktif ? "text-yan-metin" : "text-soluk"}`}>{cevir("{0} kullanıcı", sayilar[x.kod] ?? 0)}</span>
                  </span>
                  {x.kod === "ana_yonetici" && <Lock className={`h-4 w-4 ${aktif ? "text-altin-500" : "text-silik"}`} />}
                </Link>
              );
            })}
          </nav>
          <section className="card min-w-0 flex-[999_1_600px] overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 p-5">
              <div>
                <h2 className="h-baslik m-0 text-lg font-bold">{cevir(secili.ad)}</h2>
                <p className="m-0 mt-0.5 text-[13px] text-soluk">{cevir(secili.aciklama)}</p>
              </div>
              {tam ? <span className="tag t-navy">{cevir("Tam yetki · değiştirilemez")}</span> : <span className="tag t-gray">{cevir("Role göre sabit")}</span>}
            </div>
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Modül")}</th>
                    {YETKILER.map((y) => (
                      <th key={y} className="text-center">
                        {cevir(y)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {GRUPLAR.map(([grup, satirlar]) => (
                    <GrupSatirlari key={grup} grup={grup} satirlar={satirlar} acik={acik} />
                  ))}
                </tbody>
              </table>
            </div>
            <p className="m-0 border-t border-cizgi px-5 py-3.5 text-xs text-soluk">
              {cevir("Bu sürümde yetkiler role göre sabittir ve veritabanı güvenlik kurallarıyla uygulanır. Profil düzenleme ve kullanıcıya özel yetki tanımlama sonraki sürümde eklenecek.")}
            </p>
          </section>
        </div>
      )}
    </>
  );
}

function GrupSatirlari({ grup, satirlar, acik }: { grup: string; satirlar: [string, string, string?][]; acik: (m: string, i: number, u: string) => boolean }) {
  return (
    <>
      <tr>
        <td colSpan={8} className="bg-zemin py-2 text-[11px] font-bold tracking-wider text-soluk">
          {cevir(grup)}
        </td>
      </tr>
      {satirlar.map(([modul, uygulanir, not]) => (
        <tr key={modul}>
          <td>
            <span className="font-semibold">{cevir(modul)}</span>
            {not && <div className="text-xs text-soluk">{cevir(not)}</div>}
          </td>
          {YETKILER.map((y, i) => {
            const uygun = uygulanir.split("").some((h) => HARF[h] === i);
            return (
              <td key={y} className="text-center">
                {!uygun ? (
                  <span aria-label={cevir("Uygulanmaz")} className="text-silik">
                    —
                  </span>
                ) : acik(modul, i, uygulanir) ? (
                  <Check aria-label={`${modul} – ${y}: var`} className="mx-auto h-[18px] w-[18px] text-[#1F8A5B]" />
                ) : (
                  <Minus aria-label={`${modul} – ${y}: yok`} className="mx-auto h-4 w-4 text-girdi" />
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
