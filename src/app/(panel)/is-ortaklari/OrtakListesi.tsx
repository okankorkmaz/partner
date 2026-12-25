"use client";

import { Kpi } from "@/components/ui";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Plus, Search } from "lucide-react";
import { KOMISYON_MODELI, ORTAK_DURUM, komisyonDegeri, ortakNo, sayi, telefonBicim, tl } from "@/lib/etiketler";
import { SayfaBasligi, BosDurum } from "@/components/ui";
import { AcilirMenu, useAcilir, useBilgi } from "@/components/pencere";
import { DavetBaglantisi, DurumPenceresi, YeniOrtakCekmecesi } from "./Formlar";
import { cevir } from "@/lib/i18n";
import { turkiyeMi, ulkeAdi } from "@/lib/ulkeler";

export type OrtakSatiri = {
  id: string;
  ortak_no: number;
  ad_soyad: string;
  isletme_adi: string | null;
  ad: string;
  telefon: string | null;
  sehir: string | null;
  ilce: string | null;
  ulke: string | null;
  durum: string;
  durum_grubu: "aktif" | "askida" | "pasif";
  sube_sayisi: number;
  yonlendirme: number;
  satis: number;
  bekleyen_komisyon: number;
  acik_itiraz: number;
  komisyon_modeli: string | null;
  komisyon_tutari: number | null;
  komisyon_yuzdesi: number | null;
  komisyon_aciklamasi: string | null;
};

const SEKMELER = [
  ["tumu", "Tümü"],
  ["aktif", "Aktif"],
  ["askida", "Askıda"],
  ["pasif", "Pasif"],
] as const;

export const basHarfler = (ad: string) =>
  ad
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toLocaleUpperCase("tr-TR"))
    .join("");

