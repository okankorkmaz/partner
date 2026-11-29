"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Plus, Wallet } from "lucide-react";
import { PLAN_DURUMU, TAHSILAT_DURUMU, TAHSILAT_YONTEMLERI, paraBicim, tahsilatNo, tarih, tarihSaat, teklifNo, tl } from "@/lib/etiketler";
import { tahsilatKaydet, tahsilatOnay, type TahsilatGirdisi } from "@/lib/eylemler/teklif";
import { csvIndir } from "@/lib/csv";
import { BosDurum, Kpi, SayfaBasligi } from "@/components/ui";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { TeklifSekmeleri } from "../Sekmeler";

export type TahsilatSatiri = {
  id: string;
  tahsilat_no: number;
  tarih: string;
  musteri_id: string;
  ad_soyad: string;
  teklif_id: string | null;
  teklif_no: number | null;
  paket: string | null;
  tur: string;
  yontem: string;
  tutar: number;
  referans: string | null;
  aciklama: string | null;
  durum: string;
  ret_gerekcesi: string | null;
  olusturan_id: string;
  kaydeden: string | null;
  onaylayan: string | null;
  onay_tarihi: string | null;
  teslim_alan: string | null;
  created_at: string;
  para_birimi: string;
  tl_karsiligi: number;
};
/** Tutar kendi para biriminde, kuruşsuz */
const para = (n: number, pb = "TRY") => paraBicim(Number(n), pb, false);
const SIMGE: Record<string, string> = { TRY: "₺", EUR: "€", USD: "$" };
export type PlanKalemi = { id: string; teklif_id: string; aciklama: string; tutar: number; vade: string; durum: string };
export type KabulTeklif = { id: string; teklif_no: number; musteri_id: string; ad_soyad: string; paket: string; son_fiyat: number; para_birimi: string; doviz_kuru: number };

const SEGMENTLER: [string, string][] = [
  ["", "Tümü"],
  ["onay_bekliyor", "Onay Bekliyor"],
  ["onaylandi", "Onaylandı"],
  ["reddedildi", "Reddedildi"],
];

