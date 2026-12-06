"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageSquareWarning, Percent } from "lucide-react";
import { HAK_EDIS_KOSULU, KOMISYON_MODELI, ODEME_KAYIT_DURUM, anlasmaNo, komisyonDegeri, komisyonEtiketi, odemeNo, surecNo, tarih, tl } from "@/lib/etiketler";
import { anlasmaOlustur, itirazKarari } from "@/lib/eylemler/ortak";
import { BosDurum, SayfaBasligi } from "@/components/ui";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { KomisyonAlanlari, komisyonHatalari, type KomisyonGirdisi } from "../is-ortaklari/Formlar";
import { OdemeOnayDugmeleri } from "../is-ortaklari/[id]/Detay";
import { cevir } from "@/lib/i18n";

export type Ortak = {
  id: string;
  ad: string;
  durum_grubu: string;
  anlasma_no: number | null;
  komisyon_modeli: string | null;
  komisyon_tutari: number | null;
  komisyon_yuzdesi: number | null;
  komisyon_aciklamasi: string | null;
};
export type HakEdis = {
  id: string;
  is_ortagi_id: string;
  musteri_id: string;
  ad_soyad: string;
  surec_no: number | null;
  anlasma_no: number | null;
  tutar: number;
  durum: string;
  odeme_no: number | null;
  odeme_tarihi: string | null;
  hak_edis_tarihi: string | null;
  itiraz_acik: boolean;
  itiraz_nedeni: string | null;
  itiraz_aciklama: string | null;
  itiraz_tarihi: string | null;
  itiraz_sonucu: string | null;
  satis_tarihi: string | null;
  created_at: string;
};
export type Anlasma = {
  id: string;
  anlasma_no: number;
  is_ortagi_id: string;
  model: string;
  tutar: number | null;
  yuzde: number | null;
  aciklama: string | null;
  hak_edis_kosulu: string | null;
  baslangic: string;
  bitis: string | null;
};
export type Odeme = { id: string; odeme_no: number; is_ortagi_id: string; tarih: string; yontem: string; aciklama: string | null; tutar: number; durum: string; kaydeden_id: string | null; ret_gerekcesi: string | null };

const SEKMELER: [string, string][] = [
  ["genel", "Genel Görünüm"],
  ["anlasma", "Komisyon Anlaşmaları"],
  ["hakedis", "Hak Edişler"],
  ["itiraz", "İtirazlar"],
  ["odeme", "Ödeme Geçmişi"],
];
const DURUMLAR: [string, string][] = [
  ["", "Tümü"],
  ["bekleyen", "Bekliyor"],
  ["hak_edildi", "Hak Edildi"],
  ["odendi", "Ödendi"],
  ["itiraz", "İtiraz Edildi"],
];
const hakDurumu = (h: HakEdis) => (h.itiraz_acik ? "itiraz" : h.durum);

