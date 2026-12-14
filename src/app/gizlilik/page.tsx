import Link from "next/link";
import { cookies } from "next/headers";
import { LogoIsaret } from "@/components/Logo";
import { markaAdi } from "@/lib/marka";
import { aktifDil, cevir, DIL_CEREZI, dilGecerli } from "@/lib/i18n";
import { sirketBilgisi } from "@/lib/sirket";
import type { SirketAyari } from "@/lib/eylemler/ayar";

/**
 * Gizlilik Politikası ve KVKK Aydınlatma Metni.
 * Herkese açıktır (giriş gerekmez): Google Play ve App Store bu sayfanın adresini ister.
 * Şirket bilgileri Ayarlar → Şirket Bilgileri'nden okunur.
 */

export const generateMetadata = () => ({ title: cevir("Gizlilik Politikası") });

const GUNCELLEME = "6 Aralık 2026";

function Bolum({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="h-baslik m-0 mb-3 text-lg font-extrabold text-lacivert-900">{baslik}</h2>
      <div className="flex flex-col gap-3 text-[15px] leading-[1.7] text-govde">{children}</div>
    </section>
  );
}

export default async function GizlilikSayfasi() {
  const [marka, sirket] = await Promise.all([markaAdi(), sirketBilgisi().catch(() => ({}) as Partial<SirketAyari>)]);
  const unvan = sirket.unvan?.trim() || marka;
  const eposta = sirket.e_posta?.trim();
  // Dil ziyaretçiye göre değişir; Next.js bu sayfayı istek geldiğinde oluşturmalı.
  const secilenDil = (await cookies()).get(DIL_CEREZI)?.value;
  const turkceDisi = (dilGecerli(secilenDil) ? secilenDil : aktifDil()) !== "tr";

  return (
    <main className="min-h-dvh bg-zemin px-4 py-8 sm:py-12">
      {turkceDisi && (
        <p className="mx-auto mb-4 max-w-[780px] rounded-xl border border-cizgi bg-white px-5 py-3 text-sm text-govde">
          {cevir("Gizlilik metni şu anda Türkçe sunulmaktadır. Açıklamaya ihtiyacınız varsa klinikle iletişime geçin.")}
        </p>
      )}
      <article lang="tr" className="mx-auto max-w-[780px] rounded-2xl border border-cizgi bg-white px-5 py-8 sm:px-10 sm:py-10">
        <header className="flex items-center gap-3 border-b border-cizgi pb-6">
          <LogoIsaret boyut={40} />
          <div>
            <p className="h-baslik m-0 text-lg font-extrabold text-lacivert-900">{marka}</p>
            <p className="m-0 text-[13px] text-soluk">Saç Ekimi Hasta ve İş Ortağı Yönetimi</p>
          </div>
        </header>

        <h1 className="h-baslik m-0 mt-7 text-[28px] font-extrabold leading-tight text-lacivert-900">
          Gizlilik Politikası ve KVKK Aydınlatma Metni
        </h1>
        <p className="m-0 mt-2 text-sm text-soluk">Son güncelleme: {GUNCELLEME}</p>

        <Bolum baslik="1. Veri sorumlusu">
          <p className="m-0">
            Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) uyarınca veri sorumlusu sıfatıyla{" "}
            <b>{unvan}</b> tarafından, {marka} web paneli ve mobil uygulaması (birlikte “Uygulama”) üzerinden işlenen
            kişisel veriler hakkında sizi bilgilendirmek amacıyla hazırlanmıştır.
          </p>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
            {sirket.adres && <li>Adres: {sirket.adres}</li>}
            {sirket.telefon && <li>Telefon: {sirket.telefon}</li>}
            {eposta && (
              <li>
                E-posta: <a href={`mailto:${eposta}`}>{eposta}</a>
              </li>
            )}
          </ul>
        </Bolum>

        <Bolum baslik="2. Uygulamayı kimler kullanır">
          <p className="m-0">
            Uygulama, kliniğimizin hasta, hasta adayı, iş ortağı (berber ve diğer yönlendiren kişiler), randevu, teklif,
            tahsilat ve komisyon süreçlerini yönetmek için kullanılan kurum içi bir sistemdir. Hesaplar yalnızca klinik
            yöneticileri tarafından açılır; uygulama üzerinden herkese açık kayıt yapılamaz. Hasta adayları, yalnızca iş
            ortaklarımızın paylaştığı başvuru formu ile başvuru bırakabilir.
          </p>
        </Bolum>

        <Bolum baslik="3. İşlenen kişisel veriler">
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <b>Kimlik ve iletişim:</b> ad soyad, telefon, e-posta, ülke ve şehir, kullanıcı adı.
            </li>
            <li>
              <b>Hasta ve başvuru bilgileri:</b> başvuru formundaki yanıtlar, saç dökülme derecesi, görüşme notları,
              randevu ve işlem geçmişi.
            </li>
            <li>
              <b>Sağlık verisi niteliğindeki bilgiler:</b> saç ve saçlı deri fotoğrafları, ön değerlendirme bilgileri.
              Bu veriler yalnızca açık rızanıza dayanılarak işlenir.
            </li>
            <li>
              <b>Finansal bilgiler:</b> teklif, kapora, tahsilat tutarları ve iş ortağı komisyon hak edişleri. Kart veya
              banka bilgisi Uygulamada tutulmaz.
            </li>
            <li>
              <b>Kullanım ve güvenlik kayıtları:</b> oturum bilgileri, giriş denemeleri, kritik değişikliklerin işlem
              geçmişi (kim, ne zaman, neyi değiştirdi).
            </li>
          </ul>
        </Bolum>

        <Bolum baslik="4. İşleme amaçları ve hukuki sebepler">
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
            <li>Başvurunuza dönüş yapmak, ön değerlendirme ve randevu süreçlerini yürütmek (sözleşmenin kurulması ve ifası, KVKK m. 5/2-c).</li>
            <li>Teklif, tahsilat ve komisyon kayıtlarını tutmak; yasal yükümlülükleri yerine getirmek (KVKK m. 5/2-ç).</li>
            <li>Sistem güvenliğini sağlamak, yetkisiz erişimi önlemek ve işlem geçmişini tutmak (meşru menfaat, KVKK m. 5/2-f).</li>
            <li>Fotoğraf gibi sağlık verilerini işlemek (açık rıza, KVKK m. 6).</li>
          </ul>
        </Bolum>

        <Bolum baslik="5. Kimlerle paylaşılır">
          <p className="m-0">
            Kişisel verileriniz satılmaz, reklam veya pazarlama amacıyla üçüncü kişilerle paylaşılmaz. Her kullanıcı
            yalnızca rolünün gerektirdiği bilgileri görür. Sizi yönlendiren iş ortağımız yalnızca adınızın kısaltmasını ve
            süreç durumunu görebilir.
          </p>
          <p className="m-0">
            Uygulamanın barındırılması ve veritabanı hizmeti için Avrupa Birliği’nde (Frankfurt, Almanya) bulunan veri
            merkezleri kullanılır (Supabase ve Vercel). Bu hizmet sağlayıcılar verilere yalnızca hizmeti sunmak için
            gereken ölçüde erişir. Yurt dışına aktarım KVKK m. 9 kapsamındaki güvencelere uygun olarak yapılır. Yetkili
            kamu kurumlarının yasal talepleri hâlinde ilgili mevzuat çerçevesinde paylaşım yapılabilir.
          </p>
        </Bolum>

        <Bolum baslik="6. Mobil uygulama">
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <b>Bildirim izni:</b> sistem içi bildirimlerinizi (yeni görev, randevu, tahsilat vb.) telefonunuzda
              göstermek için istenir. İzni istediğiniz zaman telefon ayarlarından kapatabilirsiniz.
            </li>
            <li>
              <b>Kamera ve fotoğraflar:</b> yalnızca siz fotoğraf eklemeyi seçtiğinizde kullanılır.
            </li>
            <li>Uygulama konumunuzu, rehberinizi veya mikrofonunuzu kullanmaz; reklam ve izleme aracı içermez.</li>
          </ul>
        </Bolum>

        <Bolum baslik="7. Çerezler">
          <p className="m-0">
            Yalnızca Uygulamanın çalışması için zorunlu çerezler kullanılır: oturumunuzun açık kalması, dil tercihiniz ve
            menü görünümü. Analiz veya reklam çerezi kullanılmaz.
          </p>
        </Bolum>

        <Bolum baslik="8. Saklama süresi ve güvenlik">
          <p className="m-0">
            Veriler, işleme amacının gerektirdiği süre ve ilgili mevzuattaki zorunlu saklama süreleri boyunca saklanır;
            süre sonunda silinir, yok edilir veya anonim hâle getirilir. Veriler şifreli bağlantı (HTTPS) üzerinden
            iletilir, rol tabanlı yetkilendirme ile korunur ve kritik işlemler kayıt altına alınır.
          </p>
        </Bolum>

        <Bolum baslik="9. Haklarınız ve hesap silme">
          <p className="m-0">KVKK’nın 11. maddesi uyarınca;</p>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
            <li>kişisel verilerinizin işlenip işlenmediğini öğrenme ve bilgi talep etme,</li>
            <li>işleme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
            <li>aktarıldığı üçüncü kişileri bilme,</li>
            <li>eksik veya yanlış işlenmişse düzeltilmesini, şartlar oluştuğunda silinmesini veya yok edilmesini isteme,</li>
            <li>otomatik sistemlerle analiz sonucu aleyhinize bir sonuca itiraz etme,</li>
            <li>kanuna aykırı işleme nedeniyle zarara uğramanız hâlinde zararın giderilmesini talep etme</li>
          </ul>
          <p className="m-0">
            haklarına sahipsiniz. Hesabınızın ve verilerinizin silinmesi dâhil taleplerinizi
            {eposta ? (
              <>
                {" "}
                <a href={`mailto:${eposta}`}>{eposta}</a> adresine e-posta göndererek
              </>
            ) : (
              " kliniğimize yazılı olarak"
            )}{" "}
            iletebilirsiniz. Talepleriniz en geç 30 gün içinde ücretsiz olarak sonuçlandırılır. Yasal saklama
            yükümlülüğü bulunan kayıtlar (ör. tahsilat kayıtları) süre dolana kadar saklanır.
          </p>
          <p className="m-0">
            Hesap silme adımları, silinen ve saklanan veriler ile saklama süreleri için:{" "}
            <Link href="/hesap-silme">Hesap ve Veri Silme</Link>.
          </p>
        </Bolum>

        <Bolum baslik="10. Çocukların gizliliği">
          <p className="m-0">Uygulama 18 yaşından küçükler için tasarlanmamıştır ve bilerek onlardan veri toplamaz.</p>
        </Bolum>

        <Bolum baslik="11. Değişiklikler">
          <p className="m-0">
            Bu metin gerektiğinde güncellenebilir. Güncel sürüm her zaman bu sayfada yayımlanır; son güncelleme tarihi
            sayfanın başında yer alır.
          </p>
        </Bolum>

        <footer className="mt-10 border-t border-cizgi pt-6 text-sm text-soluk">
          <Link href="/giris">Giriş sayfasına dön</Link>
        </footer>
      </article>
    </main>
  );
}
