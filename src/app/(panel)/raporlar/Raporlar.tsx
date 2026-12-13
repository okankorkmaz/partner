"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarChart3, Briefcase, CalendarDays, CheckSquare, FileSpreadsheet, FileText, Percent, TrendingUp, Users, Wallet } from "lucide-react";
import { Kpi, SayfaBasligi } from "@/components/ui";
import { csvIndir } from "@/lib/csv";
import { DONEMLER, RAPOR_TURLERI, type Donem, type RaporModeli, type RaporTuru, type Renk } from "./turler";
import { cevir, yerel } from "@/lib/i18n";

const IKON: Record<RaporTuru, typeof BarChart3> = {
  genel: BarChart3,
  satis: TrendingUp,
  musteri: Users,
  ortak: Briefcase,
  randevu: CalendarDays,
  gorev: CheckSquare,
  tahsilat: Wallet,
  komisyon: Percent,
};

const CUBUK: Record<Renk | "varsayilan", string> = {
  varsayilan: "bg-lacivert-900",
  altin: "bg-altin-500",
  mavi: "bg-baglanti",
  yesil: "bg-[#1F8A5B]",
  kirmizi: "bg-hata",
  turuncu: "bg-[#C2610C]",
};
const DEGER: Record<Renk, string> = {
  altin: "text-altin-metin",
  mavi: "text-baglanti",
  yesil: "text-[#1F8A5B]",
  kirmizi: "text-hata",
  turuncu: "text-[#C2610C]",
};

