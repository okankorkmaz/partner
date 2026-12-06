"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileText, Plus, Search } from "lucide-react";
import { KALEM_ONERILERI, ODEME_SECENEKLERI, PAKETLER, PARA_BIRIMLERI, paraBicim, TEKLIF_DURUMU, tarih, tarihSaat, teklifNo, tl } from "@/lib/etiketler";
import { teklifDurum, teklifKaydet, type TeklifGirdisi, type TeklifKalemi } from "@/lib/eylemler/teklif";
import { csvIndir } from "@/lib/csv";
import { BosDurum, Kpi, SayfaBasligi } from "@/components/ui";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { TeklifSekmeleri } from "./Sekmeler";
import { cevir } from "@/lib/i18n";

export type TeklifSatiri = {
  id: string;
  teklif_no: number;
  versiyon: number;
  musteri_id: string;
  ad_soyad: string;
  surec_no: number | null;
  paket: string;
  normal_fiyat: number;
  indirim: number;
  son_fiyat: number;
  dahil_hizmetler: string | null;
  odeme_secenekleri: string | null;
  gecerlilik: string | null;
  notlar: string | null;
  durum: string;
  olusturan_id: string | null;
  hazirlayan: string | null;
  created_at: string;
  guncellendi: string;
  para_birimi: string;
  doviz_kuru: number;
  tl_karsiligi: number;
  islem_fiyati: number | null;
  kalemler: { ad: string; detay: string | null; ucret: number }[];
  kapora: number | null;
};
export type Surum = { versiyon: number; ozet: string; created_at: string; kim: string };

