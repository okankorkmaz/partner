"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileText, Plus, Search } from "lucide-react";
import { DAHIL_HIZMETLER, ODEME_SECENEKLERI, PAKETLER, TEKLIF_DURUMU, tarih, tarihSaat, teklifNo, tl } from "@/lib/etiketler";
import { teklifDurum, teklifKaydet, type TeklifGirdisi } from "@/lib/eylemler/teklif";
import { csvIndir } from "@/lib/csv";
import { BosDurum, Kpi, SayfaBasligi } from "@/components/ui";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { TeklifSekmeleri } from "./Sekmeler";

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
};
export type Surum = { versiyon: number; ozet: string; created_at: string; kim: string };

const SAYFA = 20;
const gunEkle = (gun: string, n: number) => {
  const d = new Date(`${gun}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const sayiOku = (s: string) => Number(String(s).replace(/[₺\s.]/g, "").replace(",", ".")) || 0;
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
    const [p, f] = PAKETLER[1];
    setDenendi(false);
    setHata("");
    setSecili(null);
    setForm({ musteri_id: "", paket: p, normal: String(f), indirim: "0", dahil: DAHIL_HIZMETLER.slice(0, 3), odeme: ODEME_SECENEKLERI.slice(0, 2), gecerlilik: gunEkle(bugun, gecerlilikGun), notlar: "" });
  };
  const duzenleAc = (r: TeklifSatiri) => {
    setDenendi(false);
    setHata("");
    setForm({
      id: r.id,
      musteri_id: r.musteri_id,
      paket: r.paket,
      normal: String(Number(r.normal_fiyat)),
      indirim: String(Number(r.indirim)),
      dahil: (r.dahil_hizmetler ?? "").split(", ").filter(Boolean),
      odeme: (r.odeme_secenekleri ?? "").split(" · ").filter(Boolean),
      gecerlilik: r.gecerlilik ?? gunEkle(bugun, gecerlilikGun),
      notlar: r.notlar ?? "",
    });
  };

  const f = form;
  const normal = f ? sayiOku(f.normal) : 0;
  const indirim = f ? sayiOku(f.indirim) : 0;
  const son = normal - indirim;
  const oran = normal ? (indirim / normal) * 100 : 0;
  const onayGerekir = oran > esik && !yonetici;
  const formHata = f
    ? {
        musteri: !f.id && !f.musteri_id,
        normal: normal <= 0,
        indirim: indirim < 0 || indirim >= normal,
        odeme: f.odeme.length === 0,
        gecerlilik: !f.gecerlilik || f.gecerlilik <= bugun,
      }
    : {};
  const duzenlenen = f?.id ? satirlar.find((r) => r.id === f.id) : null;

  const kaydet = (taslak: boolean) => {
    if (!f) return;
    const h = { ...formHata, odeme: taslak ? false : formHata.odeme };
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
      ["Teklif", "Sürüm", "Müşteri", "Paket", "Normal fiyat", "İndirim", "Son fiyat", "Geçerlilik", "Durum", "Hazırlayan"],
      ...gorunen.map((r) => [teklifNo(r.teklif_no), r.versiyon, r.ad_soyad, r.paket, r.normal_fiyat, r.indirim, r.son_fiyat, r.gecerlilik ? tarih(r.gecerlilik) : "", TEKLIF_DURUMU[r.durum]?.[0], r.hazirlayan]),
    ]);

  return (
    <>
      <SayfaBasligi baslik="Teklifler ve Ödemeler" aciklama="Müşterilere sunulan paket teklifleri, sürümleri ve geçerlilik tarihleri." konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Teklifler ve Ödemeler" }]}>
        <button className="btn btn-s" type="button" onClick={disaAktar}>
          <Download />
          Dışa Aktar
        </button>
        <button className="btn btn-p" type="button" onClick={yeniAc}>
          <Plus />
          Yeni Teklif
        </button>
      </SayfaBasligi>
      <TeklifSekmeleri aktif="teklif" onay={onayBekleyen} />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3.5">
        <Kpi baslik="Açık teklif" deger={acik.length} alt="sunuldu, yanıt bekleniyor" />
        <Kpi baslik="Açık teklif toplamı" deger={tl(acik.reduce((t, r) => t + Number(r.son_fiyat), 0))} alt="son fiyat üzerinden" />
        <Kpi baslik="Kabul oranı · bu ay" deger={buAy.length ? `%${Math.round((buAyKabul / buAy.length) * 100)}` : "—"} alt={`${buAy.length} tekliften ${buAyKabul} kabul`} />
        <Kpi baslik="7 gün içinde süresi dolacak" deger={acik.filter(yakinda).length} degerSinif="text-[#9A4A0B]" alt="yenilenmesi gerekebilir" />
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
          <div className="relative max-w-[340px] flex-[1_1_240px]">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-soluk" />
            <input className="inp pl-9" aria-label="Tekliflerde ara" placeholder="Müşteri veya teklif no" value={q} onChange={(e) => (setQ(e.target.value), setSayfa(1))} />
          </div>
          <select className="inp w-auto min-w-[170px]" aria-label="Durum" value={durum} onChange={(e) => (setDurum(e.target.value), setSayfa(1))}>
            <option value="">Tüm durumlar</option>
            {Object.entries(TEKLIF_DURUMU).map(([k, [ad]]) => (
              <option key={k} value={k}>
                {ad}
              </option>
            ))}
          </select>
          <select className="inp w-auto min-w-[170px]" aria-label="Paket" value={paket} onChange={(e) => (setPaket(e.target.value), setSayfa(1))}>
            <option value="">Tüm paketler</option>
            <option>FUE</option>
            <option>DHI</option>
            <option>Sakal / Kaş</option>
          </select>
          {kisiler.length > 1 && (
            <select className="inp w-auto min-w-[180px]" aria-label="Hazırlayan" value={kisi} onChange={(e) => (setKisi(e.target.value), setSayfa(1))}>
              <option value="">Tüm hazırlayanlar</option>
              {kisiler.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          )}
        </div>
        {gorunen.length === 0 ? (
          <BosDurum
            baslik={satirlar.length ? "Eşleşen teklif yok" : "Henüz teklif yok"}
            aciklama={satirlar.length ? "Filtreleri değiştirin veya yeni teklif oluşturun." : "Açık satış süreci olan bir müşteri için ilk teklifi oluşturun."}
            ikon={<FileText className="h-[26px] w-[26px]" />}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>Teklif</th>
                    <th>Müşteri</th>
                    <th>Paket / hizmet</th>
                    <th className="num">Normal fiyat</th>
                    <th className="num">İndirim</th>
                    <th className="num">Son fiyat</th>
                    <th>Geçerlilik</th>
                    <th>Durum</th>
                    <th>Hazırlayan</th>
                  </tr>
                </thead>
                <tbody>
                  {sayfadakiler.map((r) => {
                    const [ad, cls] = TEKLIF_DURUMU[r.durum] ?? [r.durum, "t-gray"];
                    return (
                      <tr key={r.id}>
                        <td>
                          <button type="button" className="font-semibold text-metin" onClick={() => setSecili(r.id)}>
                            {teklifNo(r.teklif_no)}
                          </button>
                          <div className="text-xs text-soluk">sürüm {r.versiyon}</div>
                        </td>
                        <td>
                          <Link href={`/musteriler/${r.musteri_id}`} className="font-semibold text-metin no-underline">
                            {r.ad_soyad}
                          </Link>
                        </td>
                        <td>{r.paket}</td>
                        <td className="num text-soluk">{tl(Number(r.normal_fiyat))}</td>
                        <td className="num text-[#166A45]">{Number(r.indirim) ? "−" + tl(Number(r.indirim)) : "—"}</td>
                        <td className="num font-bold">{tl(Number(r.son_fiyat))}</td>
                        <td className={yakinda(r) ? "font-bold text-[#9A4A0B]" : ""}>{r.gecerlilik ? tarih(r.gecerlilik) : "—"}</td>
                        <td>
                          <span className={`tag ${cls}`}>{ad}</span>
                        </td>
                        <td>{r.hazirlayan ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-soluk">
              <span>{gorunen.length} teklif gösteriliyor</span>
              {sayfaSayisi > 1 && (
                <nav aria-label="Sayfalama" className="flex gap-1">
                  <button className="btn btn-s btn-sm" type="button" disabled={sayfa === 1} onClick={() => setSayfa(sayfa - 1)}>
                    Önceki
                  </button>
                  {Array.from({ length: sayfaSayisi }, (_, i) => i + 1).map((n) => (
                    <button key={n} className={`btn btn-sm ${n === sayfa ? "btn-p" : "btn-t"}`} type="button" aria-current={n === sayfa ? "page" : undefined} onClick={() => setSayfa(n)}>
                      {n}
                    </button>
                  ))}
                  <button className="btn btn-s btn-sm" type="button" disabled={sayfa === sayfaSayisi} onClick={() => setSayfa(sayfa + 1)}>
                    Sonraki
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
              <span className={`tag ${TEKLIF_DURUMU[d.durum]?.[1]} mb-1.5`}>{TEKLIF_DURUMU[d.durum]?.[0]}</span>
              <span className="block">
                {teklifNo(d.teklif_no)} · {d.ad_soyad}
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
                Reddedildi
              </button>
              <button className="btn btn-s" type="button" onClick={() => duzenleAc(d)}>
                Düzenle
              </button>
              {d.durum === "onay_bekliyor" ? (
                yonetici && (
                  <button className="btn btn-p" type="button" disabled={bekliyor} onClick={() => durumYap(d.id, "onayla")}>
                    İndirimi Onayla
                  </button>
                )
              ) : d.durum === "sunuldu" ? (
                <button className="btn btn-p" type="button" onClick={() => setKabul({ id: d.id, plan: (d.odeme_secenekleri ?? "").includes("taksit") ? "taksit" : (d.odeme_secenekleri ?? "").includes("Kapora") ? "kapora" : "pesin" })}>
                  Kabul Edildi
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
                <p className="m-0 text-xs text-[#C8D0E0]">Son fiyat</p>
                <p className="h-baslik m-0 mt-1 text-[30px] font-extrabold text-[#E2CFA6]">{tl(Number(d.son_fiyat))}</p>
              </div>
              {Number(d.indirim) > 0 && (
                <div className="text-right text-[13px] text-[#C8D0E0]">
                  <span className="line-through">{tl(Number(d.normal_fiyat))}</span>
                  <br />
                  İndirim {tl(Number(d.indirim))}
                </div>
              )}
            </div>
            {d.durum === "onay_bekliyor" && (
              <div className="uyari uyari-y">
                <strong>%{esik} üzeri indirim yönetici onayı bekliyor.</strong> Onaylanana kadar müşteriye sunulamaz.
              </div>
            )}
            <dl className="kv">
              <div>
                <dt>Paket / hizmet</dt>
                <dd>{d.paket}</dd>
              </div>
              <div>
                <dt>Dahil hizmetler</dt>
                <dd>{d.dahil_hizmetler || "—"}</dd>
              </div>
              <div>
                <dt>Ödeme seçenekleri</dt>
                <dd>{d.odeme_secenekleri || "—"}</dd>
              </div>
              <div>
                <dt>Geçerlilik tarihi</dt>
                <dd>{d.gecerlilik ? tarih(d.gecerlilik) : "—"}</dd>
              </div>
              {d.notlar && (
                <div>
                  <dt>Not</dt>
                  <dd>{d.notlar}</dd>
                </div>
              )}
            </dl>
            <div>
              <h3 className="m-0 mb-2.5 text-base font-semibold">Sürüm geçmişi</h3>
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
                {(surumler[d.id] ?? []).map((s) => (
                  <li key={s.versiyon} className={`rounded-xl border border-cizgi px-3.5 py-3 ${s.versiyon === d.versiyon ? "bg-[#FFFCF5]" : "bg-white"}`}>
                    <div className="flex justify-between gap-2 text-[13px]">
                      <strong>
                        Sürüm {s.versiyon}
                        {s.versiyon === d.versiyon ? " · güncel" : ""}
                      </strong>
                      <span className="text-soluk">
                        {tarihSaat(s.created_at)}
                        {s.kim ? ` · ${s.kim}` : ""}
                      </span>
                    </div>
                    <p className="m-0 mt-1.5 text-[13px] leading-normal text-ikincil">{s.ozet}</p>
                  </li>
                ))}
              </ol>
              <p className="hint">Sunulmuş teklif değiştirildiğinde yeni sürüm oluşur; eski sürümler silinmez.</p>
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
        aciklama={f?.id ? (duzenlenen?.durum === "taslak" ? "Taslak üzerinde değişiklik yapılıyor." : "Sunulmuş teklifte değişiklik yeni sürüm olarak kaydedilir.") : "Teklif müşterinin açık satış sürecine bağlanır."}
        form={{ onSubmit: (e) => (e.preventDefault(), kaydet(false)) }}
        altKisim={
          <>
            <button className="btn btn-s" type="button" disabled={bekliyor} onClick={() => kaydet(true)}>
              Taslak Kaydet
            </button>
            <button className="btn btn-p" type="submit" disabled={bekliyor}>
              {f?.id && duzenlenen?.durum !== "taslak" ? "Yeni Sürümü Kaydet" : "Kaydet ve Sun"}
            </button>
          </>
        }
      >
        {f && (
          <>
            <div>
              <label className="lbl" htmlFor="t-musteri">
                Müşteri <span className="req">*</span>
              </label>
              {f.id ? (
                <input id="t-musteri" className="inp" disabled value={duzenlenen?.ad_soyad ?? ""} />
              ) : (
                <select id="t-musteri" className="inp" value={f.musteri_id} aria-invalid={denendi && formHata.musteri} onChange={(e) => setForm({ ...f, musteri_id: e.target.value })}>
                  <option value="">Müşteri seçin</option>
                  {musteriler.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.ad}
                    </option>
                  ))}
                </select>
              )}
              {denendi && formHata.musteri && <p className="errm">Müşteri seçin.</p>}
              {!f.id && musteriler.length === 0 && <p className="hint">Açık satış süreci olan müşteri yok. Önce müşteri kartından satış süreci başlatın.</p>}
            </div>
            <div>
              <label className="lbl" htmlFor="t-paket">
                Paket / hizmet <span className="req">*</span>
              </label>
              <select
                id="t-paket"
                className="inp"
                value={f.paket}
                onChange={(e) => {
                  const p = PAKETLER.find((x) => x[0] === e.target.value);
                  setForm({ ...f, paket: e.target.value, normal: p ? String(p[1]) : f.normal });
                }}
              >
                {!PAKETLER.some((p) => p[0] === f.paket) && <option value={f.paket}>{f.paket}</option>}
                {PAKETLER.map(([p, fiyat]) => (
                  <option key={p} value={p}>
                    {p} · {tl(fiyat)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="lbl" htmlFor="t-normal">
                  Normal fiyat (₺) <span className="req">*</span>
                </label>
                <input id="t-normal" className="inp" inputMode="numeric" value={f.normal} aria-invalid={denendi && formHata.normal} onChange={(e) => setForm({ ...f, normal: e.target.value })} />
              </div>
              <div>
                <label className="lbl" htmlFor="t-indirim">
                  İndirim (₺)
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
            {denendi && (formHata.normal || formHata.indirim) && <p className="errm -mt-3">{formHata.normal ? "Normal fiyat girin." : "İndirim normal fiyattan küçük olmalıdır."}</p>}
            <div className="flex items-center justify-between rounded-xl border border-cizgi bg-[#F8F9FB] px-4 py-3.5">
              <span className="text-sm text-ikincil">
                Son fiyat <span className="text-xs">(%{oran.toFixed(1).replace(".", ",")} indirim)</span>
              </span>
              <strong className="h-baslik text-[22px] font-extrabold">{tl(Math.max(son, 0))}</strong>
            </div>
            {onayGerekir && (
              <div role="alert" className="uyari uyari-y">
                <strong>%{esik} üzeri indirim yönetici onayı gerektirir.</strong> Teklif “Onay Bekliyor” olarak kaydedilir ve müşteriye sunulamaz.
              </div>
            )}
            <fieldset className="m-0 border-0 p-0">
              <legend className="lbl">Dahil hizmetler</legend>
              <div className="grid grid-cols-2 gap-x-3.5 gap-y-2 text-sm">
                {DAHIL_HIZMETLER.map((h) => (
                  <label key={h} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-[17px] w-[17px] accent-lacivert-900"
                      checked={f.dahil.includes(h)}
                      onChange={(e) => setForm({ ...f, dahil: e.target.checked ? [...f.dahil, h] : f.dahil.filter((x) => x !== h) })}
                    />
                    {h}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="m-0 border-0 p-0">
              <legend className="lbl">
                Ödeme seçenekleri <span className="req">*</span>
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
                    {h}
                  </label>
                ))}
              </div>
              {denendi && formHata.odeme && <p className="errm">En az bir ödeme seçeneği seçin.</p>}
            </fieldset>
            <div>
              <label className="lbl" htmlFor="t-gec">
                Geçerlilik tarihi <span className="req">*</span>
              </label>
              <input id="t-gec" className="inp" type="date" min={gunEkle(bugun, 1)} value={f.gecerlilik} aria-invalid={denendi && formHata.gecerlilik} onChange={(e) => setForm({ ...f, gecerlilik: e.target.value })} />
              {denendi && formHata.gecerlilik && <p className="errm">Geçerlilik tarihi bugünden sonra olmalıdır.</p>}
            </div>
            <div>
              <label className="lbl" htmlFor="t-not">
                Not
              </label>
              <textarea id="t-not" className="inp" placeholder="Müşteriye özel açıklama" value={f.notlar} onChange={(e) => setForm({ ...f, notlar: e.target.value })} />
            </div>
            {hata && (
              <p role="alert" className="errm m-0">
                {hata}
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
              Vazgeç
            </button>
            <button className="btn btn-p" type="button" disabled={bekliyor} onClick={() => kabul && durumYap(kabul.id, "kabul", kabul.plan)}>
              Kabul Et
            </button>
          </>
        }
      >
        {kabul && (
          <fieldset className="m-0 border-0 p-0">
            <legend className="lbl">Ödeme planı</legend>
            <div className="flex flex-col gap-2 text-sm">
              {[
                ["pesin", "Peşin", "Tek ödeme, vade bugün"],
                ["kapora", "Kapora + kalan işlem günü", "%20 kapora bugün, kalan 14 gün içinde"],
                ["taksit", "3 taksit", "%20 kapora, kalan 3 aylık taksit"],
              ].map(([k, ad, ack]) => (
                <label key={k} className="flex items-start gap-2.5 rounded-[10px] border border-cizgi px-3.5 py-2.5" style={kabul.plan === k ? { borderColor: "#0F1E3D", background: "#F8F9FB" } : undefined}>
                  <input type="radio" name="plan" className="mt-0.5 h-4 w-4 accent-lacivert-900" checked={kabul.plan === k} onChange={() => setKabul({ ...kabul, plan: k })} />
                  <span>
                    <strong className="block">{ad}</strong>
                    <span className="text-xs text-soluk">{ack}</span>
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