function ilkIsGunu(bugun: string) {
  const d = new Date(`${bugun}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1, 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function KomisyonYonetimi({
  baslangicSekme,
  ortaklar,
  hakEdisler,
  anlasmalar,
  odemeler,
  benimId,
  anaYonetici,
  bugun,
}: {
  baslangicSekme: string;
  ortaklar: Ortak[];
  hakEdisler: HakEdis[];
  anlasmalar: Anlasma[];
  odemeler: Odeme[];
  benimId: string;
  anaYonetici: boolean;
  bugun: string;
}) {
  const router = useRouter();
  const bilgi = useBilgi();
  const [sekme, setSekme] = useState(baslangicSekme);
  const [seg, setSeg] = useState("");
  const [ortakFiltre, setOrtakFiltre] = useState("");
  const [eskiler, setEskiler] = useState(false);
  const [secili, setSecili] = useState<string | null>(null);
  const [karar, setKarar] = useState<{ h: HakEdis; kabul: boolean; tutar: string; aciklama: string; denendi: boolean } | null>(null);
  const [anlasma, setAnlasma] = useState<{ ortak: string; k: KomisyonGirdisi; denendi: boolean; hata: string } | null>(null);
  const [odemeSec, setOdemeSec] = useState<string | null>(null);
  const [bekliyor, baslat] = useTransition();

  const ortakAdi = (id: string) => ortaklar.find((o) => o.id === id)?.ad ?? "—";
  const acikItiraz = hakEdisler.filter((h) => h.itiraz_acik);
  const itirazlar = hakEdisler.filter((h) => h.itiraz_tarihi).sort((a, b) => (Number(b.itiraz_acik) - Number(a.itiraz_acik)) || ((b.itiraz_tarihi ?? "") > (a.itiraz_tarihi ?? "") ? 1 : -1));

  const anlasmaDurumu = (a: Anlasma): [string, string, boolean] =>
    a.baslangic > bugun ? ["Başlayacak", "t-blue", false] : a.bitis && a.bitis < bugun ? ["Sona erdi", "t-gray", true] : ["Yürürlükte", "t-green", false];

  const toplam = (d: string) => {
    const xs = hakEdisler.filter((h) => hakDurumu(h) === d && h.durum !== "iptal");
    return { v: xs.reduce((t, h) => t + Number(h.tutar), 0), n: xs.length };
  };
  const ortakToplamlari = ortaklar
    .map((o) => {
      const xs = hakEdisler.filter((h) => h.is_ortagi_id === o.id && !h.itiraz_acik);
      const e = xs.filter((h) => h.durum === "hak_edildi" && !h.odeme_no).reduce((t, h) => t + Number(h.tutar), 0);
      const b = xs.filter((h) => h.durum === "bekleyen").reduce((t, h) => t + Number(h.tutar), 0);
      return { o, e, b };
    })
    .filter((x) => x.e + x.b > 0)
    .sort((a, b) => b.e + b.b - (a.e + a.b))
    .slice(0, 8);
  const enCok = Math.max(1, ...ortakToplamlari.map((x) => x.e + x.b));
  const yururlukte = anlasmalar.filter((a) => anlasmaDurumu(a)[0] === "Yürürlükte");
  const modelSayilari: [string, string, number][] = [
    ["sabit", "Satış başına sabit ödeme", yururlukte.filter((a) => a.model === "sabit").length],
    ["yuzde", "Son fiyat üzerinden oran", yururlukte.filter((a) => a.model === "yuzde").length],
    ["ozel", "Kademeli veya özel kural", yururlukte.filter((a) => a.model === "ozel").length],
    ["komisyonsuz", "Tanıtım ve gönüllü ortaklık", yururlukte.filter((a) => a.model === "komisyonsuz").length],
  ];

  const hakGorunen = hakEdisler.filter((h) => h.durum !== "iptal" && (!seg || hakDurumu(h) === seg) && (!ortakFiltre || h.is_ortagi_id === ortakFiltre));
  const d = hakEdisler.find((h) => h.id === secili) ?? null;
  const dAnlasma = d ? anlasmalar.find((a) => a.anlasma_no === d.anlasma_no) : null;

  const kararVer = () => {
    if (!karar) return;
    if (!karar.aciklama.trim()) return setKarar({ ...karar, denendi: true });
    baslat(async () => {
      const r = await itirazKarari(karar.h.id, karar.kabul, karar.kabul ? karar.tutar : null, karar.aciklama);
      if ("hata" in r) return bilgi.goster(r.hata);
      setKarar(null);
      router.refresh();
      bilgi.goster(`İtiraz ${karar.kabul ? "kabul edildi, hak ediş düzeltildi." : "reddedildi."} İş ortağına bildirildi.`);
    });
  };

  const anlasmaKaydet = () => {
    if (!anlasma) return;
    const h = komisyonHatalari(anlasma.k, bugun);
    if (!anlasma.ortak || Object.values(h).some(Boolean)) return setAnlasma({ ...anlasma, denendi: true });
    baslat(async () => {
      const r = await anlasmaOlustur(anlasma.ortak, anlasma.k);
      if ("hata" in r) return setAnlasma({ ...anlasma, hata: r.hata });
      setAnlasma(null);
      setSekme("anlasma");
      router.refresh();
      bilgi.goster(`${ortakAdi(anlasma.ortak)} için ${anlasmaNo(r.veri!.anlasma_no)} oluşturuldu. ${tarih(anlasma.k.baslangic)} tarihinde yürürlüğe girer.`);
    });
  };
  const secOrtak = anlasma ? ortaklar.find((o) => o.id === anlasma.ortak) : null;
  const odenebilirOrtaklar = ortaklar.filter((o) => hakEdisler.some((h) => h.is_ortagi_id === o.id && h.durum === "hak_edildi" && !h.odeme_no && !h.itiraz_acik));

  return (
    <>
      <SayfaBasligi
        baslik="Komisyonlar"
        aciklama="İş ortağı komisyon anlaşmaları, hak edişler, itirazlar ve ödemeler. Geçmiş kayıtlar değiştirilemez."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Komisyonlar" }]}
      >
        <button className="btn btn-s" type="button" onClick={() => setAnlasma({ ortak: "", k: { model: "sabit", deger: "", aciklama: "", baslangic: bugun, kosul: "islem_tamamlandi" }, denendi: false, hata: "" })}>
          {cevir("Yeni Komisyon Anlaşması")}
        </button>
        <button className="btn btn-p" type="button" onClick={() => setOdemeSec(odenebilirOrtaklar[0]?.id ?? "")}>
          {cevir("Ödeme Kaydet")}
        </button>
      </SayfaBasligi>

      <div role="tablist" aria-label={cevir("Komisyon bölümleri")} className="flex flex-wrap border-b border-cizgi">
        {SEKMELER.map(([k, ad]) => (
          <button key={k} className="tab" role="tab" type="button" aria-selected={sekme === k} onClick={() => setSekme(k)}>
            {cevir(ad)}
            {k === "itiraz" && acikItiraz.length > 0 && <span className="rounded-full bg-[#FBE7E5] px-2 py-0.5 text-[11px] font-bold text-[#A3261C]">{acikItiraz.length}</span>}
          </button>
        ))}
      </div>

      {sekme === "genel" && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3.5">
            {(["bekleyen", "hak_edildi", "odendi", "itiraz"] as const).map((k) => {
              const [ad, cls] = komisyonEtiketi(k === "itiraz" ? "bekleyen" : k, k === "itiraz");
              const t = toplam(k);
              return (
                <button
                  key={k}
                  type="button"
                  className="card px-[18px] py-4 text-left"
                  onClick={() => {
                    setSeg(k);
                    setSekme(k === "itiraz" ? "itiraz" : "hakedis");
                  }}
                >
                  <p className="m-0">
                    <span className={`tag ${cls}`}>{cevir(ad)}</span>
                  </p>
                  <p className="h-baslik m-0 mt-2 text-[26px] font-extrabold">{cevir(tl(t.v))}</p>
                  <p className="m-0 mt-1 text-xs text-soluk">{cevir("{0} kayıt", t.n)}</p>
                </button>
              );
            })}
          </div>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="card p-5">
              <h2 className="m-0 text-base font-semibold">{cevir("İş ortağına göre bekleyen ve hak edilen")}</h2>
              <p className="m-0 mt-1 text-xs text-soluk">{cevir("Ödeme günü: her ayın ilk iş günü · {0}", tarih(ilkIsGunu(bugun)))}</p>
              {ortakToplamlari.length === 0 ? (
                <p className="m-0 mt-6 text-sm text-soluk">{cevir("Ödenmeyi bekleyen komisyon yok.")}</p>
              ) : (
                <div className="mt-4 flex flex-col gap-3">
                  {ortakToplamlari.map(({ o, e, b }) => (
                    <div key={o.id} className="grid grid-cols-[minmax(0,180px)_1fr_auto] items-center gap-3 text-sm">
                      <Link href={`/is-ortaklari/${o.id}?sekme=komisyon`} className="truncate font-semibold text-metin no-underline">
                        {cevir(o.ad)}
                      </Link>
                      <span className="flex h-3 overflow-hidden rounded-full bg-[#F1F2F5]" aria-hidden="true">
                        <span className="bg-altin-500" style={{ width: `${(e / enCok) * 100}%` }} />
                        <span className="bg-[#C8D0E0]" style={{ width: `${(b / enCok) * 100}%` }} />
                      </span>
                      <strong className="tabular-nums">{cevir(tl(e + b))}</strong>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-4 text-xs text-soluk">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-altin-500" />
                  {cevir("Hak edildi (ödenebilir)")}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C8D0E0]" />
                  {cevir("Bekliyor (işlem tamamlanmadı)")}
                </span>
              </div>
            </section>
            <section className="card p-5">
              <h2 className="m-0 mb-2 text-base font-semibold">{cevir("Komisyon türlerine göre anlaşmalar")}</h2>
              {modelSayilari.map(([m, ack, n]) => (
                <div key={m} className="flex items-center justify-between gap-3 border-t border-[#F1F2F5] py-3 first-of-type:border-t-0">
                  <span>
                    <strong className="block text-sm">{cevir(KOMISYON_MODELI[m])}</strong>
                    <span className="text-xs text-soluk">{cevir(ack)}</span>
                  </span>
                  <strong className="h-baslik text-xl">{n}</strong>
                </div>
              ))}
            </section>
          </div>
        </div>
      )}

      {sekme === "anlasma" && (
        <section className="card">
          <div className="flex flex-wrap items-center gap-3 border-b border-cizgi px-4 py-3.5 text-sm">
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" className="h-4 w-4 accent-lacivert-900" checked={eskiler} onChange={(e) => setEskiler(e.target.checked)} />
              {cevir("Sona eren anlaşmaları göster")}
            </label>
            <span className="text-xs text-soluk">{cevir("Sona eren anlaşmalar silinmez; o dönemdeki satışların hak edişleri bu anlaşmalara göre kalır.")}</span>
          </div>
          {anlasmalar.length === 0 ? (
            <BosDurum baslik="Henüz komisyon anlaşması yok" aciklama="İş ortağı için ilk anlaşmayı oluşturun." ikon={<Percent className="h-[26px] w-[26px]" />} />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Anlaşma")}</th>
                    <th>{cevir("İş ortağı")}</th>
                    <th>{cevir("Tür")}</th>
                    <th>{cevir("Değer")}</th>
                    <th>{cevir("Hak ediş koşulu")}</th>
                    <th>{cevir("Geçerlilik")}</th>
                    <th>{cevir("Durum")}</th>
                  </tr>
                </thead>
                <tbody>
                  {anlasmalar
                    .filter((a) => eskiler || !anlasmaDurumu(a)[2])
                    .map((a) => {
                      const [ad, cls, eski] = anlasmaDurumu(a);
                      return (
                        <tr key={a.id} className={eski ? "text-soluk" : ""}>
                          <td className="font-semibold">{cevir(anlasmaNo(a.anlasma_no))}</td>
                          <td>
                            <Link href={`/is-ortaklari/${a.is_ortagi_id}?sekme=komisyon`} className="text-metin no-underline">
                              {cevir(ortakAdi(a.is_ortagi_id))}
                            </Link>
                          </td>
                          <td>{cevir(KOMISYON_MODELI[a.model] ?? a.model)}</td>
                          <td className="whitespace-normal">{cevir(komisyonDegeri(a.model, a.tutar, a.yuzde, a.aciklama))}</td>
                          <td>{cevir(a.model === "komisyonsuz" ? "—" : HAK_EDIS_KOSULU[a.hak_edis_kosulu ?? "islem_tamamlandi"])}</td>
                          <td>
                            {cevir(tarih(a.baslangic))} – {cevir(a.bitis ? tarih(a.bitis) : "süresiz")}
                          </td>
                          <td>
                            <span className={`tag ${cls}`}>{cevir(ad)}</span>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {sekme === "hakedis" && (
        <section className="card">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
            <div role="group" aria-label={cevir("Komisyon durumu")} className="flex max-w-full overflow-x-auto rounded-[10px] border border-[#D5DAE3] bg-white">
              {DURUMLAR.map(([k, ad]) => (
                <button key={k} type="button" aria-pressed={seg === k} onClick={() => setSeg(k)} className={`h-9 px-3.5 text-[13px] font-semibold ${seg === k ? "bg-lacivert-900 text-white" : "bg-white text-[#33405C]"}`}>
                  {cevir(ad)}
                </button>
              ))}
            </div>
            <select className="inp w-auto min-w-[200px]" aria-label={cevir("İş ortağı")} value={ortakFiltre} onChange={(e) => setOrtakFiltre(e.target.value)}>
              <option value="">{cevir("Tüm iş ortakları")}</option>
              {ortaklar.map((o) => (
                <option key={o.id} value={o.id}>
                  {cevir(o.ad)}
                </option>
              ))}
            </select>
          </div>
          {hakGorunen.length === 0 ? (
            <BosDurum baslik="Eşleşen hak ediş yok" aciklama="İş ortağı yönlendirmesiyle gelen satış onaylandığında hak ediş oluşur." ikon={<Percent className="h-[26px] w-[26px]" />} />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Hak ediş")}</th>
                    <th>{cevir("İş ortağı")}</th>
                    <th>{cevir("Hasta")}</th>
                    <th>{cevir("Satış")}</th>
                    <th>{cevir("Anlaşma")}</th>
                    <th className="num">{cevir("Tutar")}</th>
                    <th>{cevir("Durum")}</th>
                  </tr>
                </thead>
                <tbody>
                  {hakGorunen.map((h) => {
                    const [ad, cls] = komisyonEtiketi(h.durum, h.itiraz_acik);
                    return (
                      <tr key={h.id}>
                        <td>
                          <button type="button" className="font-semibold text-metin" onClick={() => setSecili(h.id)}>
                            {cevir("HKE-{0}", h.id.slice(0, 4).toUpperCase())}
                          </button>
                        </td>
                        <td>{cevir(ortakAdi(h.is_ortagi_id))}</td>
                        <td>
                          <Link href={`/musteriler/${h.musteri_id}`} className="text-metin no-underline">
                            {cevir(h.ad_soyad)}
                          </Link>
                        </td>
                        <td>{cevir(surecNo(h.surec_no))}</td>
                        <td>{cevir(anlasmaNo(h.anlasma_no))}</td>
                        <td className="num font-bold">{cevir(tl(Number(h.tutar)))}</td>
                        <td>
                          <span className={`tag ${cls}`}>{cevir(ad)}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {sekme === "itiraz" && (
        <div className="flex flex-col gap-3.5">
          {itirazlar.length === 0 ? (
            <div className="card">
              <BosDurum baslik="Açık itiraz yok" aciklama="İş ortakları komisyon kayıtlarına kendi panellerinden itiraz edebilir." ikon={<MessageSquareWarning className="h-[26px] w-[26px]" />} />
            </div>
          ) : (
            itirazlar.map((h) => {
              const durum = h.itiraz_acik ? ["Açık", "t-red"] : /^Kabul|kabul/.test(h.itiraz_sonucu ?? "") ? ["Kabul Edildi", "t-green"] : ["Sonuçlandı", "t-gray"];
              return (
                <article key={h.id} className="card flex flex-wrap items-start justify-between gap-4 p-5" style={h.itiraz_acik ? { borderColor: "#F2C4BF" } : undefined}>
                  <div className="min-w-0 flex-[1_1_420px]">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <strong>{cevir(ortakAdi(h.is_ortagi_id))}</strong>
                      <span className={`tag ${durum[1]}`}>{cevir(durum[0])}</span>
                      <span className="text-xs text-soluk">{cevir(h.itiraz_tarihi ? tarih(h.itiraz_tarihi) : "")}</span>
                    </div>
                    <p className="m-0 mt-1.5 text-[13px] text-soluk">
                      {cevir(h.ad_soyad)} · {cevir(surecNo(h.surec_no))} · {cevir(tl(Number(h.tutar)))}
                    </p>
                    <p className="m-0 mt-2.5 text-sm leading-relaxed text-ikincil">
                      <strong>{cevir(h.itiraz_nedeni ?? "İtiraz")}:</strong> {cevir(h.itiraz_aciklama)}
                    </p>
                    {h.itiraz_sonucu && (
                      <p className="m-0 mt-2.5 rounded-[10px] bg-[#F8F9FB] px-3 py-2.5 text-[13px] leading-relaxed text-ikincil">
                        <strong>{cevir("Karar:")}</strong> {cevir(h.itiraz_sonucu)}
                      </p>
                    )}
                  </div>
                  {h.itiraz_acik && (
                    <div className="flex gap-2">
                      <button className="btn btn-s btn-sm" type="button" onClick={() => setKarar({ h, kabul: false, tutar: String(Number(h.tutar)), aciklama: "", denendi: false })}>
                        {cevir("Reddet")}
                      </button>
                      <button className="btn btn-p btn-sm" type="button" onClick={() => setKarar({ h, kabul: true, tutar: String(Number(h.tutar)), aciklama: "", denendi: false })}>
                        {cevir("Kabul Et")}
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {sekme === "odeme" && (
        <section className="card">
          {odemeler.length === 0 ? (
            <BosDurum baslik="Henüz komisyon ödemesi yok" aciklama="Hak edilen komisyonlar ödendiğinde burada listelenir." ikon={<Percent className="h-[26px] w-[26px]" />} />
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Ödeme")}</th>
                    <th>{cevir("Tarih")}</th>
                    <th>{cevir("İş ortağı")}</th>
                    <th>{cevir("Kapsam")}</th>
                    <th>{cevir("Yöntem")}</th>
                    <th className="num">{cevir("Tutar")}</th>
                    <th>{cevir("Onay")}</th>
                    <th className="text-right">{cevir("İşlem")}</th>
                  </tr>
                </thead>
                <tbody>
                  {odemeler.map((o) => {
                    const [ad, cls] = ODEME_KAYIT_DURUM[o.durum] ?? [o.durum, "t-gray"];
                    const adet = hakEdisler.filter((h) => h.odeme_no === o.odeme_no).length;
                    return (
                      <tr key={o.id}>
                        <td className="font-semibold">{cevir(odemeNo(o.odeme_no))}</td>
                        <td>{cevir(tarih(o.tarih))}</td>
                        <td>{cevir(ortakAdi(o.is_ortagi_id))}</td>
                        <td>{cevir(adet ? `${adet} satış` : o.aciklama ?? "—")}</td>
                        <td>{cevir(o.yontem)}</td>
                        <td className="num font-bold">{cevir(tl(Number(o.tutar)))}</td>
                        <td>
                          <span className={`tag ${cls}`}>{cevir(ad)}</span>
                        </td>
                        <td className="text-right">
                          {o.durum === "onay_bekliyor" && <OdemeOnayDugmeleri ortak={o.is_ortagi_id} odeme={o.id} no={odemeNo(o.odeme_no)} kendi={o.kaydeden_id === benimId && !anaYonetici} />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Hak ediş detayı */}
      <Cekmece
        acik={!!d}
        kapat={() => setSecili(null)}
        genislik={480}
        baslik={
          d ? (
            <>
              <span className={`tag ${komisyonEtiketi(d.durum, d.itiraz_acik)[1]} mb-1.5`}>{cevir(komisyonEtiketi(d.durum, d.itiraz_acik)[0])}</span>
              <span className="block">{cevir("Komisyon Detayı · HKE-{0}", d.id.slice(0, 4).toUpperCase())}</span>
            </>
          ) : (
            ""
          )
        }
        aciklama={d ? ortakAdi(d.is_ortagi_id) : ""}
      >
        {d && (
          <>
            <div className="rounded-[14px] border border-cizgi bg-[#F8F9FB] px-4 py-3.5">
              <p className="sec m-0 mb-2.5 text-xs font-bold tracking-[.06em] text-altin-metin">{cevir("HESAPLAMA")}</p>
              <div className="flex justify-between py-1 text-sm">
                <span className="text-soluk">{cevir("Anlaşma ({0})", anlasmaNo(d.anlasma_no))}</span>
                <strong>{cevir(dAnlasma ? komisyonDegeri(dAnlasma.model, dAnlasma.tutar, dAnlasma.yuzde, dAnlasma.aciklama) : "—")}</strong>
              </div>
              <div className="mt-1 flex justify-between border-t border-cizgi pt-2 text-sm">
                <span className="text-soluk">{cevir("Komisyon")}</span>
                <strong className="h-baslik text-lg">{cevir(tl(Number(d.tutar)))}</strong>
              </div>
            </div>
            <dl className="kv">
              <div>
                <dt>{cevir("Hasta")}</dt>
                <dd>
                  <Link href={`/musteriler/${d.musteri_id}`}>{cevir(d.ad_soyad)}</Link>
                </dd>
              </div>
              <div>
                <dt>{cevir("Satış süreci")}</dt>
                <dd>{cevir(surecNo(d.surec_no))}</dd>
              </div>
              <div>
                <dt>{cevir("Hak ediş koşulu")}</dt>
                <dd>{cevir(HAK_EDIS_KOSULU[dAnlasma?.hak_edis_kosulu ?? "islem_tamamlandi"])}</dd>
              </div>
              <div>
                <dt>{cevir("Ödeme")}</dt>
                <dd>{cevir(d.odeme_no ? `${odemeNo(d.odeme_no)}${d.odeme_tarihi ? ` · ${tarih(d.odeme_tarihi)}` : ""}` : "Henüz ödenmedi")}</dd>
              </div>
            </dl>
            <div>
              <h3 className="m-0 mb-2.5 text-base font-semibold">{cevir("Geçmiş")}</h3>
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-[13px]">
                <li className="flex gap-2.5">
                  <span className="mt-[5px] h-2 w-2 flex-none rounded-full bg-[#8A93A6]" />
                  <span>
                    {cevir("Satış onaylandı, komisyon “Bekliyor” olarak oluştu")}<span className="block text-xs text-soluk">{cevir(tarih(d.satis_tarihi ?? d.created_at))}</span>
                  </span>
                </li>
                {d.hak_edis_tarihi && (
                  <li className="flex gap-2.5">
                    <span className="mt-[5px] h-2 w-2 flex-none rounded-full bg-altin-500" />
                    <span>
                      {cevir("“Hak Edildi” oldu")}<span className="block text-xs text-soluk">{cevir(tarih(d.hak_edis_tarihi))}</span>
                    </span>
                  </li>
                )}
                {d.itiraz_tarihi && (
                  <li className="flex gap-2.5">
                    <span className="mt-[5px] h-2 w-2 flex-none rounded-full bg-hata" />
                    <span>
                      {cevir("İş ortağı itiraz etti: ")}{cevir(d.itiraz_nedeni)}
                      <span className="block text-xs text-soluk">{cevir(tarih(d.itiraz_tarihi))}</span>
                    </span>
                  </li>
                )}
                {d.durum === "odendi" && (
                  <li className="flex gap-2.5">
                    <span className="mt-[5px] h-2 w-2 flex-none rounded-full bg-[#1F8A5B]" />
                    <span>
                      {cevir("Ödendi")}<span className="block text-xs text-soluk">{cevir(d.odeme_tarihi ? tarih(d.odeme_tarihi) : "")}</span>
                    </span>
                  </li>
                )}
              </ol>
            </div>
          </>
        )}
      </Cekmece>

      {/* İtiraz kararı */}
      <Pencere
        acik={!!karar}
        kapat={() => setKarar(null)}
        baslik={karar ? (karar.kabul ? "İtirazı kabul et" : "İtirazı reddet") : ""}
        aciklama={karar ? `${ortakAdi(karar.h.is_ortagi_id)} · ${karar.h.ad_soyad} · ${tl(Number(karar.h.tutar))}` : ""}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setKarar(null)}>
              {cevir("Vazgeç")}
            </button>
            <button className={`btn ${karar?.kabul ? "btn-p" : "btn-d"}`} type="button" disabled={bekliyor} onClick={kararVer}>
              {cevir(karar?.kabul ? "Kabul Et ve Düzelt" : "Reddet")}
            </button>
          </>
        }
      >
        {karar && (
          <div className="flex flex-col gap-3.5">
            {karar.kabul && (
              <div>
                <label className="lbl" htmlFor="k-tutar">
                  {cevir("Düzeltilmiş tutar (₺) ")}<span className="req">*</span>
                </label>
                <input id="k-tutar" className="inp" inputMode="numeric" value={karar.tutar} onChange={(e) => setKarar({ ...karar, tutar: e.target.value })} />
              </div>
            )}
            <div>
              <label className="lbl" htmlFor="k-ack">
                {cevir("Karar açıklaması ")}<span className="req">*</span>
              </label>
              <textarea id="k-ack" className="inp" value={karar.aciklama} aria-invalid={karar.denendi && !karar.aciklama.trim()} onChange={(e) => setKarar({ ...karar, aciklama: e.target.value })} />
              {karar.denendi && !karar.aciklama.trim() && <p className="errm">{cevir("Karar açıklaması zorunludur; iş ortağına gösterilir.")}</p>}
            </div>
          </div>
        )}
      </Pencere>

      {/* Yeni anlaşma */}
      <Pencere
        acik={!!anlasma}
        kapat={() => setAnlasma(null)}
        genislik={520}
        baslik="Yeni Komisyon Anlaşması"
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setAnlasma(null)}>
              {cevir("Vazgeç")}
            </button>
            <button className="btn btn-p" type="button" disabled={bekliyor} onClick={anlasmaKaydet}>
              {cevir("Anlaşmayı Oluştur")}
            </button>
          </>
        }
      >
        {anlasma && (
          <div className="flex flex-col gap-4">
            <div>
              <label className="lbl" htmlFor="a-ortak">
                {cevir("İş ortağı ")}<span className="req">*</span>
              </label>
              <select id="a-ortak" className="inp" value={anlasma.ortak} aria-invalid={anlasma.denendi && !anlasma.ortak} onChange={(e) => setAnlasma({ ...anlasma, ortak: e.target.value })}>
                <option value="">{cevir("Seçin")}</option>
                {ortaklar
                  .filter((o) => o.durum_grubu !== "pasif")
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {cevir(o.ad)}
                    </option>
                  ))}
              </select>
              {anlasma.denendi && !anlasma.ortak && <p className="errm">{cevir("İş ortağı seçin.")}</p>}
            </div>
            {secOrtak && (
              <div className="uyari uyari-b">
                {cevir("Geçerli anlaşma: ")}<strong>{cevir(secOrtak.anlasma_no ? `${anlasmaNo(secOrtak.anlasma_no)} · ${komisyonDegeri(secOrtak.komisyon_modeli, secOrtak.komisyon_tutari, secOrtak.komisyon_yuzdesi, secOrtak.komisyon_aciklamasi)}` : "yok")}</strong>{cevir(". Yeni anlaşma başladığında bu anlaşma kapanır ve geçmişte saklanır.")}
              </div>
            )}
            <KomisyonAlanlari k={anlasma.k} setK={(k) => setAnlasma({ ...anlasma, k })} denendi={anlasma.denendi} bugun={bugun} onek="ka" />
            {anlasma.hata && (
              <p role="alert" className="errm m-0">
                {cevir(anlasma.hata)}
              </p>
            )}
          </div>
        )}
      </Pencere>

      {/* Ödeme kaydı için iş ortağı seçimi */}
      <Pencere
        acik={odemeSec !== null}
        kapat={() => setOdemeSec(null)}
        baslik="Komisyon ödemesi kaydet"
        aciklama={odenebilirOrtaklar.length ? "Ödeme, iş ortağı kartında hak edilen kayıtlar seçilerek kaydedilir." : "Şu anda ödenebilir (hak edilmiş, itirazsız) komisyon yok."}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setOdemeSec(null)}>
              {cevir("Vazgeç")}
            </button>
            {odenebilirOrtaklar.length > 0 && (
              <button className="btn btn-p" type="button" disabled={!odemeSec} onClick={() => router.push(`/is-ortaklari/${odemeSec}?sekme=komisyon&odeme=1`)}>
                {cevir("Devam Et")}
              </button>
            )}
          </>
        }
      >
        {odenebilirOrtaklar.length > 0 && (
          <>
            <label className="lbl" htmlFor="o-ortak">
              {cevir("İş ortağı")}
            </label>
            <select id="o-ortak" className="inp" value={odemeSec ?? ""} onChange={(e) => setOdemeSec(e.target.value)}>
              {odenebilirOrtaklar.map((o) => {
                const t = hakEdisler.filter((h) => h.is_ortagi_id === o.id && h.durum === "hak_edildi" && !h.odeme_no && !h.itiraz_acik).reduce((s, h) => s + Number(h.tutar), 0);
                return (
                  <option key={o.id} value={o.id}>
                    {cevir(o.ad)} · {cevir(tl(t))}
                  </option>
                );
              })}
            </select>
          </>
        )}
      </Pencere>
      {bilgi.bilesen}
    </>
  );
}
