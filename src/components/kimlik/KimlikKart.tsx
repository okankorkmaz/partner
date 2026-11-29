import Link from "next/link";
import { Check, Clock3 } from "lucide-react";
import { LogoIsaret } from "../Logo";
import { MarkaAdi } from "../MarkaSaglayici";
import { cevir } from "@/lib/i18n";

/** Şifre ve davet ekranları için ortalanmış kart düzeni. */
export function KimlikKart({
  children,
  genis = false,
  dipnot,
}: {
  children: React.ReactNode;
  genis?: boolean;
  dipnot?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-7 bg-zemin px-5 py-12 text-metin">
      <Link href="/giris" className="flex items-center gap-3 text-metin no-underline hover:text-metin">
        <LogoIsaret boyut={40} ters />
        <span className="h-baslik text-xl font-extrabold"><MarkaAdi /></span>
      </Link>
      <main
        className={`card w-full overflow-hidden ${genis ? "max-w-[600px]" : "max-w-[440px] p-7 sm:p-9"}`}
      >
        {cevir(children)}
      </main>
      {dipnot && <p className="m-0 text-xs text-soluk">{cevir(dipnot)}</p>}
    </div>
  );
}

export function BasariSimgesi() {
  return (
    <span className="mb-4 inline-grid h-14 w-14 place-items-center rounded-full bg-[#E3F4EC] text-[#166A45]">
      <Check className="h-7 w-7" strokeWidth={2.4} />
    </span>
  );
}

export function SureDolduSimgesi() {
  return (
    <span className="mb-4 inline-grid h-14 w-14 place-items-center rounded-full bg-[#FBE7E5] text-[#A3261C]">
      <Clock3 className="h-7 w-7" />
    </span>
  );
}