export function Tahsilatlar({
  sekme,
  satirlar,
  kalemler,
  teklifler,
  personel,
  benimId,
  benimAdim,
  yonetici,
  bugun,
}: {
  sekme: "tahsilat" | "plan";
  satirlar: TahsilatSatiri[];
  kalemler: PlanKalemi[];
  teklifler: KabulTeklif[];
  personel: { id: string; ad_soyad: string }[];
  benimId: string;
  benimAdim: string;
  yonetici: boolean;
  bugun: string;
}) {
  const router = useRouter();
  const bilgi = useBilgi();
  const [seg, setSeg] = useState("");
  const [yontem, setYontem] = useState("");
  const [bas, setBas] = useState("");
  const [son, setSon] = useState("");
  const [secili, setSecili] = useState<string | null>(null);
  const [ret, setRet] = useState<TahsilatSatiri | null>(null);
  const [neden, setNeden] = useState("");
  const [retDenendi, setRetDenendi] = useState(false);
  const [form, setForm] = useState<TahsilatGirdisi | null>(null);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();

  const ayBasi = bugun.slice(0, 8) + "01";
  const bekleyen = satirlar.filter((r) => r.durum === "onay_bekliyor");
  const buAyOnayli = satirlar.filter((r) => r.durum === "onaylandi" && r.tarih >= ayBasi);

  // Teklif bazında ödenen / bekleyen
  const teklifOzet = useMemo(() => {
    const m: Record<string, { onayli: number; bekleyen: number }> = {};
    for (const r of satirlar) {
      if (!r.teklif_id) continue;
      const o = (m[r.teklif_id] ??= { onayli: 0, bekleyen: 0 });
      if (r.durum === "onaylandi") o.onayli += Number(r.tutar);
      else if (r.durum === "onay_bekliyor") o.bekleyen += Number(r.tutar);
    }
    return m;
  }, [satirlar]);
  // TL karşılığı: döviz teklifler kendi kuruyla çevrilir
  const kalanAlacak = teklifler.reduce((t, k) => t + (Number(k.son_fiyat) - (teklifOzet[k.id]?.onayli ?? 0)) * Number(k.doviz_kuru ?? 1), 0);
  const teklifKuru = (id: string) => Number(teklifler.find((t) => t.id === id)?.doviz_kuru ?? 1);
  const geciken = kalemler.filter((k) => k.durum === "gecikti");
  const gecikenTeklif = geciken[0] ? teklifler.find((t) => t.id === geciken[0].teklif_id) : null;

  const gorunen = satirlar.filter((r) => (!seg || r.durum === seg) && (!yontem || r.yontem === yontem) && (!bas || r.tarih >= bas) && (!son || r.tarih <= son));
  const d = satirlar.find((r) => r.id === secili) ?? null;

  const onayla = (r: TahsilatSatiri) =>
    baslat(async () => {
      const s = await tahsilatOnay(r.id, true);
      if ("hata" in s) return bilgi.goster(s.hata);
      setSecili(null);
      router.refresh();
      bilgi.goster(`${tahsilatNo(r.tahsilat_no)} onaylandı. ${r.ad_soyad} bakiyesi güncellendi.`);
    });
  const reddet = () => {
    if (!ret) return;
    if (!neden.trim()) return setRetDenendi(true);
    baslat(async () => {
      const s = await tahsilatOnay(ret.id, false, neden);
      if ("hata" in s) return bilgi.goster(s.hata);
      bilgi.goster(`${tahsilatNo(ret.tahsilat_no)} reddedildi. Kaydeden kullanıcıya bildirim gönderildi.`);
      setRet(null);
      setSecili(null);
      router.refresh();
    });
  };
  const onaylayabilir = (r: TahsilatSatiri) => yonetici && r.durum === "onay_bekliyor" && r.olusturan_id !== benimId;

  const yeniAc = (teklif?: string) => {
    setDenendi(false);
    setHata("");
    setForm({ teklif_id: teklif ?? teklifler[0]?.id ?? "", tur: "Ara ödeme", tutar: "", yontem: "Havale / EFT", tarih: bugun, referans: "", teslim_alan: benimId, aciklama: "" });
  };
  const f = form;
  const secTeklif = f ? teklifler.find((t) => t.id === f.teklif_id) : undefined;
  const kalan = secTeklif ? Number(secTeklif.son_fiyat) - (teklifOzet[secTeklif.id]?.onayli ?? 0) - (teklifOzet[secTeklif.id]?.bekleyen ?? 0) : 0;
  const tutar = f ? Number(String(f.tutar).replace(/[₺\s.]/g, "").replace(",", ".")) || 0 : 0;
  const nakit = f?.yontem === "Nakit";
  const fh = f ? { teklif: !f.teklif_id, tutar: !tutar || tutar > kalan, referans: !f.referans.trim(), tarih: !f.tarih || f.tarih > bugun, teslim: nakit && !f.teslim_alan } : {};
  const refEtiket = nakit ? "Makbuz no" : f?.yontem === "Havale / EFT" ? "Dekont no" : "Slip no";
  const kaydet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f) return;
    if (Object.values(fh).some(Boolean)) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const s = await tahsilatKaydet(f);
      if ("hata" in s) return setHata(s.hata);
      setForm(null);
      if (sekme !== "tahsilat") router.push("/teklif-ve-odemeler/tahsilatlar");
      else router.refresh();
      setSeg("");
      bilgi.goster(`${tahsilatNo(s.veri!.tahsilat_no)} kaydedildi ve finans onayına gönderildi.`);
    });
  };

  const disaAktar = () =>
    csvIndir(`tahsilatlar-${bugun}.csv`, [
      ["Kayıt", "Tarih", "Müşteri", "Teklif", "Tür", "Yöntem", "Tutar", "Belge", "Kaydeden", "Onay", "Onaylayan"],
      ...gorunen.map((r) => [tahsilatNo(r.tahsilat_no), tarih(r.tarih), r.ad_soyad, teklifNo(r.teklif_no), r.tur, r.yontem, r.tutar, r.referans, r.kaydeden, TAHSILAT_DURUMU[r.durum]?.[0], r.onaylayan]),
    ]);

  const planlar = teklifler
    .map((t) => {
      const ks = kalemler.filter((k) => k.teklif_id === t.id);
      const odenen = teklifOzet[t.id]?.onayli ?? 0;
      const gec = ks.some((k) => k.durum === "gecikti");
      const bek = (teklifOzet[t.id]?.bekleyen ?? 0) > 0;
      return { t, ks, odenen, gec, bek };
    })
    .filter((p) => p.ks.length > 0);

  return (
    <>
      <SayfaBasligi
        baslik="Teklifler ve Ödemeler"
        aciklama="Tahsilatlar sistem dışında alınır ve buraya manuel kaydedilir. Her kayıt finans onayıyla kesinleşir."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Teklifler ve Ödemeler", yol: "/teklif-ve-odemeler" }, { ad: sekme === "plan" ? "Ödeme Planları" : "Tahsilatlar" }]}
      >
        <button className="btn btn-p" type="button" onClick={() => yeniAc()} disabled={teklifler.length === 0} title={teklifler.length === 0 ? "Kabul edilmiş teklif yok" : undefined}>
          <Plus />
          Yeni Tahsilat Kaydı
        </button>
      </SayfaBasligi>
      <TeklifSekmeleri aktif={sekme} onay={bekleyen.length} />

      {sekme === "tahsilat" ? (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3.5">
            <Kpi baslik="Bu ay onaylanan tahsilat" deger={tl(buAyOnayli.reduce((t, r) => t + Number(r.tl_karsiligi ?? r.tutar), 0))} alt={`${buAyOnayli.length} kayıt`} />
            <Kpi
              className="border-[#F5D2AE] bg-[#FFFBF5]"
              baslik="Onay bekleyen"
              deger={tl(bekleyen.reduce((t, r) => t + Number(r.tl_karsiligi ?? r.tutar), 0))}
              degerSinif="text-[#9A4A0B]"
              alt={`${bekleyen.length} kayıt · ${bekleyen.filter((r) => r.yontem === "Nakit").length} nakit`}
            />
            <Kpi
              baslik="Vadesi geçen taksit"
              deger={geciken.length}
              degerSinif={geciken.length ? "text-[#A3261C]" : ""}
              alt={geciken.length ? `${tl(geciken.reduce((t, k) => t + Number(k.tutar) * teklifKuru(k.teklif_id), 0))}${gecikenTeklif ? ` · ${gecikenTeklif.ad_soyad}` : ""}` : "gecikme yok"}
            />
            <Kpi baslik="Kalan alacak" deger={tl(kalanAlacak)} alt={teklifler.some((t) => t.para_birimi !== "TRY") ? "kabul edilen tekliflerden, TL karşılığı" : "kabul edilen tekliflerden"} />
          </div>
          <section className="card">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
              <div role="group" aria-label="Onay durumu" className="flex overflow-hidden rounded-[10px] border border-[#D5DAE3] bg-white">
                {SEGMENTLER.map(([k, ad]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={seg === k}
                    onClick={() => setSeg(k)}
                    className={`h-9 px-3.5 text-[13px] font-semibold ${seg === k ? "bg-lacivert-900 text-white" : "bg-white text-[#33405C]"}`}
                  >
                    {ad}
                  </button>
                ))}
              </div>
              <select className="inp w-auto min-w-[160px]" aria-label="Yöntem" value={yontem} onChange={(e) => setYontem(e.target.value)}>
                <option value="">Tüm yöntemler</option>
                {TAHSILAT_YONTEMLERI.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
              <div className="flex items-center gap-1.5">
                <input className="inp w-[150px]" type="date" aria-label="Başlangıç" value={bas} onChange={(e) => setBas(e.target.value)} />
                <span className="text-soluk">–</span>
                <input className="inp w-[150px]" type="date" aria-label="Bitiş" value={son} onChange={(e) => setSon(e.target.value)} />
              </div>
              <span className="flex-1" />
              <button className="btn btn-s" type="button" onClick={disaAktar}>
                <Download />
                Dışa Aktar
              </button>
            </div>
            {gorunen.length === 0 ? (
              <BosDurum
                baslik={satirlar.length ? "Eşleşen kayıt yok" : "Henüz tahsilat kaydı yok"}
                aciklama={satirlar.length ? "Filtreleri değiştirin." : teklifler.length ? "Müşteriden alınan ödemeyi “Yeni Tahsilat Kaydı” ile girin." : "Tahsilat kaydı için önce bir teklifin kabul edilmesi gerekir."}
                ikon={<Wallet className="h-[26px] w-[26px]" />}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="tb">
                  <thead>
                    <tr>
                      <th>Kayıt</th>
                      <th>Tarih</th>
                      <th>Müşteri</th>
                      <th>Tür</th>
                      <th>Yöntem</th>
                      <th className="num">Tutar</th>
                      <th>Kaydeden</th>
                      <th>Onay</th>
                      <th className="text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gorunen.map((r) => {
                      const [ad, cls] = TAHSILAT_DURUMU[r.durum] ?? [r.durum, "t-gray"];
                      return (
                        <tr key={r.id} className={r.durum === "onay_bekliyor" ? "bg-[#FFFCF7]" : ""}>
                          <td>
                            <button type="button" className="font-semibold text-metin" onClick={() => setSecili(r.id)}>
                              {tahsilatNo(r.tahsilat_no)}
                            </button>
                            <div className="text-xs text-soluk">{teklifNo(r.teklif_no)}</div>
                          </td>
                          <td>{tarih(r.tarih)}</td>
                          <td className="font-semibold">{r.ad_soyad}</td>
                          <td>{r.tur}</td>
                          <td>{r.yontem}</td>
                          <td className="num font-bold">{para(r.tutar, r.para_birimi)}</td>
                          <td>{r.kaydeden ?? "—"}</td>
                          <td>
                            <span className={`tag ${cls}`}>{ad}</span>
                            <div className="mt-0.5 text-xs text-soluk">{r.onaylayan ? `${r.onaylayan} · ${r.onay_tarihi ? tarih(r.onay_tarihi).slice(0, 5) : ""}` : "—"}</div>
                          </td>
                          <td className="text-right">
                            {onaylayabilir(r) ? (
                              <span className="inline-flex gap-1.5">
                                <button className="btn btn-s btn-sm" type="button" onClick={() => (setRet(r), setNeden(""), setRetDenendi(false))}>
                                  Reddet
                                </button>
                                <button className="btn btn-p btn-sm" type="button" disabled={bekliyor} onClick={() => onayla(r)}>
                                  Onayla
                                </button>
                              </span>
                            ) : r.durum === "onay_bekliyor" && r.olusturan_id === benimId ? (
                              <span className="text-xs text-soluk">Başka bir yetkili onaylar</span>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="m-0 px-4 py-3 text-xs text-soluk">Kaydı oluşturan kullanıcı kendi tahsilatını onaylayamaz. Onaylanan kayıt düzenlenemez; düzeltme için ters kayıt açılır.</p>
          </section>
        </div>
      ) : planlar.length === 0 ? (
        <section className="card">
          <BosDurum baslik="Ödeme planı yok" aciklama="Bir teklif kabul edildiğinde ödeme planı burada görünür." ikon={<Wallet className="h-[26px] w-[26px]" />} />
        </section>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] items-start gap-5">
          {planlar.map(({ t, ks, odenen, gec, bek }) => (
            <section key={t.id} className="card flex flex-col gap-3.5 p-[22px]" style={gec ? { borderColor: "#F2C4BF" } : undefined}>
              <div className="flex items-start justify-between gap-2.5">
                <div>
                  <h2 className="m-0 text-base font-semibold">
                    <Link href={`/musteriler/${t.musteri_id}`} className="text-metin no-underline">
                      {t.ad_soyad}
                    </Link>
                  </h2>
                  <p className="m-0 mt-1 text-xs text-soluk">
                    {teklifNo(t.teklif_no)} · {t.paket}
                  </p>
                </div>
                <span className={`tag ${gec ? "t-red" : bek ? "t-orange" : odenen >= Number(t.son_fiyat) ? "t-green" : "t-blue"}`}>
                  {gec ? "Gecikmiş taksit" : bek ? "Onay bekleyen ödeme var" : odenen >= Number(t.son_fiyat) ? "Tamamlandı" : "Planlı"}
                </span>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-[13px]">
                  <span className="text-soluk">Tahsil edilen</span>
                  <strong>
                    {para(odenen, t.para_birimi)} / {para(t.son_fiyat, t.para_birimi)}
                  </strong>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#F1F2F5]">
                  <div className="h-full rounded-full bg-[#1F8A5B]" style={{ width: `${Math.min(100, Math.round((odenen / Number(t.son_fiyat)) * 100))}%` }} />
                </div>
              </div>
              <ol className="m-0 flex list-none flex-col p-0">
                {ks.map((k) => {
                  const [ad, cls] = PLAN_DURUMU[k.durum] ?? [k.durum, "t-gray"];
                  return (
                    <li key={k.id} className="flex items-center justify-between gap-2.5 border-t border-[#F1F2F5] py-2.5 text-[13px]">
                      <span>
                        <strong className="block text-sm">{k.aciklama}</strong>
                        <span className={k.durum === "gecikti" ? "text-[#A3261C]" : "text-soluk"}>Vade {tarih(k.vade)}</span>
                      </span>
                      <span className="flex items-center gap-2.5">
                        <strong>{para(k.tutar, t.para_birimi)}</strong>
                        <span className={`tag ${cls}`}>{ad}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              {odenen < Number(t.son_fiyat) && (
                <button className="btn btn-s btn-sm self-start" type="button" onClick={() => yeniAc(t.id)}>
                  + Bu plana tahsilat ekle
                </button>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Ret */}
      <Pencere
        acik={!!ret}
        kapat={() => setRet(null)}
        baslik="Tahsilat reddedilsin mi?"
        aciklama={ret ? `${tahsilatNo(ret.tahsilat_no)} · ${ret.ad_soyad} · ${para(ret.tutar, ret.para_birimi)}. Reddedilen kayıt kaydedene bildirilir ve bakiyeye yansımaz.` : ""}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setRet(null)}>
              Vazgeç
            </button>
            <button className="btn btn-d" type="button" disabled={bekliyor} onClick={reddet}>
              Reddet
            </button>
          </>
        }
      >
        <label className="lbl" htmlFor="ret-neden">
          Ret nedeni <span className="req">*</span>
        </label>
        <textarea id="ret-neden" className="inp" value={neden} aria-invalid={retDenendi && !neden.trim()} onChange={(e) => setNeden(e.target.value)} placeholder="Örn. dekont tutarı kayıtla uyuşmuyor" />
        {retDenendi && !neden.trim() && <p className="errm">Ret nedeni zorunludur.</p>}
      </Pencere>

      {/* Detay */}
      <Cekmece
        acik={!!d}
        kapat={() => setSecili(null)}
        genislik={440}
        baslik={
          d ? (
            <>
              <span className={`tag ${TAHSILAT_DURUMU[d.durum]?.[1]} mb-1.5`}>{TAHSILAT_DURUMU[d.durum]?.[0]}</span>
              <span className="block">{tahsilatNo(d.tahsilat_no)}</span>
            </>
          ) : (
            ""
          )
        }
        aciklama="Tahsilat Detayı"
        altKisim={
          d && onaylayabilir(d) ? (
            <>
              <button className="btn btn-s" type="button" onClick={() => (setRet(d), setNeden(""), setRetDenendi(false))}>
                Reddet
              </button>
              <button className="btn btn-p" type="button" disabled={bekliyor} onClick={() => onayla(d)}>
                Onayla
              </button>
            </>
          ) : undefined
        }
      >
        {d && (
          <>
            <p className="h-baslik m-0 text-[30px] font-extrabold">{para(d.tutar, d.para_birimi)}</p>
            {d.para_birimi !== "TRY" && <p className="m-0 text-xs text-soluk">≈ {tl(Number(d.tl_karsiligi))}</p>}
            <dl className="kv">
              <div>
                <dt>Müşteri</dt>
                <dd>
                  <Link href={`/musteriler/${d.musteri_id}`}>{d.ad_soyad}</Link>
                </dd>
              </div>
              <div>
                <dt>Teklif</dt>
                <dd>
                  {teklifNo(d.teklif_no)}
                  {d.paket ? ` · ${d.paket}` : ""}
                </dd>
              </div>
              <div>
                <dt>Tür</dt>
                <dd>{d.tur}</dd>
              </div>
              <div>
                <dt>Yöntem</dt>
                <dd>{d.yontem}</dd>
              </div>
              <div>
                <dt>Tahsilat tarihi</dt>
                <dd>{tarih(d.tarih)}</dd>
              </div>
              <div>
                <dt>Makbuz / dekont</dt>
                <dd>{d.referans ?? "—"}</dd>
              </div>
              {d.teslim_alan && (
                <div>
                  <dt>Teslim alan</dt>
                  <dd>{d.teslim_alan}</dd>
                </div>
              )}
              <div>
                <dt>Kaydeden</dt>
                <dd>{d.kaydeden ?? "—"}</dd>
              </div>
              {d.aciklama && (
                <div>
                  <dt>Açıklama</dt>
                  <dd>{d.aciklama}</dd>
                </div>
              )}
            </dl>
            <div>
              <h3 className="m-0 mb-2.5 text-base font-semibold">Onay süreci</h3>
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-[13px]">
                <li className="flex gap-2.5">
                  <span className="mt-[5px] h-2 w-2 flex-none rounded-full bg-[#8A93A6]" />
                  <span>
                    Kayıt oluşturuldu
                    <span className="block text-xs text-soluk">
                      {d.kaydeden ?? "—"} · {tarihSaat(d.created_at)}
                    </span>
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className={`mt-[5px] h-2 w-2 flex-none rounded-full ${d.durum === "onaylandi" ? "bg-[#1F8A5B]" : d.durum === "reddedildi" ? "bg-hata" : "bg-[#C2610C]"}`} />
                  <span>
                    {d.durum === "onay_bekliyor" ? "Finans onayı bekleniyor" : d.durum === "onaylandi" ? "Onaylandı" : "Reddedildi"}
                    <span className="block text-xs text-soluk">
                      {d.onaylayan ? `${d.onaylayan} · ${d.onay_tarihi ? tarihSaat(d.onay_tarihi) : ""}` : d.olusturan_id === benimId ? "Başka bir yetkili onaylamalı" : "—"}
                    </span>
                    {d.ret_gerekcesi && <span className="mt-1 block text-xs text-[#A3261C]">Neden: {d.ret_gerekcesi}</span>}
                  </span>
                </li>
              </ol>
            </div>
          </>
        )}
      </Cekmece>

      {/* Yeni tahsilat */}
      <Cekmece
        acik={!!f}
        kapat={() => setForm(null)}
        genislik={520}
        baslik="Yeni Tahsilat Kaydı"
        aciklama="Kayıt finans onayından sonra müşteri bakiyesine yansır."
        form={{ onSubmit: kaydet }}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setForm(null)}>
              Vazgeç
            </button>
            <button className="btn btn-p" type="submit" disabled={bekliyor}>
              Onaya Gönder
            </button>
          </>
        }
      >
        {f && (
          <>
            <div>
              <label className="lbl" htmlFor="n-teklif">
                Müşteri ve teklif <span className="req">*</span>
              </label>
              <select id="n-teklif" className="inp" value={f.teklif_id} onChange={(e) => setForm({ ...f, teklif_id: e.target.value })}>
                {teklifler.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ad_soyad} · {teklifNo(t.teklif_no)} · {para(t.son_fiyat, t.para_birimi)}
                  </option>
                ))}
              </select>
              <p className="hint">
                Kalan bakiye: <strong className="text-metin">{para(kalan, secTeklif?.para_birimi)}</strong>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="lbl" htmlFor="n-tur">
                  Tür <span className="req">*</span>
                </label>
                <select id="n-tur" className="inp" value={f.tur} onChange={(e) => setForm({ ...f, tur: e.target.value })}>
                  <option>Ara ödeme</option>
                  <option>Kapora</option>
                  <option>Kalan ödeme</option>
                </select>
              </div>
              <div>
                <label className="lbl" htmlFor="n-tutar">
                  Tutar ({SIMGE[secTeklif?.para_birimi ?? "TRY"]}) <span className="req">*</span>
                </label>
                <input id="n-tutar" className="inp" inputMode="numeric" value={f.tutar} aria-invalid={denendi && fh.tutar} onChange={(e) => setForm({ ...f, tutar: e.target.value })} />
                {denendi && fh.tutar && <p className="errm">{!tutar ? "Tutar girin." : `Tutar kalan bakiyeyi (${para(kalan, secTeklif?.para_birimi)}) aşamaz.`}</p>}
              </div>
            </div>
            <fieldset className="m-0 border-0 p-0">
              <legend className="lbl">
                Ödeme yöntemi <span className="req">*</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {TAHSILAT_YONTEMLERI.map((y) => (
                  <label key={y} className="flex cursor-pointer items-center gap-2 rounded-[10px] border px-3.5 py-2.5 text-sm font-semibold" style={{ borderColor: f.yontem === y ? "#0F1E3D" : "#D5DAE3", background: f.yontem === y ? "#F8F9FB" : "#fff" }}>
                    <input type="radio" name="yontem" className="h-4 w-4 accent-lacivert-900" checked={f.yontem === y} onChange={() => setForm({ ...f, yontem: y })} />
                    {y}
                  </label>
                ))}
              </div>
            </fieldset>
            {nakit && (
              <div className="flex flex-col gap-3.5 rounded-xl border border-[#F5D2AE] bg-[#FFFBF5] p-3.5">
                <p className="m-0 text-[13px] leading-normal text-[#6E3507]">
                  <strong>Nakit tahsilat:</strong> makbuz numarası ve teslim alan kişi zorunludur. Kayıt, kasa sayımıyla birlikte finans tarafından onaylanır.
                </p>
                <div>
                  <label className="lbl" htmlFor="n-teslim">
                    Teslim alan <span className="req">*</span>
                  </label>
                  <select id="n-teslim" className="inp" value={f.teslim_alan} onChange={(e) => setForm({ ...f, teslim_alan: e.target.value })}>
                    {personel.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.ad_soyad}
                        {p.id === benimId ? " (siz)" : ""}
                      </option>
                    ))}
                    {!personel.some((p) => p.id === benimId) && <option value={benimId}>{benimAdim}</option>}
                  </select>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="lbl" htmlFor="n-tarih">
                  Tahsilat tarihi <span className="req">*</span>
                </label>
                <input id="n-tarih" className="inp" type="date" max={bugun} value={f.tarih} aria-invalid={denendi && fh.tarih} onChange={(e) => setForm({ ...f, tarih: e.target.value })} />
                {denendi && fh.tarih && <p className="errm">İleri bir tarih seçilemez.</p>}
              </div>
              <div>
                <label className="lbl" htmlFor="n-ref">
                  {refEtiket} <span className="req">*</span>
                </label>
                <input id="n-ref" className="inp" value={f.referans} aria-invalid={denendi && fh.referans} onChange={(e) => setForm({ ...f, referans: e.target.value })} />
                {denendi && fh.referans && <p className="errm">Bu alan zorunludur.</p>}
              </div>
            </div>
            <div>
              <label className="lbl" htmlFor="n-ack">
                Açıklama
              </label>
              <textarea id="n-ack" className="inp" value={f.aciklama} onChange={(e) => setForm({ ...f, aciklama: e.target.value })} />
            </div>
            {hata && (
              <p role="alert" className="errm m-0">
                {hata}
              </p>
            )}
          </>
        )}
      </Cekmece>
      {bilgi.bilesen}
    </>
  );
}