const SAYFA = 20;
const gunEkle = (gun: string, n: number) => {
  const d = new Date(`${gun}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const sayiOku = (s: string) => Number(String(s).replace(/[₺\s.]/g, "").replace(",", ".")) || 0;
const kurOku = (s: string) => Number(String(s).replace(/\s/g, "").replace(",", ".")) || 0;
const SIMGE: Record<string, string> = { TRY: "₺", EUR: "€", USD: "$" };
/** Tutar teklifin para biriminde, kuruşsuz */
const para = (n: number, pb = "TRY") => paraBicim(Number(n), pb, false);
const bosKalem = (): TeklifKalemi => ({ ad: "", detay: "", ucret: "0" });
const KAPORA = ODEME_SECENEKLERI[1];
const paketGrubu = (p: string) => (p.startsWith("FUE") ? "FUE" : p.startsWith("DHI") ? "DHI" : "Sakal / Kaş");

export function TeklifListesi({
  satirlar,
  surumler,
  musteriler,
  esik,
  gecerlilikGun,
  yonetici,
  bugun,
  onayBekleyen,
}: {
  satirlar: TeklifSatiri[];
  surumler: Record<string, Surum[]>;
  musteriler: { id: string; ad: string }[];
  esik: number;
  gecerlilikGun: number;
  yonetici: boolean;
  bugun: string;
  onayBekleyen: number;
}) {
  const router = useRouter();
  const bilgi = useBilgi();
  const [q, setQ] = useState("");
  const [durum, setDurum] = useState("");
  const [paket, setPaket] = useState("");
  const [kisi, setKisi] = useState("");
  const [sayfa, setSayfa] = useState(1);
  const [secili, setSecili] = useState<string | null>(null);
  const [form, setForm] = useState<TeklifGirdisi | null>(null);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [kabul, setKabul] = useState<{ id: string; plan: string } | null>(null);
  const [bekliyor, baslat] = useTransition();

  const norm = (x: string) => x.toLocaleLowerCase("tr-TR");
  const kisiler = useMemo(() => [...new Set(satirlar.map((r) => r.hazirlayan).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "tr")), [satirlar]);
  const gorunen = satirlar.filter(
    (r) =>
      (!durum || r.durum === durum) &&
      (!paket || paketGrubu(r.paket) === paket) &&
      (!kisi || r.hazirlayan === kisi) &&
      (!q || norm(`${r.ad_soyad} ${teklifNo(r.teklif_no)} ${r.teklif_no}`).includes(norm(q.trim()))),
  );
  const sayfaSayisi = Math.max(1, Math.ceil(gorunen.length / SAYFA));
  const sayfadakiler = gorunen.slice((sayfa - 1) * SAYFA, sayfa * SAYFA);

  const acik = satirlar.filter((r) => r.durum === "sunuldu");
  const ayBasi = bugun.slice(0, 8) + "01";
  const buAy = satirlar.filter((r) => r.created_at.slice(0, 10) >= ayBasi && r.durum !== "taslak");
  const buAyKabul = buAy.filter((r) => r.durum === "kabul").length;
  const yediGun = gunEkle(bugun, 7);
  const yakinda = (r: TeklifSatiri) => r.durum === "sunuldu" && !!r.gecerlilik && r.gecerlilik <= yediGun;

  const d = satirlar.find((r) => r.id === secili) ?? null;

  const yeniAc = () => {
    setDenendi(false);
    setHata("");
    setSecili(null);
    setForm({
      musteri_id: "",
      paket: PAKETLER[1],
      normal: "",
      indirim: "0",
      para_birimi: "TRY",
      kur: "",
      kalemler: KALEM_ONERILERI.slice(0, 2).map(([ad, detay]) => ({ ad, detay, ucret: "0" })),
      odeme: ODEME_SECENEKLERI.slice(0, 2),
      kapora: "",
      gecerlilik: gunEkle(bugun, gecerlilikGun),
      notlar: "",
    });
  };
  const duzenleAc = (r: TeklifSatiri) => {
    setDenendi(false);
    setHata("");
    setForm({
      id: r.id,
      musteri_id: r.musteri_id,
      paket: r.paket,
      normal: String(Number(r.islem_fiyati ?? r.normal_fiyat - r.kalemler.reduce((t, k) => t + Number(k.ucret), 0))),
      indirim: String(Number(r.indirim)),
      para_birimi: r.para_birimi ?? "TRY",
      kur: r.para_birimi && r.para_birimi !== "TRY" ? String(Number(r.doviz_kuru)).replace(".", ",") : "",
      kalemler: r.kalemler.length
        ? r.kalemler.map((k) => ({ ad: k.ad, detay: k.detay ?? "", ucret: String(Number(k.ucret)) }))
        : (r.dahil_hizmetler ?? "").split(", ").filter(Boolean).map((ad) => ({ ad, detay: "", ucret: "0" })),
      odeme: (r.odeme_secenekleri ?? "").split(" · ").filter(Boolean),
      kapora: r.kapora ? String(Number(r.kapora)) : "",
      gecerlilik: r.gecerlilik ?? gunEkle(bugun, gecerlilikGun),
      notlar: r.notlar ?? "",
    });
  };

  const f = form;
  const islem = f ? sayiOku(f.normal) : 0;
  const ekUcret = f ? f.kalemler.filter((k) => k.ad.trim()).reduce((t, k) => t + sayiOku(k.ucret), 0) : 0;
  const normal = islem + ekUcret;
  const indirim = f ? sayiOku(f.indirim) : 0;
  const pb = f?.para_birimi ?? "TRY";
  const kur = f && pb !== "TRY" ? kurOku(f.kur) : 1;
  const simge = SIMGE[pb] ?? "";
  const son = normal - indirim;
  const oran = normal ? (indirim / normal) * 100 : 0;
  const onayGerekir = oran > esik && !yonetici;
  const kaporaVar = !!f?.odeme.includes(KAPORA);
  const kapora = f ? sayiOku(f.kapora) : 0;
  const kaporaGecersiz = kapora < 0 || (kapora > 0 && kapora >= son);
  const formHata = f
    ? {
        musteri: !f.id && !f.musteri_id,
        normal: islem <= 0,
        kur: pb !== "TRY" && kur <= 0,
        indirim: indirim < 0 || indirim >= normal,
        odeme: f.odeme.length === 0,
        kapora: kaporaVar && (kapora <= 0 || kaporaGecersiz),
        gecerlilik: !f.gecerlilik || f.gecerlilik <= bugun,
      }
    : {};
  const duzenlenen = f?.id ? satirlar.find((r) => r.id === f.id) : null;

  const kaydet = (taslak: boolean) => {
    if (!f) return;
    const h = { ...formHata, odeme: taslak ? false : formHata.odeme, kapora: taslak ? kaporaVar && kaporaGecersiz : formHata.kapora };
    if (Object.values(h).some(Boolean)) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const r = await teklifKaydet(f, taslak);
      if ("hata" in r) return setHata(r.hata);
      const v = r.veri!;
      setForm(null);
      router.refresh();
      bilgi.goster(
        `${teklifNo(v.teklif_no)} ` +
          (v.durum === "taslak" ? "taslak olarak kaydedildi." : v.durum === "onay_bekliyor" ? "yönetici onayına gönderildi." : f.id ? `güncellendi (sürüm ${v.versiyon}).` : "oluşturuldu ve sunuldu olarak işaretlendi."),
      );
      if (f.id) setSecili(f.id);
    });
  };

  const durumYap = (id: string, islem: "onayla" | "kabul" | "ret", plan?: string) =>
    baslat(async () => {
      const r = await teklifDurum(id, islem, plan);
      if ("hata" in r) return bilgi.goster(r.hata);
      const no = teklifNo(satirlar.find((x) => x.id === id)?.teklif_no);
      setKabul(null);
      setSecili(null);
      router.refresh();
      bilgi.goster(islem === "kabul" ? `${no} kabul edildi. Satış aşaması “Ödeme Bekleniyor” oldu, ödeme planı oluşturuldu.` : islem === "ret" ? `${no} reddedildi olarak işaretlendi.` : `${no} onaylandı ve sunuldu.`);
    });

  const disaAktar = () =>
    csvIndir(`teklifler-${bugun}.csv`, [
      ["Teklif", "Sürüm", "Hasta", "Paket", "Para birimi", "Normal fiyat", "İndirim", "Son fiyat", "Kur", "TL karşılığı", "Geçerlilik", "Durum", "Hazırlayan"],
      ...gorunen.map((r) => [teklifNo(r.teklif_no), r.versiyon, r.ad_soyad, r.paket, r.para_birimi, r.normal_fiyat, r.indirim, r.son_fiyat, r.doviz_kuru, r.tl_karsiligi, r.gecerlilik ? tarih(r.gecerlilik) : "", TEKLIF_DURUMU[r.durum]?.[0], r.hazirlayan]),
    ]);

  return (
    <>
      <SayfaBasligi baslik="Teklifler ve Ödemeler" aciklama="Hastalara sunulan paket teklifleri, sürümleri ve geçerlilik tarihleri." konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Teklifler ve Ödemeler" }]}>
        <button className="btn btn-s" type="button" onClick={disaAktar}>
          <Download />
          {cevir("Dışa Aktar")}
        </button>
        <button className="btn btn-p" type="button" onClick={yeniAc}>
          <Plus />
          {cevir("Yeni Teklif")}
        </button>
      </SayfaBasligi>
      <TeklifSekmeleri aktif="teklif" onay={onayBekleyen} />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3.5">
        <Kpi baslik="Açık teklif" deger={acik.length} alt="sunuldu, yanıt bekleniyor" />
        <Kpi baslik="Açık teklif toplamı" deger={tl(acik.reduce((t, r) => t + Number(r.tl_karsiligi ?? r.son_fiyat), 0))} alt={acik.some((r) => r.para_birimi !== "TRY") ? "son fiyat, dövizler TL karşılığıyla" : "son fiyat üzerinden"} />
        <Kpi baslik="Kabul oranı · bu ay" deger={buAy.length ? cevir("%{0}", Math.round((buAyKabul / buAy.length) * 100)) : "—"} alt={`${buAy.length} tekliften ${buAyKabul} kabul`} />
        <Kpi baslik="7 gün içinde süresi dolacak" deger={acik.filter(yakinda).length} degerSinif="text-[#9A4A0B]" alt="yenilenmesi gerekebilir" />
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
          <div className="relative max-w-[340px] flex-[1_1_240px]">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-soluk" />
            <input className="inp pl-9" aria-label={cevir("Tekliflerde ara")} placeholder={cevir("Hasta veya teklif no")} value={q} onChange={(e) => (setQ(e.target.value), setSayfa(1))} />
          </div>
          <select className="inp w-auto min-w-[170px]" aria-label={cevir("Durum")} value={durum} onChange={(e) => (setDurum(e.target.value), setSayfa(1))}>
            <option value="">{cevir("Tüm durumlar")}</option>
            {Object.entries(TEKLIF_DURUMU).map(([k, [ad]]) => (
              <option key={k} value={k}>
                {cevir(ad)}
              </option>
            ))}
          </select>
          <select className="inp w-auto min-w-[170px]" aria-label={cevir("Paket")} value={paket} onChange={(e) => (setPaket(e.target.value), setSayfa(1))}>
            <option value="">{cevir("Tüm paketler")}</option>
            <option>{cevir("FUE")}</option>
            <option>{cevir("DHI")}</option>
            <option>{cevir("Sakal / Kaş")}</option>
          </select>
          {kisiler.length > 1 && (
            <select className="inp w-auto min-w-[180px]" aria-label={cevir("Hazırlayan")} value={kisi} onChange={(e) => (setKisi(e.target.value), setSayfa(1))}>
              <option value="">{cevir("Tüm hazırlayanlar")}</option>
              {kisiler.map((k) => (
                <option key={k}>{cevir(k)}</option>
              ))}
            </select>
          )}
        </div>
        {gorunen.length === 0 ? (
          <BosDurum
            baslik={satirlar.length ? "Eşleşen teklif yok" : "Henüz teklif yok"}
            aciklama={satirlar.length ? "Filtreleri değiştirin veya yeni teklif oluşturun." : "Açık satış süreci olan bir hasta için ilk teklifi oluşturun."}
            ikon={<FileText className="h-[26px] w-[26px]" />}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Teklif")}</th>
                    <th>{cevir("Hasta")}</th>
                    <th>{cevir("Paket / hizmet")}</th>
                    <th className="num">{cevir("Normal fiyat")}</th>
                    <th className="num">{cevir("İndirim")}</th>
                    <th className="num">{cevir("Son fiyat")}</th>
                    <th>{cevir("Geçerlilik")}</th>
                    <th>{cevir("Durum")}</th>
                    <th>{cevir("Hazırlayan")}</th>
                  </tr>
                </thead>
                <tbody>
                  {sayfadakiler.map((r) => {
                    const [ad, cls] = TEKLIF_DURUMU[r.durum] ?? [r.durum, "t-gray"];
                    return (
                      <tr key={r.id}>
                        <td>
                          <button type="button" className="font-semibold text-metin" onClick={() => setSecili(r.id)}>
                            {cevir(teklifNo(r.teklif_no))}
                          </button>
                          <div className="text-xs text-soluk">{cevir("sürüm {0}", r.versiyon)}</div>
                        </td>
                        <td>
                          <Link href={`/musteriler/${r.musteri_id}`} className="font-semibold text-metin no-underline">
                            {cevir(r.ad_soyad)}
                          </Link>
                        </td>
                        <td>{cevir(r.paket)}</td>
                        <td className="num text-soluk">{cevir(para(r.normal_fiyat, r.para_birimi))}</td>
                        <td className="num text-[#166A45]">{cevir(Number(r.indirim) ? "−" + para(r.indirim, r.para_birimi) : "—")}</td>
                        <td className="num font-bold">
                          {cevir(para(r.son_fiyat, r.para_birimi))}
                          {r.para_birimi !== "TRY" && <div className="text-xs font-normal text-soluk">≈ {cevir(tl(Number(r.tl_karsiligi)))}</div>}
                        </td>
                        <td className={yakinda(r) ? "font-bold text-[#9A4A0B]" : ""}>{cevir(r.gecerlilik ? tarih(r.gecerlilik) : "—")}</td>
                        <td>
                          <span className={`tag ${cls}`}>{cevir(ad)}</span>
                        </td>
                        <td>{cevir(r.hazirlayan ?? "—")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-soluk">
              <span>{cevir("{0} teklif gösteriliyor", gorunen.length)}</span>
              {sayfaSayisi > 1 && (
                <nav aria-label={cevir("Sayfalama")} className="flex gap-1">
                  <button className="btn btn-s btn-sm" type="button" disabled={sayfa === 1} onClick={() => setSayfa(sayfa - 1)}>
                    {cevir("Önceki")}
                  </button>
                  {Array.from({ length: sayfaSayisi }, (_, i) => i + 1).map((n) => (
                    <button key={n} className={`btn btn-sm ${n === sayfa ? "btn-p" : "btn-t"}`} type="button" aria-current={n === sayfa ? "page" : undefined} onClick={() => setSayfa(n)}>
                      {n}
                    </button>
                  ))}
                  <button className="btn btn-s btn-sm" type="button" disabled={sayfa === sayfaSayisi} onClick={() => setSayfa(sayfa + 1)}>
                    {cevir("Sonraki")}
                  </button>
                </nav>
              )}
            </div>
          </>
        )}
      </section>

      {/* Teklif detayı */}
      <Cekmece
        acik={!!d && !form}
        kapat={() => setSecili(null)}
        genislik={520}
        baslik={
          d ? (
            <>
              <span className={`tag ${TEKLIF_DURUMU[d.durum]?.[1]} mb-1.5`}>{cevir(TEKLIF_DURUMU[d.durum]?.[0])}</span>
              <span className="block">
                {cevir(teklifNo(d.teklif_no))} · {cevir(d.ad_soyad)}
              </span>
            </>
          ) : (
            ""
          )
        }
        aciklama={d ? `Sürüm ${d.versiyon} · ${d.hazirlayan ?? "—"}${d.surec_no ? ` · SAT-${String(d.surec_no).padStart(4, "0")}` : ""}` : ""}
        altKisim={
          d && ["taslak", "sunuldu", "onay_bekliyor"].includes(d.durum) ? (
            <>
              <button className="btn btn-t text-[#A3261C]" type="button" disabled={bekliyor} onClick={() => durumYap(d.id, "ret")}>
                {cevir("Reddedildi")}
              </button>
              <button className="btn btn-s" type="button" onClick={() => duzenleAc(d)}>
                {cevir("Düzenle")}
              </button>
              {d.durum === "onay_bekliyor" ? (
                yonetici && (
                  <button className="btn btn-p" type="button" disabled={bekliyor} onClick={() => durumYap(d.id, "onayla")}>
                    {cevir("İndirimi Onayla")}
                  </button>
                )
              ) : d.durum === "sunuldu" ? (
                <button className="btn btn-p" type="button" onClick={() => setKabul({ id: d.id, plan: (d.odeme_secenekleri ?? "").includes("taksit") ? "taksit" : (d.odeme_secenekleri ?? "").includes("Kapora") ? "kapora" : "pesin" })}>
                  {cevir("Kabul Edildi")}
                </button>
              ) : null}
            </>
          ) : undefined
        }
      >
        {d && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-[14px] bg-lacivert-900 px-5 py-[18px] text-white">
              <div>
                <p className="m-0 text-xs text-[#C8D0E0]">{cevir("Son fiyat")}</p>
                <p className="h-baslik m-0 mt-1 text-[30px] font-extrabold text-[#E2CFA6]">{cevir(para(d.son_fiyat, d.para_birimi))}</p>
                {d.para_birimi !== "TRY" && (
                  <p className="m-0 mt-0.5 text-xs text-[#C8D0E0]">
                    {cevir("≈ {0} · kur ₺{1}", tl(Number(d.tl_karsiligi)), String(Number(d.doviz_kuru)).replace(".", ","))}
                  </p>
                )}
              </div>
              {Number(d.indirim) > 0 && (
                <div className="text-right text-[13px] text-[#C8D0E0]">
                  <span className="line-through">{cevir(para(d.normal_fiyat, d.para_birimi))}</span>
                  <br />
                  {cevir("İndirim ")}{cevir(para(d.indirim, d.para_birimi))}
                </div>
              )}
            </div>
            {d.durum === "onay_bekliyor" && (
              <div className="uyari uyari-y">
                <strong>{cevir("%{0} üzeri indirim yönetici onayı bekliyor.", esik)}</strong>{cevir(" Onaylanana kadar hastaya sunulamaz.")}
              </div>
            )}
            <dl className="kv">
              <div>
                <dt>{cevir("Paket / hizmet")}</dt>
                <dd>{cevir(d.paket)}</dd>
              </div>
              {d.kalemler.length === 0 && (
                <div>
                  <dt>{cevir("Dahil hizmetler")}</dt>
                  <dd>{cevir(d.dahil_hizmetler || "—")}</dd>
                </div>
              )}
              <div>
                <dt>{cevir("Ödeme seçenekleri")}</dt>
                <dd>{cevir(d.odeme_secenekleri || "—")}</dd>
              </div>
              {d.kapora != null && (
                <div>
                  <dt>{cevir("Kapora")}</dt>
                  <dd>{cevir("{0} · kalan {1}", para(d.kapora, d.para_birimi), para(Number(d.son_fiyat) - Number(d.kapora), d.para_birimi))}</dd>
                </div>
              )}
              <div>
                <dt>{cevir("Geçerlilik tarihi")}</dt>
                <dd>{cevir(d.gecerlilik ? tarih(d.gecerlilik) : "—")}</dd>
              </div>
              {d.notlar && (
                <div>
                  <dt>{cevir("Not")}</dt>
                  <dd>{cevir(d.notlar)}</dd>
                </div>
              )}
            </dl>
            {d.kalemler.length > 0 && (
              <div>
                <h3 className="m-0 mb-2.5 text-base font-semibold">{cevir("Paket kalemleri")}</h3>
                <ul className="m-0 flex list-none flex-col divide-y divide-cizgi rounded-xl border border-cizgi p-0 text-sm">
                  {d.kalemler.map((k, i) => (
                    <li key={i} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
                      <span>
                        <strong className="font-semibold">{cevir(k.ad)}</strong>
                        {k.detay && <span className="block text-xs text-soluk">{cevir(k.detay)}</span>}
                      </span>
                      <span className={Number(k.ucret) ? "font-semibold" : "text-[#166A45]"}>{cevir(Number(k.ucret) ? "+" + para(k.ucret, d.para_birimi) : "Pakete dahil")}</span>
                    </li>
                  ))}
                  {d.islem_fiyati != null && (
                    <li className="flex justify-between gap-3 bg-[#F8F9FB] px-3.5 py-2.5 text-ikincil">
                      <span>{cevir("İşlem fiyatı")}</span>
                      <span>{cevir(para(d.islem_fiyati, d.para_birimi))}</span>
                    </li>
                  )}
                </ul>
              </div>
            )}
            <div>
              <h3 className="m-0 mb-2.5 text-base font-semibold">{cevir("Sürüm geçmişi")}</h3>
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
                {(surumler[d.id] ?? []).map((s) => (
                  <li key={s.versiyon} className={`rounded-xl border border-cizgi px-3.5 py-3 ${s.versiyon === d.versiyon ? "bg-[#FFFCF5]" : "bg-white"}`}>
                    <div className="flex justify-between gap-2 text-[13px]">
                      <strong>
                        {cevir("Sürüm {0}{1}", s.versiyon, s.versiyon === d.versiyon ? " · güncel" : "")}
                      </strong>
                      <span className="text-soluk">
                        {cevir(tarihSaat(s.created_at))}
                        {cevir(s.kim ? ` · ${s.kim}` : "")}
                      </span>
                    </div>
                    <p className="m-0 mt-1.5 text-[13px] leading-normal text-ikincil">{cevir(s.ozet)}</p>
                  </li>
                ))}
              </ol>
              <p className="hint">{cevir("Sunulmuş teklif değiştirildiğinde yeni sürüm oluşur; eski sürümler silinmez.")}</p>
            </div>
          </>
        )}
      </Cekmece>

      {/* Yeni teklif / düzenleme */}
      <Cekmece
        acik={!!f}
        kapat={() => setForm(null)}
        genislik={520}
        baslik={f?.id ? `Teklif Düzenleme · ${teklifNo(duzenlenen?.teklif_no)}` : "Yeni Teklif"}
        aciklama={f?.id ? (duzenlenen?.durum === "taslak" ? "Taslak üzerinde değişiklik yapılıyor." : "Sunulmuş teklifte değişiklik yeni sürüm olarak kaydedilir.") : "Teklif hastanın açık satış sürecine bağlanır."}
        form={{ onSubmit: (e) => (e.preventDefault(), kaydet(false)) }}
        altKisim={
          <>
            <button className="btn btn-s" type="button" disabled={bekliyor} onClick={() => kaydet(true)}>
              {cevir("Taslak Kaydet")}
            </button>
            <button className="btn btn-p" type="submit" disabled={bekliyor}>
              {cevir(f?.id && duzenlenen?.durum !== "taslak" ? "Yeni Sürümü Kaydet" : "Kaydet ve Sun")}
            </button>
          </>
        }
      >
        {f && (
          <>
            <div>
              <label className="lbl" htmlFor="t-musteri">
                {cevir("Hasta ")}<span className="req">*</span>
              </label>
              {f.id ? (
                <input id="t-musteri" className="inp" disabled value={duzenlenen?.ad_soyad ?? ""} />
              ) : (
                <select id="t-musteri" className="inp" value={f.musteri_id} aria-invalid={denendi && formHata.musteri} onChange={(e) => setForm({ ...f, musteri_id: e.target.value })}>
                  <option value="">{cevir("Hasta seçin")}</option>
                  {musteriler.map((m) => (
                    <option key={m.id} value={m.id}>
                      {cevir(m.ad)}
                    </option>
                  ))}
                </select>
              )}
              {denendi && formHata.musteri && <p className="errm">{cevir("Hasta seçin.")}</p>}
              {!f.id && musteriler.length === 0 && <p className="hint">{cevir("Açık satış süreci olan hasta yok. Önce hasta kartından satış süreci başlatın.")}</p>}
            </div>
            <div>
              <label className="lbl" htmlFor="t-paket">
                {cevir("Paket / hizmet ")}<span className="req">*</span>
              </label>
              <select
                id="t-paket"
                className="inp"
                value={f.paket}
                onChange={(e) => setForm({ ...f, paket: e.target.value })}
              >
                {!PAKETLER.includes(f.paket) && <option value={f.paket}>{cevir(f.paket)}</option>}
                {PAKETLER.map((p) => (
                  <option key={p} value={p}>
                    {cevir(p)}
                  </option>
                ))}
              </select>
              <p className="hint">{cevir("Paket fiyatı otomatik gelmez; işlem fiyatını aşağıya elle girin.")}</p>
            </div>
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="lbl" htmlFor="t-para">
                  {cevir("Para birimi")}
                </label>
                <select
                  id="t-para"
                  className="inp"
                  value={pb}
                  onChange={(e) => setForm({ ...f, para_birimi: e.target.value, kur: e.target.value === "TRY" ? "" : f.kur })}
                >
                  {PARA_BIRIMLERI.map(([k, ad]) => (
                    <option key={k} value={k}>
                      {cevir(ad)}
                    </option>
                  ))}
                </select>
              </div>
              {pb !== "TRY" && (
                <div>
                  <label className="lbl" htmlFor="t-kur">
                    {cevir("Kur (1 ")}{cevir(pb)} = ? ₺) <span className="req">*</span>
                  </label>
                  <input
                    id="t-kur"
                    className="inp"
                    inputMode="decimal"
                    placeholder={cevir("Örn. 37,50")}
                    value={f.kur}
                    aria-invalid={denendi && formHata.kur}
                    onChange={(e) => setForm({ ...f, kur: e.target.value })}
                  />
                  {denendi && formHata.kur ? <p className="errm">{cevir("Kur girin.")}</p> : <p className="hint">{cevir("Elle girilir; TL karşılığı ve raporlar bu kurla hesaplanır.")}</p>}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="lbl" htmlFor="t-normal">
                  {cevir("İşlem fiyatı (")}{cevir(simge)}) <span className="req">*</span>
                </label>
                <input id="t-normal" className="inp" inputMode="numeric" placeholder={cevir("Fiyatı girin")} value={f.normal} aria-invalid={denendi && formHata.normal} onChange={(e) => setForm({ ...f, normal: e.target.value })} />
              </div>
              <div>
                <label className="lbl" htmlFor="t-indirim">
                  {cevir("İndirim ({0})", simge)}
                </label>
                <input
                  id="t-indirim"
                  className="inp"
                  inputMode="numeric"
                  value={f.indirim}
                  aria-invalid={denendi && formHata.indirim}
                  style={oran > esik ? { borderColor: "#C2610C" } : undefined}
                  onChange={(e) => setForm({ ...f, indirim: e.target.value })}
                />
              </div>
            </div>
            {denendi && (formHata.normal || formHata.indirim) && <p className="errm -mt-3">{cevir(formHata.normal ? "İşlem fiyatı girin." : "İndirim toplam fiyattan küçük olmalıdır.")}</p>}
            <fieldset className="m-0 border-0 p-0">
              <legend className="lbl">{cevir("Paket kalemleri")}</legend>
              <div className="flex flex-col gap-2">
                {f.kalemler.map((k, i) => {
                  const degis = (y: Partial<TeklifKalemi>) => setForm({ ...f, kalemler: f.kalemler.map((x, j) => (j === i ? { ...x, ...y } : x)) });
                  return (
                    <div key={i} className="grid grid-cols-[1fr_96px_32px] items-center gap-2 sm:grid-cols-[1fr_1fr_96px_32px]">
                      <input
                        className="inp"
                        aria-label={cevir(`${i + 1}. kalem`)}
                        list="t-kalem-onerileri"
                        placeholder={cevir("Kalem")}
                        value={k.ad}
                        onChange={(e) => {
                          const o = KALEM_ONERILERI.find(([ad]) => ad === e.target.value);
                          degis({ ad: e.target.value, ...(o && !k.detay ? { detay: o[1] } : {}) });
                        }}
                      />
                      <input className="inp order-last col-span-3 sm:order-none sm:col-span-1" aria-label={cevir(`${i + 1}. kalem detayı`)} placeholder={cevir("Detay (örn. 3 gece)")} value={k.detay} onChange={(e) => degis({ detay: e.target.value })} />
                      <input
                        className="inp text-right"
                        aria-label={cevir(`${i + 1}. kalem ek ücreti`)}
                        inputMode="numeric"
                        title={cevir("0 ise pakete dahil")}
                        value={k.ucret}
                        onChange={(e) => degis({ ucret: e.target.value })}
                      />
                      <button className="btn btn-t btn-sm btn-ikon" type="button" aria-label={cevir(`${i + 1}. kalemi kaldır`)} onClick={() => setForm({ ...f, kalemler: f.kalemler.filter((_, j) => j !== i) })}>
                        ×
                      </button>
                    </div>
                  );
                })}
                <datalist id="t-kalem-onerileri">
                  {KALEM_ONERILERI.map(([ad]) => (
                    <option key={ad} value={ad} />
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1.5">
                  {KALEM_ONERILERI.filter(([ad]) => !f.kalemler.some((k) => k.ad === ad)).map(([ad, detay]) => (
                    <button key={ad} type="button" className="btn btn-s btn-sm" onClick={() => setForm({ ...f, kalemler: [...f.kalemler, { ad, detay, ucret: "0" }] })}>
                      + {cevir(ad)}
                    </button>
                  ))}
                  <button type="button" className="btn btn-t btn-sm" onClick={() => setForm({ ...f, kalemler: [...f.kalemler, bosKalem()] })}>
                    {cevir("+ Diğer kalem")}
                  </button>
                </div>
              </div>
              <p className="hint">{cevir("Ek ücreti 0 olan kalem pakete dahildir; ücretli kalemler işlem fiyatına eklenir.")}</p>
            </fieldset>
            <div className="flex flex-col gap-1.5 rounded-xl border border-cizgi bg-[#F8F9FB] px-4 py-3.5">
              {ekUcret > 0 && (
                <div className="flex justify-between text-[13px] text-ikincil">
                  <span>{cevir("İşlem {0} + ek kalemler {1}", paraBicim(islem, pb, false), paraBicim(ekUcret, pb, false))}</span>
                  <span>{cevir("Toplam {0}", paraBicim(normal, pb, false))}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm text-ikincil">
                  {cevir("Son fiyat ")}<span className="text-xs">{cevir("(%{0} indirim)", oran.toFixed(1).replace(".", ","))}</span>
                </span>
                <strong className="h-baslik text-[22px] font-extrabold">{cevir(paraBicim(Math.max(son, 0), pb, false))}</strong>
              </div>
              {pb !== "TRY" && kur > 0 && <div className="text-right text-xs text-soluk">≈ {cevir(tl(Math.max(son, 0) * kur))}</div>}
            </div>
            {onayGerekir && (
              <div role="alert" className="uyari uyari-y">
                <strong>{cevir("%{0} üzeri indirim yönetici onayı gerektirir.", esik)}</strong>{cevir(" Teklif “Onay Bekliyor” olarak kaydedilir ve hastaya sunulamaz.")}
              </div>
            )}
            <fieldset className="m-0 border-0 p-0">
              <legend className="lbl">
                {cevir("Ödeme seçenekleri ")}<span className="req">*</span>
              </legend>
              <div className="flex flex-wrap gap-x-[18px] gap-y-2 text-sm">
                {ODEME_SECENEKLERI.map((h) => (
                  <label key={h} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-[17px] w-[17px] accent-lacivert-900"
                      checked={f.odeme.includes(h)}
                      onChange={(e) => setForm({ ...f, odeme: e.target.checked ? [...f.odeme, h] : f.odeme.filter((x) => x !== h) })}
                    />
                    {cevir(h)}
                  </label>
                ))}
              </div>
              {denendi && formHata.odeme && <p className="errm">{cevir("En az bir ödeme seçeneği seçin.")}</p>}
              {kaporaVar && (
                <div className="mt-3 grid grid-cols-2 gap-3.5 rounded-xl border border-cizgi bg-[#F8F9FB] px-4 py-3.5">
                  <div>
                    <label className="lbl" htmlFor="t-kapora">
                      {cevir("Kapora tutarı ({0})", simge)} <span className="req">*</span>
                    </label>
                    <input
                      id="t-kapora"
                      className="inp bg-white"
                      inputMode="numeric"
                      placeholder={son > 0 ? cevir("Örn. {0}", paraBicim(Math.round((son * 0.2) / 1000) * 1000 || Math.round(son * 0.2), pb, false)) : ""}
                      value={f.kapora}
                      aria-invalid={denendi && formHata.kapora}
                      onChange={(e) => setForm({ ...f, kapora: e.target.value })}
                    />
                  </div>
                  <div>
                    <span className="lbl">{cevir("Kalan · işlem günü")}</span>
                    <p className="m-0 flex h-[42px] items-center text-[15px] font-bold text-metin">{cevir(kapora > 0 && !kaporaGecersiz ? paraBicim(son - kapora, pb, false) : "—")}</p>
                  </div>
                  <p className={`${denendi && formHata.kapora ? "errm" : "hint"} col-span-2 m-0`}>
                    {cevir(denendi && formHata.kapora ? (kapora > 0 ? "Kapora son fiyattan küçük olmalıdır." : "Kapora tutarını girin.") : "Kapora teklif kabul edildiğinde ödeme planına bu tutarla yazılır; kalan işlem günü alınır.")}
                  </p>
                </div>
              )}
            </fieldset>
            <div>
              <label className="lbl" htmlFor="t-gec">
                {cevir("Geçerlilik tarihi ")}<span className="req">*</span>
              </label>
              <input id="t-gec" className="inp" type="date" min={gunEkle(bugun, 1)} value={f.gecerlilik} aria-invalid={denendi && formHata.gecerlilik} onChange={(e) => setForm({ ...f, gecerlilik: e.target.value })} />
              {denendi && formHata.gecerlilik && <p className="errm">{cevir("Geçerlilik tarihi bugünden sonra olmalıdır.")}</p>}
            </div>
            <div>
              <label className="lbl" htmlFor="t-not">
                {cevir("Not")}
              </label>
              <textarea id="t-not" className="inp" placeholder={cevir("Hastaya özel açıklama")} value={f.notlar} onChange={(e) => setForm({ ...f, notlar: e.target.value })} />
            </div>
            {hata && (
              <p role="alert" className="errm m-0">
                {cevir(hata)}
              </p>
            )}
          </>
        )}
      </Cekmece>

      <Pencere
        acik={!!kabul}
        kapat={() => setKabul(null)}
        baslik="Teklif kabul edildi olarak işaretlensin mi?"
        aciklama="Satış aşaması “Ödeme Bekleniyor” olur ve seçtiğiniz ödeme planı oluşturulur. Aynı süreçteki diğer açık teklifler geçersiz olur."
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setKabul(null)}>
              {cevir("Vazgeç")}
            </button>
            <button className="btn btn-p" type="button" disabled={bekliyor} onClick={() => kabul && durumYap(kabul.id, "kabul", kabul.plan)}>
              {cevir("Kabul Et")}
            </button>
          </>
        }
      >
        {kabul && (
          <fieldset className="m-0 border-0 p-0">
            <legend className="lbl">{cevir("Ödeme planı")}</legend>
            <div className="flex flex-col gap-2 text-sm">
              {(() => {
                const t = satirlar.find((x) => x.id === kabul.id);
                const kp = t?.kapora ? para(t.kapora, t.para_birimi) : null;
                return [
                  ["pesin", "Peşin", "Tek ödeme, vade bugün"],
                  ["kapora", "Kapora + kalan işlem günü", kp ? cevir("{0} kapora bugün, kalan 14 gün içinde", kp) : "%20 kapora bugün, kalan 14 gün içinde"],
                  ["taksit", "3 taksit", kp ? cevir("{0} kapora, kalan 3 aylık taksit", kp) : "%20 kapora, kalan 3 aylık taksit"],
                ];
              })().map(([k, ad, ack]) => (
                <label key={k} className="flex items-start gap-2.5 rounded-[10px] border border-cizgi px-3.5 py-2.5" style={kabul.plan === k ? { borderColor: "#0F1E3D", background: "#F8F9FB" } : undefined}>
                  <input type="radio" name="plan" className="mt-0.5 h-4 w-4 accent-lacivert-900" checked={kabul.plan === k} onChange={() => setKabul({ ...kabul, plan: k })} />
                  <span>
                    <strong className="block">{cevir(ad)}</strong>
                    <span className="text-xs text-soluk">{cevir(ack)}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </Pencere>
      {bilgi.bilesen}
    </>
  );
}
