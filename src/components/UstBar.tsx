import Link from "next/link";
import { BookOpen, ChevronDown, LogOut } from "lucide-react";
import { ROL_ADI } from "@/lib/etiketler";
import type { Profil } from "@/lib/oturum";
import { cikisYap } from "@/app/giris/eylemler";
import { LogoIsaret } from "./Logo";
import { DilSecici } from "./DilSecici";
import { markaAdi } from "@/lib/marka";
import { Arama } from "./ustbar/Arama";
import { Bildirimler, type BildirimOzeti } from "./ustbar/Bildirimler";
import { cevir } from "@/lib/i18n";

export function basHarfler(ad: string) {
  return ad
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR"))
    .join("");
}

/** Tasarım: Bileşen · Üst Alan (72px). */
export async function UstBar({
  profil,
  okunmamis,
  bildirimler,
  simdi,
}: {
  profil: Profil;
  okunmamis: number;
  bildirimler: BildirimOzeti[];
  simdi: number;
}) {
  const marka = await markaAdi(profil.klinik_id);
  const personel = ["ana_yonetici", "yonetici", "satis_yoneticisi"].includes(profil.rol);
  return (
    <header className="sticky top-0 z-20 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-3 border-b border-cizgi bg-white px-4 pt-[env(safe-area-inset-top)] sm:gap-4 sm:px-7 lg:h-[72px] lg:pt-0">
      <Link href="/" className="flex items-center gap-2.5 text-metin no-underline lg:hidden">
        <LogoIsaret boyut={32} />
        <span className="h-baslik text-[17px] font-extrabold">{cevir(marka)}</span>
      </Link>
      {personel ? <Arama /> : null}
      <div className="flex-1" />
      <Bildirimler liste={bildirimler} okunmamis={okunmamis} simdi={simdi} />
      <div className="hidden h-8 w-px bg-cizgi sm:block" />
      <details className="group relative">
        <summary
          className="flex cursor-pointer list-none items-center gap-3 rounded-[10px] p-1 [&::-webkit-details-marker]:hidden"
          aria-label={cevir("Profil menüsü")}
        >
          <span className="grid h-10 w-10 place-items-center rounded-full bg-lacivert-900 text-sm font-bold text-altin-500">
            {cevir(basHarfler(profil.ad_soyad) || "?")}
          </span>
          <span className="hidden flex-col items-start leading-tight sm:flex">
            <span className="text-sm font-semibold">{cevir(profil.ad_soyad)}</span>
            <span className="text-xs text-soluk">{cevir(ROL_ADI[profil.rol])}</span>
          </span>
          <ChevronDown className="hidden h-4 w-4 text-soluk transition group-open:rotate-180 sm:block" />
        </summary>
        <div className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-cizgi bg-white p-1.5 shadow-acilir">
          <div className="px-3 py-2 text-sm sm:hidden">
            <div className="font-semibold">{cevir(profil.ad_soyad)}</div>
            <div className="text-soluk">{cevir(ROL_ADI[profil.rol])}</div>
          </div>
          <DilSecici menu />
          <div className="my-1 h-px bg-cizgi" />
          <Link href="/kullanim-kilavuzu" className="mi no-underline">
            <BookOpen className="h-4 w-4" />
            {cevir("Kullanım Kılavuzu")}
          </Link>
          <form action={cikisYap}>
            <button className="mi text-[#A3261C]">
              <LogOut className="h-4 w-4" />{cevir(" Çıkış Yap")}
            </button>
          </form>
        </div>
      </details>
    </header>
  );
}
