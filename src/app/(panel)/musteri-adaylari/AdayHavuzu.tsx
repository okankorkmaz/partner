"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Lock, RefreshCw, X } from "lucide-react";
import { musteriAta, musteriSahiplen } from "@/lib/eylemler/musteri";
import { adayNo, asamaSinifi, KAYNAK_ADI, musteriNo, tarihSaat, telefonBicim } from "@/lib/etiketler";
import { Pencere } from "@/components/pencere";
import { BosDurum } from "@/components/ui";
import { cevir, yerel } from "@/lib/i18n";
import { KATEGORILER, KATEGORI_ADI, KATEGORI_KISA, kategoriGecerli } from "@/lib/estetik";

export type Aday = {
  id: string;
  musteri_no: number;
  ad_maskeli: string;
  telefon_maskeli: string;
  is_ortagi: string | null;
  kaynak: string;
  form_tamamlandi: boolean;
  talep: string | null;
  sehir: string | null;
  created_at: string;
  /** Eski kurulumda gelmeyebilir (saç ekimi sayılır) */
  kategori?: string;
};
export type HavuzOzeti = {
  havuzda: number;
  uzun_bekleyen: number;
  iletisim_bekleyen: number;
  bugun_sahiplenme: number;
  gunluk_sinir: number;
  ort_sahiplenme_dk: number | null;
} | null;
export type Sahiplenilen = {
  id: string;
  musteri_no: number;
  ad_soyad: string;
  telefon: string;
  is_ortagi_adi: string | null;
  sorumlu_adi: string | null;
  sahiplenme_tarihi: string;
  ilk_iletisim_tarihi: string | null;
  iletisim_son_tarih: string | null;
  asama_adi: string | null;
  asama_sira: number | null;
};

function bekleme(iso: string, simdi: number) {
  const dk = Math.max(0, Math.round((simdi - new Date(iso).getTime()) / 60000));
  if (dk < 60) return `${dk} dk`;
  const sa = Math.floor(dk / 60);
  if (sa < 24) return `${sa} sa`;
  return `${Math.floor(sa / 24)} gün ${sa % 24} sa`;
}
function sureMetni(dk: number | null | undefined) {
  if (dk == null) return "—";
  if (dk < 60) return `${dk} dk`;
  const sa = Math.floor(dk / 60);
  if (sa < 24) return `${sa} sa ${dk % 60} dk`;
  return `${Math.floor(sa / 24)} gün ${sa % 24} sa`;
}

