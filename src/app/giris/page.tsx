import type { Metadata } from "next";
import { Check } from "lucide-react";
import { LogoIsaret, SacTelleri } from "@/components/Logo";
import { GirisFormu } from "./GirisFormu";
import { markaAdi } from "@/lib/marka";

export const metadata: Metadata = { title: "Giriş Yap" };

const HATALAR: Record<string, string> = {
  pasif: "Hesabınız etkin değil veya pasife alınmış. Lütfen yöneticinize başvurun.",
  baglanti: "Bağlantının süresi dolmuş veya geçersiz. Lütfen tekrar deneyin.",
};

const MADDELER = [
  "Yetkiye göre gizlenen müşteri bilgileri",
  "Her kritik değişiklik işlem geçmişinde",
  "Onaylı tahsilat ve şeffaf komisyon takibi",
];

export default async function GirisSayfasi({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const { hata } = await searchParams;
  const ilkHata = hata ? HATALAR[hata] : undefined;
  const marka = await markaAdi();

  return (
    <>
      {/* Masaüstü ve tablet */}
      <div className="hidden min-h-dvh flex-wrap bg-white text-metin md:flex">
        <aside className="relative flex min-h-[420px] flex-[1_1_520px] flex-col justify-between gap-10 overflow-hidden bg-lacivert-900 px-14 py-12 text-white">
          <SacTelleri className="pointer-events-none absolute -bottom-[140px] -right-[120px] h-[640px] w-[640px] opacity-90" />
          <div className="relative flex items-center gap-3.5">
            <LogoIsaret boyut={44} />
            <div>
              <p className="h-baslik m-0 text-[22px] font-extrabold">{marka}</p>
              <p className="m-0 text-[13px] text-yan-ikon">Saç Ekimi Müşteri ve İş Ortağı Yönetimi</p>
            </div>
          </div>
          <div className="relative max-w-[440px]">
            <h1 className="h-baslik m-0 mb-4 text-4xl font-extrabold leading-[1.2]">
              Başvurudan operasyona,
              <br />
              her müşteri tek dosyada.
            </h1>
            <p className="m-0 mb-7 text-[15px] leading-[1.65] text-yan-metin">
              Müşteri adaylarını sahiplenin, satış aşamalarını izleyin, randevuları ve iş ortağı komisyonlarını tek
              panelden yönetin.
            </p>
            <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm text-[#E6EAF2]">
              {MADDELER.map((m) => (
                <li key={m} className="flex items-center gap-2.5">
                  <Check className="h-[18px] w-[18px] text-altin-500" strokeWidth={2.2} />
                  {m}
                </li>
              ))}
            </ul>
          </div>
          <p className="relative m-0 text-xs text-[#8E9BB8]">
            © {new Date().getFullYear()} {marka} · Kişisel veriler KVKK kapsamında korunur.
          </p>
        </aside>

        <main className="flex flex-[1_1_480px] items-center justify-center px-6 py-12">
          <div className="w-full max-w-[400px]">
            <h2 className="h-baslik m-0 mb-2 text-[28px] font-extrabold">Giriş Yap</h2>
            <p className="m-0 mb-7 text-sm text-soluk">Hesabınıza e-posta adresiniz (veya kullanıcı adınız) ve şifrenizle giriş yapın.</p>
            <GirisFormu ilkHata={ilkHata} />
            <div className="mt-7 border-t border-[#EEF0F4] pt-5 text-[13px] leading-relaxed text-soluk">
              Hesabınız yok mu? Hesaplar yalnızca yönetici daveti ile açılır. Size gelen davet bağlantısını kullanın.
            </div>
          </div>
        </main>
      </div>

      {/* Mobil */}
      <div className="flex min-h-dvh flex-col bg-zemin text-metin md:hidden">
        <div className="relative overflow-hidden bg-lacivert-900 px-6 pb-[72px] pt-14 text-white">
          <SacTelleri className="pointer-events-none absolute -right-[150px] -top-[60px] h-[380px] w-[380px] opacity-50" />
          <div className="relative flex items-center gap-3">
            <LogoIsaret boyut={40} />
            <span className="h-baslik text-xl font-extrabold">{marka}</span>
          </div>
          <h1 className="h-baslik relative m-0 mb-2 mt-7 text-[26px] font-extrabold leading-tight">Tekrar hoş geldiniz</h1>
          <p className="relative m-0 text-sm text-yan-metin">Saç ekimi müşteri ve iş ortağı yönetimi</p>
        </div>
        <div className="relative mx-4 -mt-10 rounded-[18px] bg-white px-5 py-6 shadow-[0_12px_32px_rgba(15,30,61,.10)]">
          <GirisFormu ilkHata={ilkHata} mobil />
        </div>
        <p className="mx-6 mb-8 mt-auto pt-8 text-center text-[13px] leading-relaxed text-soluk">
          Hesaplar yalnızca yönetici daveti ile açılır.
          <br />
          Size gelen davet bağlantısını kullanın.
        </p>
      </div>
    </>
  );
}
