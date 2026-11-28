import Link from "next/link";
import { ArrowRight, ArrowUp, ArrowDown } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Kivrim } from "@/components/grafikler";

export function Panel({
  baslik,
  ikon: Ikon,
  baglanti,
  ek,
  children,
  className = "",
}: {
  baslik: string;
  ikon: LucideIcon;
  baglanti?: string;
  ek?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-cizgi/70 bg-white p-5 shadow-kart sm:p-6 ${className}`}>
      <header className="mb-4 flex items-center gap-3">
        <Ikon className="h-5 w-5 text-lacivert-900" aria-hidden="true" />
        <h2 className="flex-1 text-lg font-bold text-lacivert-900">{baslik}</h2>
        {ek}
        {baglanti && (
          <Link href={baglanti} className="flex items-center gap-1 text-sm font-medium text-lacivert-600 hover:underline">
            Tümünü Gör <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

export function degisim(simdi: number, once: number) {
  if (once === 0) return simdi === 0 ? 0 : 100;
  return Math.round(((simdi - once) / once) * 100);
}

const TONLAR = {
  mavi: { zemin: "bg-blue-50", ikon: "text-lacivert-700", cizgi: "#3b6fd8" },
  mor: { zemin: "bg-violet-50", ikon: "text-violet-600", cizgi: "#8b6fe0" },
  yesil: { zemin: "bg-emerald-50", ikon: "text-emerald-600", cizgi: "#2bb673" },
  altin: { zemin: "bg-altin-100", ikon: "text-altin-600", cizgi: "#d9a93a" },
} as const;

export function OzetKarti({
  id,
  deger,
  ad,
  ikon: Ikon,
  ton,
  yuzde,
  seri,
}: {
  id: string;
  deger: string | number;
  ad: string;
  ikon: LucideIcon;
  ton: keyof typeof TONLAR;
  yuzde?: number;
  seri?: number[];
}) {
  const t = TONLAR[ton];
  return (
    <div className="overflow-hidden rounded-2xl border border-cizgi/70 bg-white shadow-kart">
      <div className="flex items-start gap-4 p-5 pb-1">
        <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full ${t.zemin}`}>
          <Ikon className={`h-7 w-7 ${t.ikon}`} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-3xl font-extrabold tabular-nums text-metin">{deger}</div>
          <div className="truncate text-[15px] text-metin/80">{ad}</div>
        </div>
        {yuzde !== undefined && (
          <span
            className={`flex items-center gap-0.5 text-sm font-semibold ${
              yuzde > 0 ? "text-emerald-600" : yuzde < 0 ? "text-red-600" : "text-altin-600"
            }`}
            title="Geçen aya göre"
          >
            {yuzde > 0 ? <ArrowUp className="h-4 w-4" /> : yuzde < 0 ? <ArrowDown className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}%
            {Math.abs(yuzde)}
          </span>
        )}
      </div>
      {seri ? <Kivrim degerler={seri} renk={t.cizgi} id={id} /> : <div className="h-4" />}
    </div>
  );
}

export function Bos({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-zemin px-4 py-6 text-center text-sm text-soluk">{children}</p>;
}

export function Rozet({ ton, children }: { ton: "mavi" | "altin" | "yesil" | "gri" | "kirmizi"; children: React.ReactNode }) {
  const s = {
    mavi: "bg-blue-50 text-lacivert-600",
    altin: "bg-altin-100 text-altin-600",
    yesil: "bg-emerald-50 text-emerald-700",
    gri: "bg-zemin text-soluk",
    kirmizi: "bg-red-50 text-red-700",
  }[ton];
  return <span className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${s}`}>{children}</span>;
}

export function basHarf(ad: string) {
  return ad
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR"))
    .join("");
}
