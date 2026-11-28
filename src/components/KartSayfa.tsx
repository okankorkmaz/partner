import Link from "next/link";
import { Logo } from "./Logo";

/** Giriş dışındaki kimlik sayfaları için ortalanmış kart düzeni. */
export function KartSayfa({ baslik, aciklama, children }: { baslik: string; aciklama: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-white via-zemin to-[#e4e9f3] px-4 py-10">
      <div className="w-full max-w-[460px] rounded-3xl bg-white p-8 shadow-[0_20px_60px_-20px_rgb(11_31_63/0.25)] sm:p-10">
        <div className="mb-8 flex justify-center">
          <Logo kucuk />
        </div>
        <h1 className="text-center text-2xl font-extrabold text-lacivert-900">{baslik}</h1>
        <p className="mb-7 mt-2 text-center text-soluk">{aciklama}</p>
        {children}
        <p className="mt-6 text-center text-sm">
          <Link href="/giris" className="font-medium text-lacivert-600 hover:underline">
            Giriş ekranına dön
          </Link>
        </p>
      </div>
    </main>
  );
}

export const girdiSinifi =
  "h-12 w-full rounded-xl border border-cizgi bg-white px-4 text-[15px] outline-none transition placeholder:text-soluk focus:border-lacivert-700 focus:ring-2 focus:ring-lacivert-700/15";
export const birincilDugme =
  "flex h-12 w-full items-center justify-center rounded-xl bg-lacivert-900 font-semibold text-white transition hover:bg-lacivert-800 disabled:opacity-60";