export function OrtakListesi({
  satirlar,
  ozet,
  bugun,
  acikBaslar,
}: {
  satirlar: OrtakSatiri[];
  ozet: { yonlendirme: number; satis: number; bekleyen: number; itiraz: number; odenen: number; odenenOrtak: number };
  bugun: string;
  acikBaslar: boolean;
}) {
  const router = useRouter();
  const [sekme, setSekme] = useState<(typeof SEKMELER)[number][0]>("tumu");
  const [q, setQ] = useState("");
  const [kt, setKt] = useState("");
  const [il, setIl] = useState("");
  const [durumOrtak, setDurumOrtak] = useState<OrtakSatiri | null>(null);
  const [yeni, setYeni] = useState(acikBaslar);
  const [davet, setDavet] = useState<string | null>(null);
  const bilgi = useBilgi();

  const sayilar = useMemo(() => {
    const s = { tumu: satirlar.length, aktif: 0, askida: 0, pasif: 0 };
    for (const r of satirlar) s[r.durum_grubu]++;
    return s;
  }, [satirlar]);
  // Bölge filtresi: Türkiye'deki iş ortakları için iller, yurt dışındakiler için ülkeler.
  const bolge = (r: OrtakSatiri) => (turkiyeMi(r.ulke) ? `il:${r.sehir ?? ""}` : `ulke:${r.ulke}`);
  const bolgeler = useMemo(() => {
    const iller = [...new Set(satirlar.filter((r) => turkiyeMi(r.ulke) && r.sehir).map((r) => r.sehir!))].sort((a, b) => a.localeCompare(b, "tr-TR"));
    const ulkeler = [...new Set(satirlar.filter((r) => !turkiyeMi(r.ulke)).map((r) => r.ulke!))]
      .map((kod) => ({ kod, ad: ulkeAdi(kod) }))
      .sort((a, b) => a.ad.localeCompare(b.ad));
    return { iller, ulkeler };
  }, [satirlar]);

  const qd = q.replace(/\D/g, "");
  const norm = (x: string) => x.toLocaleLowerCase("tr-TR").replace(/\s/g, "");
  const gorunen = satirlar.filter(
    (r) =>
      (sekme === "tumu" || r.durum_grubu === sekme) &&
      (!kt || (r.komisyon_modeli ?? "yok") === kt) &&
      (!il || bolge(r) === il) &&
      (!q || norm(`${r.ad}${r.ad_soyad}${ortakNo(r.ortak_no)}`).includes(norm(q)) || (qd.length >= 3 && (r.telefon ?? "").replace(/\D/g, "").includes(qd))),
  );

  const disaAktar = () => {
    const basliklar = ["İş ortağı no", "İşletme", "Yetkili", "Telefon", "Ülke", "İl / Şehir", "İlçe / Bölge", "Şube", "Komisyon türü", "Komisyon", "Yönlendirme", "Satış", "Bekleyen komisyon", "Durum"];
    const satir = (r: OrtakSatiri) => [
      ortakNo(r.ortak_no),
      r.ad,
      r.ad_soyad,
      telefonBicim(r.telefon),
      ulkeAdi(r.ulke),
      r.sehir ?? "",
      r.ilce ?? "",
      r.sube_sayisi,
      KOMISYON_MODELI[r.komisyon_modeli ?? ""] ?? "",
      komisyonDegeri(r.komisyon_modeli, r.komisyon_tutari, r.komisyon_yuzdesi, r.komisyon_aciklamasi),
      r.yonlendirme,
      r.satis,
      r.bekleyen_komisyon,
      ORTAK_DURUM[r.durum_grubu][0],
    ];
    const csv = [basliklar, ...gorunen.map(satir)].map((s) => s.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `is-ortaklari-${bugun}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <SayfaBasligi
        baslik="Partnerler / İş Ortakları"
        aciklama="Hasta yönlendiren berber ve işletmeler, yönlendirme performansları ve komisyon durumları."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Partnerler / İş Ortakları" }]}
      >
        <button className="btn btn-s hidden sm:inline-flex" type="button" onClick={disaAktar}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
          </svg>
          {cevir("Dışa Aktar")}
        </button>
        <button className="btn btn-p" type="button" onClick={() => setYeni(true)}>
          <Plus />
          {cevir("Yeni İş Ortağı")}
        </button>
      </SayfaBasligi>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3.5">
        <Kpi baslik="Aktif iş ortağı" deger={sayi(sayilar.aktif)} alt={`${sayilar.askida} askıda · ${sayilar.pasif} pasif`} />
        <Kpi baslik="Bu ay yönlendirme" deger={sayi(ozet.yonlendirme)} alt={`${ozet.satis} satışa dönüştü`} altSinif="font-semibold text-[#166A45]" />
        <Kpi
          baslik="Bekleyen komisyon"
          deger={tl(ozet.bekleyen)}
          alt={ozet.itiraz ? `${ozet.itiraz} itiraz açık` : "Açık itiraz yok"}
          altSinif={ozet.itiraz ? "font-semibold text-[#9A4A0B]" : undefined}
        />
        <Kpi baslik="Bu ay ödenen komisyon" deger={tl(ozet.odenen)} alt={`${ozet.odenenOrtak} iş ortağına`} />
      </div>

      <div role="tablist" aria-label={cevir("Ortaklık durumu")} className="flex flex-wrap border-b border-cizgi">
        {SEKMELER.map(([k, ad]) => (
          <button key={k} type="button" role="tab" className="tab" aria-selected={sekme === k} onClick={() => setSekme(k)}>
            {cevir(ad)} <span className="font-medium text-soluk">({sayilar[k]})</span>
          </button>
        ))}
      </div>

      <section className="card overflow-visible">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
          <div className="relative max-w-[360px] flex-[1_1_260px]">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-soluk" aria-hidden="true" />
            <input className="inp pl-9" aria-label={cevir("İş ortaklarında ara")} placeholder={cevir("İşletme, yetkili veya telefon")} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <label htmlFor="io-kt" className="sr-only-tr">
            {cevir("Komisyon türü")}
          </label>
          <select id="io-kt" className="inp w-auto min-w-[190px]" value={kt} onChange={(e) => setKt(e.target.value)}>
            <option value="">{cevir("Tüm komisyon türleri")}</option>
            <option value="yok">{cevir("Komisyon girilmedi")}</option>
            {Object.entries(KOMISYON_MODELI).map(([k, a]) => (
              <option key={k} value={k}>
                {cevir(a)}
              </option>
            ))}
          </select>
          <label htmlFor="io-il" className="sr-only-tr">
            {cevir("Bölge")}
          </label>
          <select id="io-il" className="inp w-auto min-w-[160px]" value={il} onChange={(e) => setIl(e.target.value)}>
            <option value="">{cevir("Tüm bölgeler")}</option>
            {bolgeler.ulkeler.length === 0 ? (
              bolgeler.iller.map((i) => (
                <option key={i} value={`il:${i}`}>
                  {cevir(i)}
                </option>
              ))
            ) : (
              <>
                {bolgeler.iller.length > 0 && (
                  <optgroup label={ulkeAdi("TR")} suppressHydrationWarning>
                    {bolgeler.iller.map((i) => (
                      <option key={i} value={`il:${i}`}>
                        {cevir(i)}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label={cevir("Diğer ülkeler")}>
                  {bolgeler.ulkeler.map((u) => (
                    <option key={u.kod} value={`ulke:${u.kod}`} suppressHydrationWarning>
                      {u.ad}
                    </option>
                  ))}
                </optgroup>
              </>
            )}
          </select>
        </div>

        {gorunen.length === 0 ? (
          satirlar.length === 0 ? (
            <BosDurum baslik="Henüz iş ortağı yok" aciklama="Hasta yönlendiren ilk berberi veya işletmeyi ekleyin.">
              <button className="btn btn-p btn-sm" type="button" onClick={() => setYeni(true)}>
                <Plus />
                {cevir("Yeni İş Ortağı")}
              </button>
            </BosDurum>
          ) : (
            <BosDurum baslik="Eşleşen iş ortağı bulunamadı" aciklama="Aramayı değiştirin veya yeni iş ortağı ekleyin." />
          )
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("İş ortağı")}</th>
                    <th>{cevir("Telefon")}</th>
                    <th>{cevir("Şube")}</th>
                    <th>{cevir("Komisyon")}</th>
                    <th className="num">{cevir("Toplam yönlendirme")}</th>
                    <th className="num">{cevir("Gerçekleşen satış")}</th>
                    <th className="num">{cevir("Bekleyen komisyon")}</th>
                    <th>{cevir("Durum")}</th>
                    <th>
                      <span className="sr-only-tr">{cevir("İşlemler")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {gorunen.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/is-ortaklari/${r.id}`} className="flex items-center gap-3 text-metin no-underline">
                          <OrtakRozeti ad={r.ad} />
                          <span>
                            <span className="block font-semibold">{cevir(r.ad)}</span>
                            <span className="block text-xs text-soluk">
                              {cevir(r.ad_soyad)} · {cevir(ortakNo(r.ortak_no))}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="tabular-nums">{cevir(telefonBicim(r.telefon))}</td>
                      <td>{r.sube_sayisi}</td>
                      <td>
                        {!r.komisyon_modeli && <span className="tag t-orange">{cevir("Komisyon girilmedi")}</span>}
                        <span className="block">{cevir(KOMISYON_MODELI[r.komisyon_modeli ?? ""] ?? "")}</span>
                        <span className="block text-xs text-soluk">
                          {r.komisyon_modeli && cevir(komisyonDegeri(r.komisyon_modeli, r.komisyon_tutari, r.komisyon_yuzdesi, r.komisyon_aciklamasi))}
                        </span>
                      </td>
                      <td className="num">{cevir(sayi(r.yonlendirme))}</td>
                      <td className="num">{cevir(sayi(r.satis))}</td>
                      <td className="num font-semibold">{cevir(Number(r.bekleyen_komisyon) ? tl(r.bekleyen_komisyon) : "—")}</td>
                      <td>
                        <span className={`tag ${ORTAK_DURUM[r.durum_grubu][1]}`}>{cevir(ORTAK_DURUM[r.durum_grubu][0])}</span>
                      </td>
                      <td className="relative w-14">
                        <OrtakMenusu r={r} durumSor={() => setDurumOrtak(r)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="m-0 flex list-none flex-col gap-2.5 p-3 md:hidden">
              {gorunen.map((r) => (
                <li key={r.id}>
                  <Link href={`/is-ortaklari/${r.id}`} className="block rounded-[14px] border border-cizgi bg-white p-3.5 text-metin no-underline">
                    <span className="flex items-start justify-between gap-2">
                      <span className="flex items-center gap-3">
                        <OrtakRozeti ad={r.ad} />
                        <span>
                          <span className="block text-[15px] font-bold">{cevir(r.ad)}</span>
                          <span className="block text-[13px] text-soluk">{cevir(telefonBicim(r.telefon))}</span>
                        </span>
                      </span>
                      <span className={`tag ${ORTAK_DURUM[r.durum_grubu][1]}`}>{cevir(ORTAK_DURUM[r.durum_grubu][0])}</span>
                    </span>
                    <span className="mt-2.5 flex justify-between gap-2 text-xs text-soluk">
                      <span>
                        {cevir("{0} yönlendirme · {1} satış", sayi(r.yonlendirme), sayi(r.satis))}
                      </span>
                      <span>{cevir("Bekleyen {0}", tl(r.bekleyen_komisyon))}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="px-4 py-3 text-[13px] text-soluk">{cevir("{0} iş ortağı gösteriliyor", gorunen.length)}</div>
          </>
        )}
      </section>

      {durumOrtak && (
        <DurumPenceresi
          key={durumOrtak.id}
          ortak={durumOrtak}
          kapat={() => setDurumOrtak(null)}
          bitti={(m) => {
            router.refresh();
            bilgi.goster(m);
          }}
        />
      )}
      <YeniOrtakCekmecesi
        acik={yeni}
        kapat={() => setYeni(false)}
        bugun={bugun}
        bitti={(m, baglanti) => {
          bilgi.goster(m);
          if (baglanti) setDavet(baglanti);
        }}
      />
      <DavetBaglantisi baglanti={davet} kapat={() => setDavet(null)} />
      {bilgi.bilesen}
    </>
  );
}

export { Kpi };

export function OrtakRozeti({ ad, buyuk }: { ad: string; buyuk?: boolean }) {
  return (
    <span
      className={`grid flex-none place-items-center bg-altin-100 font-bold text-altin-metin ${buyuk ? "h-14 w-14 rounded-[14px] text-lg" : "h-9 w-9 rounded-[10px] text-[13px]"}`}
      aria-hidden="true"
    >
      {cevir(basHarfler(ad))}
    </span>
  );
}

function OrtakMenusu({ r, durumSor }: { r: OrtakSatiri; durumSor: () => void }) {
  const { acik, setAcik, ref, menuRef } = useAcilir<HTMLDivElement>();
  return (
    <div ref={ref} className="inline-block">
      <button className="btn btn-t btn-sm btn-ikon" type="button" aria-label={cevir(`${r.ad} için işlemler`)} aria-expanded={acik} onClick={() => setAcik(!acik)}>
        <MoreHorizontal />
      </button>
      {acik && (
        <AcilirMenu capa={ref} menuRef={menuRef} genislik={230}>
          <Link className="mi" role="menuitem" href={`/is-ortaklari/${r.id}`}>
            {cevir("İş ortağı kartını aç")}
          </Link>
          <Link className="mi" role="menuitem" href={`/is-ortaklari/${r.id}#qr-kodu`}>
            {cevir("QR kodu")}
          </Link>
          <Link className="mi" role="menuitem" href={`/is-ortaklari/${r.id}?sekme=yonlendirme`}>
            {cevir("Yönlendirme geçmişi")}
          </Link>
          <Link className="mi" role="menuitem" href={`/is-ortaklari/${r.id}?sekme=komisyon`}>
            {cevir("Komisyon bilgileri")}
          </Link>
          <div className="my-1.5 h-px bg-cizgi-acik" />
          <button
            className="mi"
            role="menuitem"
            type="button"
            onClick={() => {
              setAcik(false);
              durumSor();
            }}
          >
            {cevir("Durumu değiştir")}
          </button>
        </AcilirMenu>
      )}
    </div>
  );
}