export function AdayHavuzu({
  havuz,
  ozet,
  sahiplenilen,
  yonetici,
  satiscilar,
  ilkSekme,
  simdi,
}: {
  havuz: Aday[];
  ozet: HavuzOzeti;
  sahiplenilen: Sahiplenilen[];
  yonetici: boolean;
  satiscilar: { id: string; ad_soyad: string }[];
  ilkSekme: "havuz" | "benim";
  simdi: number;
}) {
  const router = useRouter();
  const [sekme, setSekme] = useState(ilkSekme);
  const [ortak, setOrtak] = useState("");
  const [form, setForm] = useState("");
  const [kategori, setKategori] = useState("");
  const [donem, setDonem] = useState("30");
  const [detay, setDetay] = useState<Aday | null>(null);
  const [onay, setOnay] = useState<Aday | null>(null);
  const [cakisma, setCakisma] = useState<string | null>(null);
  const [hata, setHata] = useState("");
  const [atanan, setAtanan] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [bekliyor, baslat] = useTransition();

  // Liste canlı güncellenir: 30 sn'de bir sunucudan yenile.
  useEffect(() => {
    const z = setInterval(() => router.refresh(), 30000);
    return () => clearInterval(z);
  }, [router]);
  useEffect(() => {
    if (!bilgi) return;
    const z = setTimeout(() => setBilgi(""), 4500);
    return () => clearTimeout(z);
  }, [bilgi]);

  const ortaklar = useMemo(() => [...new Set(havuz.map((h) => h.is_ortagi).filter(Boolean))] as string[], [havuz]);
  const liste = havuz
    .filter((h) => !ortak || (ortak === "-" ? !h.is_ortagi : h.is_ortagi === ortak))
    .filter((h) => !form || (form === "tam") === h.form_tamamlandi)
    .filter((h) => !kategori || (h.kategori ?? "sac") === kategori)
    .filter((h) => donem === "tum" || simdi - new Date(h.created_at).getTime() <= Number(donem) * 86400_000)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  const sinir = ozet?.gunluk_sinir ?? 10;
  const bugun = ozet?.bugun_sahiplenme ?? 0;
  const sinirDoldu = !yonetici && bugun >= sinir;

  const sahiplen = (a: Aday) =>
    baslat(async () => {
      setHata("");
      const s = await musteriSahiplen(a.id);
      if ("hata" in s) {
        setHata(s.hata);
        return;
      }
      if (s.veri?.durum === "alinmis") {
        setCakisma(s.veri.sahip ?? "başka bir satış yöneticisi");
        return;
      }
      setOnay(null);
      setBilgi(`${s.veri?.ad ?? "Aday"} size atandı. İletişim bilgileri açıldı.`);
    });
  const ata = (a: Aday) =>
    baslat(async () => {
      setHata("");
      if (!atanan) {
        setHata("Satış yöneticisi seçin.");
        return;
      }
      const s = await musteriAta(a.id, atanan);
      if ("hata" in s) setHata(s.hata);
      else {
        setOnay(null);
        setBilgi(`Aday ${satiscilar.find((x) => x.id === atanan)?.ad_soyad ?? ""} adlı satış yöneticisine atandı.`);
      }
    });
  const islemAc = (a: Aday) => {
    setDetay(null);
    setCakisma(null);
    setHata("");
    setAtanan("");
    setOnay(a);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-baslik m-0 mb-1.5 text-2xl font-extrabold sm:text-[28px]">{cevir("Hasta Adayları")}</h1>
          <p className="m-0 text-sm text-soluk">
            {cevir("Henüz sahiplenilmemiş adaylar ortak havuzda bekler. {0}", yonetici ? "Adayları satış yöneticilerine atayabilirsiniz." : "Sahiplendiğinizde iletişim bilgileri açılır.")}
          </p>
        </div>
        {!yonetici && (
          <span className={`rounded-full border px-3.5 py-2 text-[13px] ${sinirDoldu ? "border-[#F5D2AE] bg-[#FDEEDF] text-[#6E3507]" : "border-cizgi bg-white text-ikincil"}`}>
            {cevir("Bugünkü sahiplenme:")}{" "}
            <strong className="text-metin">
              {bugun} / {sinir}
            </strong>
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi baslik="Havuzda bekleyen" deger={ozet?.havuzda ?? havuz.length} />
        <Kpi baslik="24 saatten uzun bekleyen" deger={ozet?.uzun_bekleyen ?? 0} uyari={(ozet?.uzun_bekleyen ?? 0) > 0} />
        <Kpi baslik={yonetici ? "Son 7 günde sahiplenilen" : "Sahiplendiklerim · ilk iletişim bekliyor"} deger={yonetici ? sahiplenilen.length : (ozet?.iletisim_bekleyen ?? 0)} />
        <Kpi baslik="Ortalama sahiplenme süresi" deger={sureMetni(ozet?.ort_sahiplenme_dk)} />
      </div>

      <div role="tablist" aria-label={cevir("Aday listeleri")} className="flex border-b border-cizgi">
        <button className="tab" role="tab" type="button" aria-selected={sekme === "havuz"} onClick={() => setSekme("havuz")}>
          {cevir("Ortak Havuz ")}<span className="rounded-full bg-altin-500 px-2 py-0.5 text-xs text-lacivert-900">{havuz.length}</span>
        </button>
        <button className="tab" role="tab" type="button" aria-selected={sekme === "benim"} onClick={() => setSekme("benim")}>
          {cevir(yonetici ? "Son Sahiplenilenler" : "Sahiplendiklerim")} <span className="rounded-full bg-[#EEF0F4] px-2 py-0.5 text-xs text-ikincil">{sahiplenilen.length}</span>
        </button>
      </div>

      <section className="card overflow-hidden">
        {sekme === "havuz" && (
          <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
            <label className="sr-only-tr" htmlFor="pi">
              {cevir("İş ortağı")}
            </label>
            <select id="pi" className="inp w-auto min-w-[170px] flex-[1_1_170px] sm:flex-none" value={ortak} onChange={(e) => setOrtak(e.target.value)}>
              <option value="">{cevir("Tüm iş ortakları")}</option>
              <option value="-">{cevir("İş ortağı olmayanlar")}</option>
              {ortaklar.map((o) => (
                <option key={o}>{cevir(o)}</option>
              ))}
            </select>
            <label className="sr-only-tr" htmlFor="pf">
              {cevir("Form durumu")}
            </label>
            <select id="pf" className="inp w-auto min-w-[170px] flex-[1_1_170px] sm:flex-none" value={form} onChange={(e) => setForm(e.target.value)}>
              <option value="">{cevir("Tüm form durumları")}</option>
              <option value="tam">{cevir("Tamamlandı")}</option>
              <option value="eksik">{cevir("Eksik")}</option>
            </select>
            <label className="sr-only-tr" htmlFor="pk">
              {cevir("Hizmet kategorisi")}
            </label>
            <select id="pk" className="inp w-auto min-w-[170px] flex-[1_1_170px] sm:flex-none" value={kategori} onChange={(e) => setKategori(e.target.value)}>
              <option value="">{cevir("Tüm kategoriler")}</option>
              {KATEGORILER.map((k) => (
                <option key={k} value={k}>
                  {cevir(KATEGORI_ADI[k])}
                </option>
              ))}
            </select>
            <label className="sr-only-tr" htmlFor="pd">
              {cevir("Başvuru tarihi")}
            </label>
            <select id="pd" className="inp w-auto min-w-[140px] flex-[1_1_140px] sm:flex-none" value={donem} onChange={(e) => setDonem(e.target.value)}>
              <option value="1">{cevir("Bugün")}</option>
              <option value="7">{cevir("Son 7 gün")}</option>
              <option value="30">{cevir("Son 30 gün")}</option>
              <option value="tum">{cevir("Tümü")}</option>
            </select>
            <span className="flex-1" />
            <span className="flex items-center gap-1.5 text-xs text-soluk">
              <RefreshCw className="h-3.5 w-3.5" />
              {cevir("Liste canlı güncellenir")}
            </span>
          </div>
        )}

        {sekme === "havuz" &&
          (liste.length === 0 ? (
            <BosDurum baslik="Havuzda bekleyen aday yok" aciklama="Yeni başvurular geldiğinde burada ve bildirim merkezinde görünür." />
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="tb">
                  <thead>
                    <tr>
                      <th>{cevir("Aday")}</th>
                      <th>{cevir("Telefon")}</th>
                      <th>{cevir("Kategori")}</th>
                      <th>{cevir("İş ortağı")}</th>
                      <th>{cevir("Başvuru tarihi")}</th>
                      <th>{cevir("Bekleme")}</th>
                      <th>{cevir("Form durumu")}</th>
                      <th>{cevir("İşlem")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liste.map((r) => {
                      const uzun = simdi - new Date(r.created_at).getTime() >= 86400_000;
                      return (
                        <tr key={r.id}>
                          <td>
                            <button type="button" className="cursor-pointer border-0 bg-transparent p-0 text-left text-sm font-semibold text-baglanti underline" onClick={() => setDetay(r)}>
                              {cevir(r.ad_maskeli)}
                            </button>
                            <div className="text-xs text-soluk">{cevir(adayNo(r.musteri_no))}</div>
                          </td>
                          <td>
                            <span className="inline-flex items-center gap-1.5 tabular-nums text-soluk">
                              <Lock className="h-3.5 w-3.5" />
                              {cevir(r.telefon_maskeli)}
                            </span>
                          </td>
                          <td>
                            <span className={`tag ${(r.kategori ?? "sac") === "sac" ? "t-gray" : "t-blue"}`}>{cevir(KATEGORI_KISA[kategoriGecerli(r.kategori) ? r.kategori : "sac"])}</span>
                          </td>
                          <td>{cevir(r.is_ortagi) ?? <span className="text-silik">{cevir(KAYNAK_ADI[r.kaynak] ?? "—")}</span>}</td>
                          <td>{cevir(tarihSaat(r.created_at))}</td>
                          <td className={uzun ? "font-bold text-[#9A4A0B]" : ""}>{cevir(bekleme(r.created_at, simdi))}</td>
                          <td>
                            <span className={`tag ${r.form_tamamlandi ? "t-green" : "t-orange"}`}>{cevir(r.form_tamamlandi ? "Tamamlandı" : "Eksik")}</span>
                          </td>
                          <td>
                            <button className={`btn btn-sm ${yonetici ? "btn-s" : "btn-g"}`} type="button" onClick={() => islemAc(r)} disabled={sinirDoldu}>
                              {cevir(yonetici ? "Ata" : "Sahiplen")}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-3 md:hidden">
                {liste.map((r) => (
                  <li key={r.id} className="rounded-[14px] border border-cizgi bg-white p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" className="border-0 bg-transparent p-0 text-left" onClick={() => setDetay(r)}>
                        <span className="block text-[15px] font-bold text-metin">{cevir(r.ad_maskeli)}</span>
                        <span className="mt-0.5 block text-[13px] text-soluk">{cevir(r.telefon_maskeli)}</span>
                      </button>
                      <span className={`tag ${r.form_tamamlandi ? "t-green" : "t-orange"}`}>{cevir(r.form_tamamlandi ? "Tamamlandı" : "Eksik")}</span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-soluk">
                      <span>
                        {cevir(KATEGORI_KISA[kategoriGecerli(r.kategori) ? r.kategori : "sac"])} · {cevir(r.is_ortagi ?? KAYNAK_ADI[r.kaynak])} · {cevir(bekleme(r.created_at, simdi))}
                      </span>
                      <button className={`btn btn-sm ${yonetici ? "btn-s" : "btn-g"}`} type="button" onClick={() => islemAc(r)} disabled={sinirDoldu}>
                        {cevir(yonetici ? "Ata" : "Sahiplen")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ))}

        {sekme === "benim" &&
          (sahiplenilen.length === 0 ? (
            <BosDurum baslik={yonetici ? "Son 7 günde sahiplenilen aday yok" : "Henüz aday sahiplenmediniz"} aciklama={yonetici ? undefined : "Ortak havuzdan bir aday seçip sahiplenin."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Ad Soyad")}</th>
                    <th>{cevir("Telefon")}</th>
                    <th>{cevir("İş ortağı")}</th>
                    {yonetici && <th>{cevir("Sahiplenen")}</th>}
                    <th>{cevir("Sahiplenme")}</th>
                    <th>{cevir("İlk iletişim")}</th>
                    <th>{cevir("Satış aşaması")}</th>
                    <th>{cevir("İşlem")}</th>
                  </tr>
                </thead>
                <tbody>
                  {sahiplenilen.map((r) => {
                    const sahip = new Date(r.sahiplenme_tarihi).getTime();
                    const yeni = simdi - sahip < 15 * 60000;
                    let ilk: [string, string];
                    if (r.ilk_iletisim_tarihi) {
                      const dk = Math.max(0, Math.round((new Date(r.ilk_iletisim_tarihi).getTime() - sahip) / 60000));
                      ilk = [`Kuruldu · ${sureMetni(dk)}`, "text-[#166A45]"];
                    } else if (r.iletisim_son_tarih) {
                      const kalan = Math.max(0, Math.round((new Date(r.iletisim_son_tarih).getTime() - simdi) / 3600000));
                      ilk = [`Bekliyor · ${kalan} sa kaldı`, "text-[#9A4A0B]"];
                    } else ilk = ["—", "text-silik"];
                    return (
                      <tr key={r.id} className={yeni ? "bg-[#FFFBF3]" : ""}>
                        <td>
                          <span className="font-semibold">{cevir(r.ad_soyad)}</span>
                          <div className="text-xs text-soluk">{cevir(musteriNo(r.musteri_no))}</div>
                        </td>
                        <td className="tabular-nums">{cevir(telefonBicim(r.telefon))}</td>
                        <td>{cevir(r.is_ortagi_adi ?? "—")}</td>
                        {yonetici && <td>{cevir(r.sorumlu_adi ?? "—")}</td>}
                        <td>{cevir(tarihSaat(r.sahiplenme_tarihi))}</td>
                        <td className={`font-semibold ${ilk[1]}`}>{cevir(ilk[0])}</td>
                        <td>{r.asama_adi ? <span className={`tag ${asamaSinifi(r.asama_sira)}`}>{cevir(r.asama_adi)}</span> : "—"}</td>
                        <td>
                          <Link className="btn btn-s btn-sm" href={`/musteriler/${r.id}`}>
                            {cevir("Hasta Kartı")}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        <div className="flex flex-wrap justify-between gap-3 border-t border-cizgi px-4 py-3 text-[13px] text-soluk">
          <span>{cevir(sekme === "havuz" ? `${liste.length} aday havuzda` : `${sahiplenilen.length} aday ${yonetici ? "son 7 günde sahiplenildi" : "size atanmış"}`)}</span>
          <span>{cevir("Sahiplenilen adayla 24 saat içinde ilk iletişim kurulmazsa aday havuza geri döner.")}</span>
        </div>
      </section>

      {/* ADAY DETAYI */}
      {detay && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[rgb(15_30_61/0.45)]" onMouseDown={(e) => e.target === e.currentTarget && setDetay(null)}>
          <aside role="dialog" aria-modal="true" aria-label={cevir("Hasta adayı detayı")} className="flex h-full w-full max-w-[440px] flex-col bg-white shadow-[-20px_0_50px_rgb(15_30_61/0.2)]">
            <div className="flex items-start justify-between gap-3 border-b border-cizgi p-6">
              <div>
                <p className="m-0 text-xs font-semibold text-soluk">{cevir("Hasta Adayı Detayı · {0}", adayNo(detay.musteri_no))}</p>
                <h2 className="h-baslik m-0 mt-1 text-xl font-extrabold">{cevir(detay.ad_maskeli)}</h2>
              </div>
              <button className="btn btn-t btn-sm btn-ikon" type="button" aria-label={cevir("Kapat")} onClick={() => setDetay(null)}>
                <X />
              </button>
            </div>
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-6">
              <div className="flex items-center gap-2 rounded-[10px] bg-altin-100 px-3 py-2.5 text-[13px] text-altin-metin">
                <Lock className="h-4 w-4" />
                {cevir("Telefon ve tam ad ")}{cevir(yonetici ? "atama" : "sahiplenme")}{cevir(" sonrası açılır.")}
              </div>
              <dl className="kv m-0">
                <div>
                  <dt>{cevir("İş ortağı")}</dt>
                  <dd>{cevir(detay.is_ortagi ?? "—")}</dd>
                </div>
                <div>
                  <dt>{cevir("Başvuru kaynağı")}</dt>
                  <dd>{cevir(KAYNAK_ADI[detay.kaynak] ?? detay.kaynak)}</dd>
                </div>
                <div>
                  <dt>{cevir("Başvuru tarihi")}</dt>
                  <dd>{cevir(tarihSaat(detay.created_at))}</dd>
                </div>
                <div>
                  <dt>{cevir("Form durumu")}</dt>
                  <dd>
                    <span className={`tag ${detay.form_tamamlandi ? "t-green" : "t-orange"}`}>{cevir(detay.form_tamamlandi ? "Tamamlandı" : "Eksik")}</span>
                  </dd>
                </div>
                <div>
                  <dt>{cevir("Telefon")}</dt>
                  <dd className="tabular-nums">{cevir(detay.telefon_maskeli)}</dd>
                </div>
                <div>
                  <dt>{cevir("İlgilendiği işlem")}</dt>
                  <dd>{cevir(detay.talep ?? "—")}</dd>
                </div>
                <div>
                  <dt>{cevir("Şehir")}</dt>
                  <dd>{cevir(detay.sehir ?? "—")}</dd>
                </div>
              </dl>
            </div>
            <div className="flex justify-end gap-2.5 border-t border-cizgi px-6 py-4">
              <button className="btn btn-s" type="button" onClick={() => setDetay(null)}>
                {cevir("Kapat")}
              </button>
              <button className={`btn ${yonetici ? "btn-p" : "btn-g"}`} type="button" onClick={() => islemAc(detay)} disabled={sinirDoldu}>
                {cevir(yonetici ? "Ata" : "Sahiplen")}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* SAHİPLENME / ATAMA ONAYI */}
      <Pencere
        acik={!!onay && !cakisma}
        kapat={() => !bekliyor && setOnay(null)}
        baslik={onay ? (yonetici ? `${onay.ad_maskeli} kime atansın?` : `${onay.ad_maskeli} sahiplenilsin mi?`) : ""}
        aciklama={
          yonetici
            ? "Aday seçtiğiniz satış yöneticisine atanır. İlk iletişim 24 saat içinde kurulmazsa aday havuza geri döner."
            : "Aday size atanır ve iletişim bilgileri açılır. İlk iletişimi 24 saat içinde kurmanız gerekir; aksi halde aday havuza geri döner."
        }
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setOnay(null)} disabled={bekliyor}>
              {cevir("Vazgeç")}
            </button>
            <button className={`btn ${yonetici ? "btn-p" : "btn-g"}`} type="button" aria-busy={bekliyor} disabled={bekliyor} onClick={() => onay && (yonetici ? ata(onay) : sahiplen(onay))}>
              {cevir(bekliyor ? (yonetici ? "Atanıyor…" : "Sahipleniliyor…") : yonetici ? "Ata" : "Sahiplen")}
            </button>
          </>
        }
      >
        {onay && (
          <div className="flex flex-col gap-3">
            <dl className="m-0 grid grid-cols-2 gap-3 rounded-xl bg-zemin p-3.5 text-sm">
              <div>
                <dt className="text-xs text-soluk">{cevir("İş ortağı")}</dt>
                <dd className="m-0 font-semibold">{cevir(onay.is_ortagi ?? "—")}</dd>
              </div>
              <div>
                <dt className="text-xs text-soluk">{cevir("Başvuru")}</dt>
                <dd className="m-0 font-semibold">{cevir(tarihSaat(onay.created_at))}</dd>
              </div>
            </dl>
            {yonetici && (
              <div>
                <label className="lbl" htmlFor="ata-s">
                  {cevir("Satış yöneticisi ")}<span className="req">*</span>
                </label>
                <select id="ata-s" className="inp" value={atanan} onChange={(e) => setAtanan(e.target.value)}>
                  <option value="">{cevir("Seçin")}</option>
                  {satiscilar.map((s) => (
                    <option key={s.id} value={s.id}>
                      {cevir(s.ad_soyad)}
                    </option>
                  ))}
                </select>
                {satiscilar.length === 0 && <p className="hint">{cevir("Aktif satış yöneticisi yok. Önce Kullanıcılar ekranından davet edin.")}</p>}
              </div>
            )}
            {hata && (
              <p className="errm m-0" role="alert">
                {cevir(hata)}
              </p>
            )}
          </div>
        )}
      </Pencere>

      <Pencere
        acik={!!cakisma}
        kapat={() => {
          setCakisma(null);
          setOnay(null);
        }}
        baslik="Bu aday artık havuzda değil"
        aciklama={
          <span className="flex gap-3">
            <AlertTriangle className="h-5 w-5 flex-none text-[#9A4A0B]" />
            <span>
              {cevir(onay?.ad_maskeli)}{cevir(" birkaç saniye önce ")}<strong>{cevir(cakisma)}</strong>{cevir(" tarafından sahiplenildi. Aynı aday yalnızca bir satış yöneticisine atanabilir. Liste güncellendi.")}
            </span>
          </span>
        }
        altKisim={
          <button
            className="btn btn-p"
            type="button"
            onClick={() => {
              setCakisma(null);
              setOnay(null);
              router.refresh();
            }}
          >
            {cevir("Tamam")}
          </button>
        }
      />

      {bilgi && (
        <div role="status" className="fixed bottom-24 right-4 z-[60] flex items-center gap-3 rounded-xl bg-lacivert-900 px-[18px] py-3.5 text-sm text-white shadow-acilir sm:bottom-6 sm:right-6">
          <span>{cevir(bilgi)}</span>
          {!yonetici && (
            <button
              type="button"
              className="border-0 bg-transparent p-0 font-semibold text-altin-500 underline"
              onClick={() => {
                setSekme("benim");
                setBilgi("");
              }}
            >
              {cevir("Görüntüle")}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Kpi({ baslik, deger, uyari }: { baslik: string; deger: number | string; uyari?: boolean }) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="m-0 text-[13px] text-soluk">{cevir(baslik)}</p>
      <p className={`h-baslik m-0 mt-1.5 text-2xl font-extrabold ${uyari ? "text-[#9A4A0B]" : ""}`}>{cevir(typeof deger === "number" ? deger.toLocaleString(yerel()) : deger)}</p>
    </div>
  );
}
