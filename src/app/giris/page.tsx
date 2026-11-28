import type { Metadata } from "next";
import { BarChart3, CalendarDays, Handshake, Headphones, TrendingUp, Users } from "lucide-react";
import { Logo, LogoIsaret } from "@/components/Logo";
import { GirisFormu } from "./GirisFormu";

export const metadata: Metadata = { title: "Giriş Yap" };

const OZELLIKLER = [
  { ikon: Users, ad: "Müşteri ve Lead Yönetimi" },
  { ikon: Handshake, ad: "Berber & İş Ortağı Ağı" },
  { ikon: CalendarDays, ad: "Randevu ve Süreç Takibi" },
  { ikon: TrendingUp, ad: "Satış, Teklif ve Ödeme Yönetimi" },
  { ikon: BarChart3, ad: "Detaylı Raporlama" },
];

const HATALAR: Record<string, string> = {
  pasif: "Hesabınız henüz etkin değil veya pasife alınmış. Lütfen yöneticinize başvurun.",
  baglanti: "Bağlantının süresi dolmuş veya geçersiz. Lütfen tekrar deneyin.",
};

export default async function GirisSayfasi({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const { hata } = await searchParams;
  const demoAcik = Boolean(process.env.DEMO_EPOSTA && process.env.DEMO_SIFRE);
  const destek = process.env.NEXT_PUBLIC_DESTEK_EPOSTA;

  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-br from-white via-zemin to-[#e4e9f3]">
      <main className="relative flex flex-1 items-stretch overflow-hidden">
        {/* Sol tanıtım alanı */}
        <section className="relative hidden flex-1 flex-col justify-between overflow-hidden px-12 py-10 lg:flex xl:px-16">
          <Logo />
          <div className="relative z-10 max-w-xl">
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-lacivert-900 xl:text-5xl">
              Daha Güçlü İş Ortaklıkları,
              <br />
              <span className="text-altin-600">Daha Mutlu Müşteriler</span>
            </h1>
            <p className="mt-5 max-w-md text-lg text-lacivert-900/80">
              Saç ekimi sektöründe işinizi büyütmek için gelişmiş CRM çözümü
            </p>
            <ul className="mt-8 space-y-3">
              {OZELLIKLER.map(({ ikon: Ikon, ad }) => (
                <li key={ad} className="flex items-center gap-4 text-[17px] text-lacivert-900">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-kart">
                    <Ikon className="h-5 w-5 text-lacivert-900" />
                  </span>
                  {ad}
                </li>
              ))}
            </ul>
          </div>
          <p className="relative z-10 font-serif text-3xl italic text-white drop-shadow">
            Başarınız için doğru çözüm…
          </p>
          {/* Alt lacivert kavis ve altın çizgi */}
          <svg className="absolute inset-x-0 bottom-0 h-56 w-full" viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 70 C 300 200, 650 190, 1000 40 L1000 220 L0 220 Z" fill="#0b1f3f" />
            <path d="M0 70 C 300 200, 650 190, 1000 40" fill="none" stroke="#c9a24a" strokeWidth="4" />
          </svg>
          <LogoIsaret className="pointer-events-none absolute -right-16 top-1/2 h-[420px] w-[420px] -translate-y-1/2 opacity-[0.07]" />
        </section>

        {/* Giriş kartı */}
        <section className="flex w-full items-center justify-center px-4 py-10 lg:w-[560px] lg:pr-12">
          <div className="w-full max-w-[480px] rounded-3xl bg-white p-8 shadow-[0_20px_60px_-20px_rgb(11_31_63/0.25)] sm:p-11">
            <div className="mb-8 flex justify-center">
              <Logo kucuk />
            </div>
            <h2 className="text-center text-3xl font-extrabold text-lacivert-900">Giriş Yap</h2>
            <p className="mb-8 mt-2 text-center text-soluk">Hesabınıza erişmek için bilgilerinizi girin</p>
            <GirisFormu demoAcik={demoAcik} ilkHata={hata ? HATALAR[hata] : undefined} />
          </div>
        </section>
      </main>

      <footer className="bg-lacivert-900 text-sm text-white/90">
        <div className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-12">
          <span>Proje 1 v1.0.0 &nbsp;|&nbsp; Saç Ekimi CRM Platformu</span>
          <span className="hidden md:inline">Güvenli ve Profesyonel Yönetim</span>
          {destek && (
            <span className="flex items-center gap-2">
              <Headphones className="h-4 w-4" /> Destek: {destek}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
