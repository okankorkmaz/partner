import Link from "next/link";
import { Bell, ChevronDown, LogOut, Search } from "lucide-react";
import { ROL_ADI } from "@/lib/etiketler";
import type { Profil } from "@/lib/oturum";
import { cikisYap } from "@/app/giris/eylemler";

function basHarfler(ad: string) {
  return ad
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR"))
    .join("");
}

export function UstBar({ profil, okunmamis }: { profil: Profil; okunmamis: number }) {
  const personel = ["ana_yonetici", "yonetici", "satis_yoneticisi"].includes(profil.rol);
  return (
    <header className="sticky top-0 z-20 border-b border-cizgi bg-white/85 backdrop-blur">
      <div className="flex h-[72px] items-center gap-3 pl-16 pr-4 sm:pr-6 lg:px-8">
        {personel ? (
          <form action="/musteriler" className="relative max-w-xl flex-1" role="search">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-soluk" />
            <input
              name="ara"
              placeholder="Müşteri, lead veya randevu ara…"
              className="h-12 w-full rounded-full border border-cizgi bg-zemin pl-12 pr-4 text-[15px] outline-none transition placeholder:text-soluk focus:border-lacivert-700 focus:bg-white"
              aria-label="Ara"
            />
          </form>
        ) : (
          <div className="flex-1" />
        )}

        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <Link
            href="/bildirimler"
            className="relative grid h-11 w-11 place-items-center rounded-full bg-zemin text-lacivert-900 hover:bg-cizgi"
            aria-label={okunmamis ? `Bildirimler (${okunmamis} okunmamış)` : "Bildirimler"}
          >
            <Bell className="h-5 w-5" />
            {okunmamis > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
                {okunmamis > 9 ? "9+" : okunmamis}
              </span>
            )}
          </Link>

          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-full py-1 pl-1 pr-2 hover:bg-zemin [&::-webkit-details-marker]:hidden">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-lacivert-900 text-sm font-bold text-altin-400">
                {basHarfler(profil.ad_soyad) || "?"}
              </span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block font-semibold text-metin">{profil.ad_soyad}</span>
                <span className="block text-sm text-soluk">{ROL_ADI[profil.rol]}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-soluk transition group-open:rotate-180" />
            </summary>
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-cizgi bg-white p-2 shadow-kart">
              <div className="px-3 py-2 text-sm sm:hidden">
                <div className="font-semibold">{profil.ad_soyad}</div>
                <div className="text-soluk">{ROL_ADI[profil.rol]}</div>
              </div>
              <form action={cikisYap}>
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50">
                  <LogOut className="h-4 w-4" /> Çıkış Yap
                </button>
              </form>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
