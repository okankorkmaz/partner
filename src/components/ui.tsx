import Link from "next/link";
import { AlertTriangle, Search } from "lucide-react";
import { cevir } from "@/lib/i18n";

/** Sayfa başlığı: isteğe bağlı konum (breadcrumb), açıklama ve sağda işlemler. */
export function SayfaBasligi({
  baslik,
  aciklama,
  konum,
  children,
}: {
  baslik: string;
  aciklama?: React.ReactNode;
  konum?: { ad: string; yol?: string }[];
  children?: React.ReactNode;
}) {
  return (
    <>
      {konum && (
        <nav aria-label={cevir("Konum")} className="text-[13px] text-soluk">
          {konum.map((k, i) => (
            <span key={k.ad}>
              {cevir(i > 0 && " / ")}
              {k.yol ? (
                <Link href={k.yol} className="text-soluk underline">
                  {cevir(k.ad)}
                </Link>
              ) : (
                <span className="font-semibold text-metin">{cevir(k.ad)}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-baslik m-0 mb-1.5 text-2xl font-extrabold leading-tight sm:text-[28px]">{cevir(baslik)}</h1>
          {aciklama && <p className="m-0 text-sm text-soluk">{cevir(aciklama)}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2.5">{cevir(children)}</div>}
      </div>
    </>
  );
}

export function BosDurum({
  baslik,
  aciklama,
  ikon,
  children,
}: {
  baslik: string;
  aciklama?: string;
  ikon?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-altin-100 text-altin-metin">
        {cevir(ikon) ?? <Search className="h-[26px] w-[26px]" strokeWidth={1.8} />}
      </span>
      <p className="h-baslik m-0 mt-1.5 text-[17px] font-bold">{cevir(baslik)}</p>
      {aciklama && <p className="m-0 max-w-[440px] text-sm text-soluk">{cevir(aciklama)}</p>}
      {children && <div className="mt-2 flex flex-wrap justify-center gap-2.5">{cevir(children)}</div>}
    </div>
  );
}

export function HataDurum({ baslik, aciklama }: { baslik: string; aciklama?: string }) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-1.5 border-[#F2C4BF] bg-[#FFFBFA] px-6 py-14 text-center">
      <AlertTriangle className="h-6 w-6 text-hata" />
      <p className="h-baslik m-0 text-lg font-bold">{cevir(baslik)}</p>
      <p className="m-0 mb-3 text-sm text-soluk">{cevir(aciklama ?? "Sunucuya ulaşılamadı. Birkaç saniye sonra yeniden deneyin.")}</p>
      <a className="btn btn-p" href="">
        {cevir("Yeniden Dene")}
      </a>
    </div>
  );
}

export function KartBaslik({ baslik, sayi, baglanti, baglantiAdi }: { baslik: string; sayi?: number; baglanti?: string; baglantiAdi?: string }) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-3">
      <h2 className="m-0 text-base font-semibold">
        {cevir(baslik)}
        {sayi != null && <span className="text-[13px] font-semibold text-soluk"> · {sayi}</span>}
      </h2>
      {baglanti && (
        <Link href={baglanti} className="flex min-h-11 items-center text-[13px] font-semibold sm:min-h-0">
          {cevir(baglantiAdi ?? "Tümü")} →
        </Link>
      )}
    </div>
  );
}

export function Avatar({ ad, boyut = 40, className = "" }: { ad: string; boyut?: number; className?: string }) {
  const h = ad
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR"))
    .join("");
  return (
    <span
      className={`grid flex-none place-items-center rounded-full bg-lacivert-900 font-bold text-altin-500 ${className}`}
      style={{ width: boyut, height: boyut, fontSize: Math.round(boyut * 0.35) }}
      title={cevir(ad)}
    >
      {cevir(h || "?")}
    </span>
  );
}

export function Kpi({ baslik, deger, alt, altSinif, degerSinif, className = "" }: { baslik: React.ReactNode; deger: React.ReactNode; alt?: React.ReactNode; altSinif?: string; degerSinif?: string; className?: string }) {
  return (
    <div className={`card px-[18px] py-4 ${className}`}>
      <p className="m-0 text-[13px] text-soluk">{cevir(baslik)}</p>
      <p className={`h-baslik m-0 mt-1 text-[26px] font-extrabold ${degerSinif ?? ""}`}>{cevir(deger)}</p>
      {alt && <p className={`m-0 mt-1 text-xs ${altSinif ?? "text-soluk"}`}>{cevir(alt)}</p>}
    </div>
  );
}