export function Raporlar({ tur, donem, bas, bit, model, turler }: { tur: RaporTuru; donem: Donem; bas: string; bit: string; model: RaporModeli; turler: RaporTuru[] }) {
  const router = useRouter();
  const [ozelBas, setOzelBas] = useState(bas);
  const [ozelBit, setOzelBit] = useState(bit);
  const max = Math.max(1, ...model.seri.map((s) => s.deger));
  const adres = (t: RaporTuru, d: Donem, b?: string, e?: string) => {
    const q = new URLSearchParams({ rapor: t, donem: d });
    if (d === "ozel" && b && e) {
      q.set("bas", b);
      q.set("bit", e);
    }
    return `/raporlar?${q}`;
  };
  const donemAdi = DONEMLER.find((d) => d.kod === donem)!.ad;
  const aria = `${model.grafikBaslik}: ${model.seri.map((s) => `${s.ad} ${s.metin}`).join(", ")}`;

  const excel = () =>
    csvIndir(`${model.baslik} ${bas}_${bit}.csv`, [
      [model.baslik, `${bas} – ${bit}`],
      [],
      ...model.kpis.map((k) => [k.baslik, k.deger, k.alt]),
      [],
      [model.grafikBaslik],
      ...model.seri.map((s) => [s.ad, s.deger]),
      [],
      [model.tabloBaslik],
      model.basliklar,
      ...model.satirlar,
    ]);

  return (
    <>
      <SayfaBasligi
        baslik="Raporlar"
        aciklama="İş kararları için dönemsel özetler. Veriler yetkinize göre filtrelenir."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Raporlar", yol: "/raporlar" }, { ad: model.baslik }]}
      >
        <button type="button" className="btn btn-s yazdirma-yok" onClick={excel}>
          <FileSpreadsheet className="h-4 w-4" />{cevir(" Excel")}
        </button>
        <button type="button" className="btn btn-s yazdirma-yok" onClick={() => window.print()}>
          <FileText className="h-4 w-4" />{cevir(" PDF")}
        </button>
      </SayfaBasligi>

      <div className="flex flex-wrap items-start gap-5">
        <nav aria-label={cevir("Rapor listesi")} className="card yazdirma-yok flex w-full gap-1 overflow-x-auto p-2 md:w-60 md:flex-none md:flex-col md:gap-0.5">
          {RAPOR_TURLERI.filter((r) => turler.includes(r.kod)).map((r) => {
            const Ikon = IKON[r.kod];
            const aktif = r.kod === tur;
            return (
              <Link
                key={r.kod}
                href={adres(r.kod, donem, bas, bit)}
                aria-current={aktif ? "page" : undefined}
                className={`flex h-[42px] flex-none items-center gap-2.5 whitespace-nowrap rounded-[10px] px-3 text-sm font-semibold no-underline ${
                  aktif ? "bg-lacivert-900 text-white" : "text-ikincil hover:bg-zemin"
                }`}
              >
                <Ikon className={`h-[18px] w-[18px] ${aktif ? "text-altin-500" : "text-soluk"}`} strokeWidth={1.8} />
                {cevir(r.kisa)}
              </Link>
            );
          })}
        </nav>

        <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-[18px]">
          <section className="card flex flex-wrap items-center gap-2.5 px-[18px] py-4">
            <div>
              <h2 className="h-baslik m-0 text-lg font-bold">{cevir(model.baslik)}</h2>
              <p className="m-0 mt-0.5 text-[13px] text-soluk">
                {cevir(model.aciklama)} <span className="hidden print:inline">· {cevir(bas.split("-").reverse().join("."))} – {cevir(bit.split("-").reverse().join("."))}</span>
              </p>
            </div>
            <span className="flex-1" />
            <label className="sr-only" htmlFor="donem">
              {cevir("Dönem")}
            </label>
            <select
              id="donem"
              className="inp yazdirma-yok w-auto min-w-[150px]"
              value={donem}
              onChange={(e) => router.push(adres(tur, e.target.value as Donem, ozelBas, ozelBit))}
            >
              {DONEMLER.map((d) => (
                <option key={d.kod} value={d.kod}>
                  {cevir(d.ad)}
                </option>
              ))}
            </select>
            {donem === "ozel" && (
              <form
                className="yazdirma-yok flex flex-wrap items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  router.push(adres(tur, "ozel", ozelBas, ozelBit));
                }}
              >
                <label className="sr-only" htmlFor="bas">
                  {cevir("Başlangıç")}
                </label>
                <input id="bas" type="date" className="inp w-[150px]" value={ozelBas} max={ozelBit} onChange={(e) => setOzelBas(e.target.value)} />
                <span>–</span>
                <label className="sr-only" htmlFor="bit">
                  {cevir("Bitiş")}
                </label>
                <input id="bit" type="date" className="inp w-[150px]" value={ozelBit} min={ozelBas} onChange={(e) => setOzelBit(e.target.value)} />
                <button type="submit" className="btn btn-s">
                  {cevir("Uygula")}
                </button>
              </form>
            )}
          </section>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5">
            {model.kpis.map((k) => (
              <Kpi key={k.baslik} baslik={k.baslik} deger={k.deger} alt={k.alt} degerSinif={k.renk ? DEGER[k.renk] : undefined} />
            ))}
          </div>

          <section className="card p-[22px]" aria-labelledby="grafik">
            <div className="mb-4 flex flex-wrap justify-between gap-3">
              <h3 id="grafik" className="m-0 text-base font-semibold">
                {cevir(model.grafikBaslik)}
              </h3>
              <span className="text-xs text-soluk">{cevir(model.grafikNot)}</span>
            </div>
            {model.seri.length === 0 ? (
              <p className="m-0 py-10 text-center text-sm text-soluk">{cevir("Bu dönem için gösterilecek veri yok.")}</p>
            ) : model.tur === "bar" ? (
              <>
                <div role="img" aria-label={cevir(aria)} className="flex h-[220px] items-end gap-2 border-b border-girdi px-1 sm:gap-4">
                  {model.seri.map((s) => (
                    <div key={s.ad} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <span className="whitespace-nowrap text-[11px] font-bold sm:text-xs">{cevir(s.metin)}</span>
                      <span
                        className={`w-full max-w-14 rounded-t-md ${CUBUK[s.renk ?? "varsayilan"]}`}
                        style={{ height: Math.max(4, Math.round((s.deger / max) * 180)) }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 px-1 pt-1.5 sm:gap-4">
                  {model.seri.map((s) => (
                    <span key={s.ad} className="flex-1 text-center text-xs text-soluk">
                      {cevir(s.ad)}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div role="img" aria-label={cevir(aria)} className="flex flex-col gap-3">
                {model.seri.map((s) => (
                  <div key={s.ad} className="grid grid-cols-[110px_1fr_auto] items-center gap-3 text-[13px] sm:grid-cols-[190px_1fr_130px]">
                    <span className="truncate text-ikincil">{cevir(s.ad)}</span>
                    <span className="h-3.5 overflow-hidden rounded-full bg-cizgi-acik">
                      <span className={`block h-full rounded-full ${CUBUK[s.renk ?? "varsayilan"]}`} style={{ width: `${Math.round((s.deger / max) * 100)}%` }} />
                    </span>
                    <strong className="text-right">{cevir(s.metin)}</strong>
                  </div>
                ))}
              </div>
            )}
            <p className="m-0 mt-4 rounded-[10px] bg-[#F8F9FB] px-3.5 py-3 text-[13px] leading-normal text-ikincil">
              <strong>{cevir("Öne çıkan:")}</strong> {cevir(model.one)}
            </p>
          </section>

          <section className="card overflow-hidden" aria-labelledby="tablo">
            <h3 id="tablo" className="m-0 px-5 pb-3 pt-5 text-base font-semibold">
              {cevir(model.tabloBaslik)}
            </h3>
            {model.satirlar.length === 0 ? (
              <p className="m-0 px-5 pb-8 text-sm text-soluk">{cevir("Bu dönem için kayıt yok.")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="tb">
                  <thead>
                    <tr>
                      {model.basliklar.map((b, i) => (
                        <th key={b} className={i === 0 ? "text-left" : "text-right"}>
                          {cevir(b)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {model.satirlar.map((r, i) => (
                      <tr key={i}>
                        {r.map((h, j) => (
                          <td key={j} className={`num ${j === 0 ? "text-left font-semibold" : "text-right"}`}>
                            {cevir(typeof h === "number" ? new Intl.NumberFormat(yerel()).format(h) : h)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <p className="m-0 hidden text-xs text-soluk print:block">{cevir("Dönem: {0}", donemAdi)}</p>
        </div>
      </div>
    </>
  );
}
