import Link from "next/link";
import { LogoIsaret } from "@/components/Logo";
import { markaAdi } from "@/lib/marka";
import { sirketBilgisi } from "@/lib/sirket";
import type { SirketAyari } from "@/lib/eylemler/ayar";

/**
 * Hesap ve veri silme sayfası (Türkçe + İngilizce).
 * Google Play "Hesap silme URL'si" bu sayfayı gösterir: uygulama/geliştirici adı,
 * silme talebinin adımları, silinen ve saklanan veriler ile saklama süreleri burada olmalı.
 * Herkese açıktır (giriş gerekmez).
 */

export const metadata = { title: "Hesap ve Veri Silme · Account Deletion" };

const UYGULAMA = "Fynda CRM";

function Bolum({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="h-baslik m-0 mb-2.5 text-base font-extrabold text-lacivert-900">{baslik}</h3>
      <div className="flex flex-col gap-2.5 text-[15px] leading-[1.7] text-govde">{children}</div>
    </section>
  );
}

function Tablo({ satirlar, basliklar }: { basliklar: [string, string]; satirlar: [string, string][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-cizgi">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-zemin text-lacivert-900">
          <tr>
            <th className="px-3 py-2.5 font-bold">{basliklar[0]}</th>
            <th className="px-3 py-2.5 font-bold">{basliklar[1]}</th>
          </tr>
        </thead>
        <tbody>
          {satirlar.map(([a, b]) => (
            <tr key={a} className="border-t border-cizgi align-top">
              <td className="px-3 py-2.5 font-semibold">{a}</td>
              <td className="px-3 py-2.5">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function HesapSilmeSayfasi() {
  const [marka, sirket] = await Promise.all([markaAdi(), sirketBilgisi().catch(() => ({}) as Partial<SirketAyari>)]);
  const gelistirici = sirket.unvan?.trim() || marka;
  const eposta = sirket.e_posta?.trim();
  const iletisimTr = eposta ? (
    <a href={`mailto:${eposta}?subject=Hesap%20silme%20talebi`}>{eposta}</a>
  ) : (
    "kliniğimizin"
  );
  const iletisimEn = eposta ? <a href={`mailto:${eposta}?subject=Account%20deletion%20request`}>{eposta}</a> : "our clinic's contact address";

  return (
    <main className="min-h-dvh bg-zemin px-4 py-8 sm:py-12">
      <article className="mx-auto max-w-[780px] rounded-2xl border border-cizgi bg-white px-5 py-8 sm:px-10 sm:py-10">
        <header className="flex items-center gap-3 border-b border-cizgi pb-6">
          <LogoIsaret boyut={40} />
          <div>
            <p className="h-baslik m-0 text-lg font-extrabold text-lacivert-900">{UYGULAMA}</p>
            <p className="m-0 text-[13px] text-soluk">{gelistirici}</p>
          </div>
        </header>

        {/* TÜRKÇE */}
        <h1 className="h-baslik m-0 mt-7 text-[28px] font-extrabold leading-tight text-lacivert-900">Hesap ve Veri Silme</h1>
        <p className="m-0 mt-3 text-[15px] leading-[1.7] text-govde">
          Bu sayfa, <b>{gelistirici}</b> tarafından geliştirilen <b>{UYGULAMA}</b> uygulamasındaki (Android, iOS ve web
          paneli) hesabınızın ve ilişkili verilerinizin silinmesini nasıl talep edeceğinizi açıklar.
        </p>

        <Bolum baslik="Silme talebi nasıl yapılır">
          <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5">
            <li>
              {iletisimTr} e-posta adresine <b>“Hesap silme talebi”</b> konulu bir e-posta gönderin. Alternatif olarak kliniğimizin
              yöneticisine yazılı olarak başvurabilirsiniz.
            </li>
            <li>E-postada adınızı soyadınızı, {UYGULAMA} kullanıcı adınızı ve kayıtlı telefon numaranızı belirtin.</li>
            <li>Kimliğinizi doğrulamak için kayıtlı telefon numaranızdan veya e-postanızdan sizinle iletişime geçeriz.</li>
            <li>
              Doğrulamanın ardından hesabınız en geç <b>30 gün</b> içinde kapatılır ve aşağıdaki veriler silinir. İşlem
              tamamlandığında size bilgi verilir.
            </li>
          </ol>
          <p className="m-0">
            Hesaplar klinik yöneticisi tarafından açıldığı için silme işlemini de yönetici yapar. Hesabınızın yalnızca
            bir kısım verisinin silinmesini (ör. fotoğraflar) de aynı yolla talep edebilirsiniz.
          </p>
        </Bolum>

        <Bolum baslik="Silinen veriler">
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
            <li>Hesap bilgileri: ad soyad, kullanıcı adı, e-posta, telefon, şifre</li>
            <li>Oturum ve giriş kayıtları, bildirimler, kişisel tercihler (dil, görünüm)</li>
            <li>Yasal saklama yükümlülüğü bulunmayan notlar, fotoğraflar ve başvuru bilgileri</li>
          </ul>
        </Bolum>

        <Bolum baslik="Saklanan veriler ve süreleri">
          <p className="m-0">
            Aşağıdaki kayıtlar yasal yükümlülükler nedeniyle silinmez; süre boyunca erişimi kısıtlı olarak saklanır, süre
            dolunca silinir, yok edilir veya anonim hâle getirilir.
          </p>
          <Tablo
            basliklar={["Veri", "Saklama süresi"]}
            satirlar={[
              ["Tedavi gören hastaların sağlık kayıtları (muayene, işlem, fotoğraf)", "Sağlık mevzuatının öngördüğü süre boyunca"],
              ["Teklif, tahsilat, fatura ve komisyon kayıtları", "Vergi ve ticaret mevzuatı gereği 10 yıl"],
              ["İşlem geçmişi ve güvenlik kayıtları", "2 yıl"],
              ["Silme talebinize ait yazışma", "Talebin sonuçlanmasından itibaren 3 yıl (KVKK kapsamındaki ispat yükümlülüğü)"],
            ]}
          />
        </Bolum>

        <p className="m-0 mt-6 text-sm text-soluk">
          Ayrıntılar için <Link href="/gizlilik">Gizlilik Politikası ve KVKK Aydınlatma Metni</Link>.
        </p>

        <hr className="my-10 border-0 border-t border-cizgi" />

        {/* ENGLISH */}
        <h2 className="h-baslik m-0 text-[24px] font-extrabold leading-tight text-lacivert-900" lang="en">
          Account and Data Deletion
        </h2>
        <div lang="en">
          <p className="m-0 mt-3 text-[15px] leading-[1.7] text-govde">
            This page explains how to request deletion of your account and related data in the <b>{UYGULAMA}</b> app
            (Android, iOS and web panel), developed by <b>{gelistirici}</b>.
          </p>

          <Bolum baslik="How to request deletion">
            <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5">
              <li>
                Send an email with the subject <b>“Account deletion request”</b> to {iletisimEn}, or contact our clinic
                administrator in writing.
              </li>
              <li>Include your full name, your {UYGULAMA} username and your registered phone number.</li>
              <li>We will contact you via your registered phone number or email to verify your identity.</li>
              <li>
                After verification, your account is closed and the data below is deleted within <b>30 days</b>. We will
                notify you when it is done.
              </li>
            </ol>
            <p className="m-0">
              Accounts are created by the clinic administrator, so deletion is also carried out by the administrator. You
              can request deletion of only part of your data (e.g. photos) the same way.
            </p>
          </Bolum>

          <Bolum baslik="Data that is deleted">
            <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
              <li>Account details: full name, username, email, phone number, password</li>
              <li>Session and sign-in records, notifications, personal preferences (language, display)</li>
              <li>Notes, photos and application details not subject to a legal retention obligation</li>
            </ul>
          </Bolum>

          <Bolum baslik="Data that is retained, and for how long">
            <p className="m-0">
              The records below are kept because of legal obligations, with restricted access, and are deleted, destroyed
              or anonymised when the period ends.
            </p>
            <Tablo
              basliklar={["Data", "Retention period"]}
              satirlar={[
                ["Health records of treated patients (examinations, procedures, photos)", "As long as required by Turkish health legislation"],
                ["Quotes, payments, invoices and commission records", "10 years (Turkish tax and commercial law)"],
                ["Activity history and security logs", "2 years"],
                ["Correspondence about your deletion request", "3 years after the request is completed (proof obligation under KVKK)"],
              ]}
            />
          </Bolum>

          <p className="m-0 mt-6 text-sm text-soluk">
            See also our <Link href="/gizlilik">Privacy Policy</Link> (Turkish).
          </p>
        </div>
      </article>
    </main>
  );
}
