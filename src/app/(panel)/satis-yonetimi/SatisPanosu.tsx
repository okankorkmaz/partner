"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, History, Plus, Search, XCircle } from "lucide-react";
import { asamaDegistir, musteriAra, surecAc } from "@/lib/eylemler/musteri";
import { asamaRengi, asamaSinifi, KAYNAK_ADI, musteriNo, paraBicim, surecNo, tarihSaat, tl } from "@/lib/etiketler";
import { Cekmece, Pencere } from "@/components/pencere";
import { Avatar } from "@/components/ui";
import { cevir } from "@/lib/i18n";

export type SurecKarti = {
  id: string;
  surec_no: number;
  musteri_id: string;
  musteri_no: number;
  ad_soyad: string;
  hizmet: string | null;
  asama_id: number;
  sira: number;
  grup: string;
  asama_adi: string;
  acik: boolean;
  sorumlu_id: string | null;
  sorumlu_adi: string | null;
  kaynak: string;
  is_ortagi_adi: string | null;
  teklif_tutari: number | null;
  teklif_para_birimi: string | null;
  teklif_tl_karsiligi: number | null;
  asama_tarihi: string;
};
export type GecmisSatiri = {
  id: number;
  created_at: string;
  ad_soyad: string;
  surec_no: number;
  onceki_asama: string | null;
  yeni_asama: string;
  yeni_grup: string;
  yeni_sira: number;
  aciklama: string | null;
  degistiren_adi: string | null;
};
type Asama = { id: number; ad: string; sira: number; grup: string };

const IPTAL_NEDENLERI = ["Müşteri vazgeçti", "Sağlık nedeniyle uygun değil", "Doktor onay vermedi", "Mükerrer kayıt", "Diğer"];
const KAYIP_NEDENLERI = ["Fiyat yüksek bulundu", "Başka klinik tercih edildi", "Ulaşılamadı", "Zamanlama uygun değil", "Diğer"];

function yas(iso: string, simdi: number) {
  const dk = Math.max(0, Math.round((simdi - new Date(iso).getTime()) / 60000));
  if (dk < 2) return ["şimdi", false] as const;
  if (dk < 60) return [`${dk} dk`, false] as const;
  const sa = Math.floor(dk / 60);
  if (sa < 24) return [`${sa} sa`, false] as const;
  const gun = Math.floor(sa / 24);
  if (gun < 30) return [`${gun} gün`, gun >= 5] as const;
  return [`${Math.floor(gun / 30)} ay`, true] as const;
}

export function SatisPanosu({
  kartlar,
  asamalar,
  gecmis,
  kayipSayisi,
  satiscilar,
  yonetici,
  simdi,
}: {
  kartlar: SurecKarti[];
  asamalar: Asama[];
  gecmis: GecmisSatiri[];
  kayipSayisi: Record<string, number>;
  satiscilar: { id: string; ad_soyad: string }[];
  yonetici: boolean;
  simdi: number;
}) {
  const router = useRouter();
  const [liste, setListe] = useState(kartlar);
  const [oncekiKartlar, setOncekiKartlar] = useState(kartlar);
  if (oncekiKartlar !== kartlar) {
    setOncekiKartlar(kartlar);
    setListe(kartlar);
  }
  const [gorunum, setGorunum] = useState<"pano" | "liste">("pano");
  const [q, setQ] = useState("");
  const [sorumlu, setSorumlu] = useState("");
  const [ortak, setOrtak] = useState("");
  const [surukle, setSurukle] = useState<string | null>(null);
  const [uzerinde, setUzerinde] = useState<number | null>(null);
  const [kayip, setKayip] = useState<{ kart: SurecKarti; asama: Asama } | null>(null);
  const [neden, setNeden] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [denendi, setDenendi] = useState(false);
  const [gecmisAcik, setGecmisAcik] = useState(false);
  const [yeniAcik, setYeniAcik] = useState(false);
  const [bilgi, setBilgi] = useState<{ m: string; hata?: boolean } | null>(null);
  const [, baslat] = useTransition();

  useEffect(() => {
    if (!bilgi) return;
    const z = setTimeout(() => setBilgi(null), 4000);
    return () => clearTimeout(z);
  }, [bilgi]);

  const panoAsamalari = asamalar.filter((a) => a.grup !== "kayip");
  const kayipAsamalari = asamalar.filter((a) => a.grup === "kayip");
  const ortaklar = useMemo(() => [...new Set(kartlar.map((k) => k.is_ortagi_adi).filter(Boolean))] as string[], [kartlar]);
  const norm = (x: string) => x.toLocaleLowerCase("tr-TR");
  const gorunen = liste.filter(
    (k) =>
      (!sorumlu || (sorumlu === "-" ? !k.sorumlu_id : k.sorumlu_id === sorumlu)) &&
      (!ortak || k.is_ortagi_adi === ortak) &&
      (!q || norm(`${k.ad_soyad} ${surecNo(k.surec_no)} ${musteriNo(k.musteri_no)}`).includes(norm(q))),
  );
  const toplamTeklif = gorunen.filter((k) => k.acik).reduce((t, k) => t + Number(k.teklif_tl_karsiligi ?? k.teklif_tutari ?? 0), 0);

  const tasi = (kart: SurecKarti, hedef: Asama, nedenMetni?: string) => {
    if (kart.asama_id === hedef.id) return;
    const onceki = kart;
    setListe((l) =>
      hedef.grup === "kayip"
        ? l.filter((x) => x.id !== kart.id)
        : l.map((x) => (x.id === kart.id ? { ...x, asama_id: hedef.id, asama_adi: hedef.ad, sira: hedef.sira, grup: hedef.grup, asama_tarihi: new Date().toISOString() } : x)),
    );
    baslat(async () => {
      const s = await asamaDegistir(kart.id, hedef.id, nedenMetni);
      if ("hata" in s) {
        setListe((l) => (l.some((x) => x.id === onceki.id) ? l.map((x) => (x.id === onceki.id ? onceki : x)) : [onceki, ...l]));
        setBilgi({ m: s.hata, hata: true });
      } else {
        setBilgi({
          m:
            hedef.grup === "kayip"
              ? `${kart.ad_soyad} süreci "${hedef.ad}" olarak kapatıldı.`
              : `${kart.ad_soyad}: ${kart.asama_adi} → ${hedef.ad}. İşlem geçmişine kaydedildi.`,
        });
        router.refresh();
      }
    });
  };

  const birak = (hedef: Asama) => {
    const kart = liste.find((x) => x.id === surukle);
    setSurukle(null);
    setUzerinde(null);
    if (!kart) return;
    if (hedef.grup === "kayip") {
      setNeden("");
      setAciklama("");
      setDenendi(false);
      setKayip({ kart, asama: hedef });
    } else tasi(kart, hedef);
  };

  const iptalMi = kayip?.asama.ad === "İptal";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-baslik m-0 mb-1.5 text-2xl font-extrabold sm:text-[28px]">{cevir("Satış Aşamaları")}</h1>
          <p className="m-0 text-sm text-soluk">{cevir("Kartları sürükleyerek aşama değiştirin. Her değişiklik satış geçmişine kaydedilir.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label={cevir("Görünüm")} className="flex rounded-[10px] border border-girdi bg-white p-0.5">
            {(["pano", "liste"] as const).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={gorunum === g}
                onClick={() => setGorunum(g)}
                className={`h-[34px] rounded-lg border-0 px-3.5 text-[13px] font-semibold ${gorunum === g ? "bg-lacivert-900 text-white" : "bg-transparent text-ikincil"}`}
              >
                {cevir(g === "pano" ? "Pano" : "Liste")}
              </button>
            ))}
          </div>
          <button className="btn btn-s" type="button" onClick={() => setGecmisAcik(true)}>
            <History />
            {cevir("Satış Geçmişi")}
          </button>
          <button className="btn btn-p" type="button" onClick={() => setYeniAcik(true)}>
            <Plus />
            {cevir("Yeni Satış Süreci")}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-0 flex-[1_1_240px] sm:max-w-[300px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-silik" />
          <input className="inp pl-10" aria-label={cevir("Panoda ara")} placeholder={cevir("Müşteri veya süreç no")} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {yonetici && (
          <>
            <label className="sr-only-tr" htmlFor="ks">
              {cevir("Sorumlu")}
            </label>
            <select id="ks" className="inp w-auto min-w-[190px] flex-[1_1_190px] sm:flex-none" value={sorumlu} onChange={(e) => setSorumlu(e.target.value)}>
              <option value="">{cevir("Tüm satış yöneticileri")}</option>
              <option value="-">{cevir("Atanmamış")}</option>
              {satiscilar.map((s) => (
                <option key={s.id} value={s.id}>
                  {cevir(s.ad_soyad)}
                </option>
              ))}
            </select>
          </>
        )}
        <label className="sr-only-tr" htmlFor="ki">
          {cevir("İş ortağı")}
        </label>
        <select id="ki" className="inp w-auto min-w-[170px] flex-[1_1_170px] sm:flex-none" value={ortak} onChange={(e) => setOrtak(e.target.value)}>
          <option value="">{cevir("Tüm iş ortakları")}</option>
          {ortaklar.map((o) => (
            <option key={o}>{cevir(o)}</option>
          ))}
        </select>
        <span className="flex-1" />
        <span className="text-[13px] text-soluk">
          {cevir("{0} aktif süreç · teklif toplamı {1}", gorunen.filter((k) => k.acik).length, toplamTeklif ? tl(toplamTeklif) : "—")}
        </span>
      </div>

      {gorunum === "pano" ? (
        <>
          <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
            <div className="flex min-w-max items-start gap-3">
              {panoAsamalari.map((a) => {
                const kolon = gorunen.filter((k) => k.asama_id === a.id);
                const toplam = kolon.reduce((t, k) => t + Number(k.teklif_tl_karsiligi ?? k.teklif_tutari ?? 0), 0);
                const sicak = uzerinde === a.id && !!surukle;
                const sonraki = panoAsamalari.find((x) => x.sira === a.sira + 1);
                return (
                  <section
                    key={a.id}
                    aria-label={cevir(a.ad)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (uzerinde !== a.id) setUzerinde(a.id);
                    }}
                    onDragLeave={() => setUzerinde(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      birak(a);
                    }}
                    className="flex w-[264px] flex-none flex-col gap-2 rounded-[14px] border-2 p-2.5"
                    style={{ background: sicak ? "#FFF8EB" : "#EBEDF2", borderColor: sicak ? "#C9A86A" : "transparent" }}
                  >
                    <header className="flex items-center justify-between gap-2 px-1 pt-0.5">
                      <span className="flex items-center gap-2 text-[13px] font-bold">
                        <span className="h-2 w-2 rounded-full" style={{ background: asamaRengi(a.sira) }} />
                        {a.sira}. {cevir(a.ad)}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-ikincil">{kolon.length}</span>
                    </header>
                    <p className="m-0 px-1 text-xs text-soluk">{cevir(toplam ? `Toplam ${tl(toplam)}` : "—")}</p>
                    {kolon.map((k) => {
                      const [y, eski] = yas(k.asama_tarihi, simdi);
                      return (
                        <article
                          key={k.id}
                          draggable
                          onDragStart={(e) => {
                            try {
                              e.dataTransfer.setData("text/plain", k.id);
                              e.dataTransfer.effectAllowed = "move";
                            } catch {}
                            setSurukle(k.id);
                          }}
                          onDragEnd={() => {
                            setSurukle(null);
                            setUzerinde(null);
                          }}
                          className="cursor-grab rounded-xl border border-cizgi bg-white p-3 shadow-kart active:cursor-grabbing"
                          style={{ opacity: surukle === k.id ? 0.45 : 1 }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link href={`/musteriler/${k.musteri_id}`} draggable={false} className="text-sm font-bold text-metin no-underline hover:underline">
                              {cevir(k.ad_soyad)}
                            </Link>
                            <span className="text-[11px] text-silik">{cevir(surecNo(k.surec_no))}</span>
                          </div>
                          <div className="mt-1 text-[13px] text-ikincil">{cevir(k.hizmet ?? "Hizmet belirtilmedi")}</div>
                          <div className="mt-2 flex items-center justify-between text-[13px]">
                            <strong>{k.teklif_tutari ? cevir(paraBicim(Number(k.teklif_tutari), k.teklif_para_birimi ?? "TRY", false)) : <span className="font-normal text-silik">{cevir("Teklif yok")}</span>}</strong>
                            <span className={eski ? "font-semibold text-[#9A4A0B]" : "text-soluk"}>{cevir(y)}</span>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-cizgi-acik pt-2.5">
                            <span className="flex min-w-0 items-center gap-2">
                              {k.sorumlu_adi ? <Avatar ad={k.sorumlu_adi} boyut={24} /> : <span className="h-6 w-6 rounded-full border border-dashed border-silik" title={cevir("Atanmamış")} />}
                              <span className="truncate text-xs text-soluk">{cevir(k.is_ortagi_adi ?? KAYNAK_ADI[k.kaynak])}</span>
                            </span>
                            {sonraki && (
                              <button
                                type="button"
                                className="grid h-7 w-7 flex-none place-items-center rounded-lg border border-cizgi bg-white text-ikincil hover:bg-zemin"
                                aria-label={cevir(`${k.ad_soyad}: ${sonraki.ad} aşamasına taşı`)}
                                title={cevir(`${sonraki.ad} aşamasına taşı`)}
                                onClick={() => tasi(k, sonraki)}
                              >
                                <ChevronRight className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                    {kolon.length === 0 && <p className="m-0 rounded-[10px] border border-dashed border-girdi px-2 py-5 text-center text-xs text-silik">{cevir("Kart yok · buraya bırakın")}</p>}
                  </section>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {kayipAsamalari.map((a) => {
              const sicak = uzerinde === a.id && !!surukle;
              return (
                <div
                  key={a.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (uzerinde !== a.id) setUzerinde(a.id);
                  }}
                  onDragLeave={() => setUzerinde(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    birak(a);
                  }}
                  className="flex items-center gap-3 rounded-[14px] border-2 border-dashed px-4 py-3.5"
                  style={{ borderColor: sicak ? "#B42318" : "#E7B7B1", background: sicak ? "#FBE7E5" : "#FFFBFA" }}
                >
                  <XCircle className="h-5 w-5 flex-none text-hata" />
                  <span>
                    <span className="block text-sm font-bold">
                      {cevir(a.ad)} <span className="font-normal text-soluk">{cevir("· bu ay {0}", kayipSayisi[a.ad] ?? 0)}</span>
                    </span>
                    <span className="block text-xs text-soluk">{cevir("Kartı buraya bırakın. Neden girilmesi zorunludur.")}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="tb">
              <thead>
                <tr>
                  <th>{cevir("Müşteri")}</th>
                  <th>{cevir("Süreç")}</th>
                  <th>{cevir("Hizmet")}</th>
                  <th>{cevir("Aşama")}</th>
                  <th>{cevir("Teklif")}</th>
                  <th>{cevir("Sorumlu")}</th>
                  <th>{cevir("Aşamada")}</th>
                  <th>{cevir("Aşama değiştir")}</th>
                </tr>
              </thead>
              <tbody>
                {gorunen.map((k) => (
                  <tr key={k.id}>
                    <td>
                      <Link href={`/musteriler/${k.musteri_id}`} className="font-semibold text-metin no-underline hover:underline">
                        {cevir(k.ad_soyad)}
                      </Link>
                    </td>
                    <td className="text-soluk">{cevir(surecNo(k.surec_no))}</td>
                    <td>{cevir(k.hizmet ?? "—")}</td>
                    <td>
                      <span className={`tag ${asamaSinifi(k.sira, k.grup)}`}>{cevir(k.asama_adi)}</span>
                    </td>
                    <td>{cevir(k.teklif_tutari ? paraBicim(Number(k.teklif_tutari), k.teklif_para_birimi ?? "TRY", false) : "—")}</td>
                    <td>{cevir(k.sorumlu_adi ?? "—")}</td>
                    <td>{cevir(yas(k.asama_tarihi, simdi)[0])}</td>
                    <td>
                      <label className="sr-only-tr" htmlFor={`as-${k.id}`}>
                        {cevir("{0} aşaması", k.ad_soyad)}
                      </label>
                      <select
                        id={`as-${k.id}`}
                        className="inp h-8 w-[190px]"
                        value={k.asama_id}
                        onChange={(e) => {
                          const h = asamalar.find((a) => a.id === Number(e.target.value));
                          if (!h) return;
                          if (h.grup === "kayip") {
                            setNeden("");
                            setAciklama("");
                            setDenendi(false);
                            setKayip({ kart: k, asama: h });
                          } else tasi(k, h);
                        }}
                      >
                        {asamalar.map((a) => (
                          <option key={a.id} value={a.id}>
                            {cevir(a.ad)}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
                {gorunen.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-soluk">
                      {cevir("Gösterilecek süreç yok.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* KAYIP / İPTAL NEDENİ */}
      <Pencere
        acik={!!kayip}
        kapat={() => setKayip(null)}
        baslik={kayip ? `${kayip.kart.ad_soyad} · ${iptalMi ? "İptal nedeni" : "Kayıp nedeni"}` : ""}
        aciklama="Süreç kapatılır ve müşteri kaydı korunur. Daha sonra aynı müşteri için yeni satış süreci açılabilir."
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setKayip(null)}>
              {cevir("Vazgeç")}
            </button>
            <button
              className="btn btn-d"
              type="button"
              onClick={() => {
                setDenendi(true);
                if (!neden || !kayip) return;
                tasi(kayip.kart, kayip.asama, aciklama.trim() ? `${neden}: ${aciklama.trim()}` : neden);
                setKayip(null);
              }}
            >
              {cevir(iptalMi ? "İptal Olarak Kapat" : "Kaybedildi Olarak Kapat")}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="lbl" htmlFor="lr">
              {cevir("Neden ")}<span className="req">*</span>
            </label>
            <select id="lr" className="inp" value={neden} onChange={(e) => setNeden(e.target.value)} aria-invalid={denendi && !neden}>
              <option value="">{cevir("Seçin")}</option>
              {(iptalMi ? IPTAL_NEDENLERI : KAYIP_NEDENLERI).map((r) => (
                <option key={r}>{cevir(r)}</option>
              ))}
            </select>
            {denendi && !neden && <p className="errm">{cevir("Kayıp ve iptal nedenleri zorunludur.")}</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="la">
              {cevir("Açıklama")}
            </label>
            <textarea id="la" className="inp" placeholder={cevir("İsteğe bağlı kısa not")} value={aciklama} onChange={(e) => setAciklama(e.target.value)} />
          </div>
        </div>
      </Pencere>

      {/* SATIŞ GEÇMİŞİ */}
      <Cekmece acik={gecmisAcik} kapat={() => setGecmisAcik(false)} baslik="Satış Geçmişi" aciklama="Son 50 aşama değişikliği" genislik={440}>
        {gecmis.length === 0 ? (
          <p className="m-0 text-sm text-soluk">{cevir("Henüz aşama değişikliği yok.")}</p>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-0 p-0">
            {gecmis.map((l) => (
              <li key={l.id} className="flex gap-3 border-b border-cizgi-acik py-3 last:border-0">
                <span className="mt-1.5 h-2.5 w-2.5 flex-none rounded-full" style={{ background: l.yeni_grup === "kayip" ? "#B42318" : asamaRengi(l.yeni_sira) }} />
                <span className="text-[13px] leading-relaxed">
                  <strong>{cevir(l.ad_soyad)}</strong> · {cevir(l.onceki_asama)} → <strong>{cevir(l.yeni_asama)}</strong>
                  {l.aciklama && <span className="block text-soluk">{cevir("Neden: {0}", l.aciklama)}</span>}
                  <span className="block text-xs text-silik">
                    {cevir(l.degistiren_adi ?? "Sistem")} · {cevir(tarihSaat(l.created_at))}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Cekmece>

      {yeniAcik && <YeniSurecPenceresi kapat={() => setYeniAcik(false)} satiscilar={satiscilar} bildir={(m) => setBilgi({ m })} />}

      {bilgi && (
        <div
          role="status"
          className={`fixed bottom-24 right-4 z-[60] max-w-[420px] rounded-xl px-[18px] py-3.5 text-sm shadow-acilir sm:bottom-6 sm:right-6 ${bilgi.hata ? "bg-hata text-white" : "bg-lacivert-900 text-white"}`}
        >
          {cevir(bilgi.m)}
        </div>
      )}
    </>
  );
}

function YeniSurecPenceresi({
  kapat,
  satiscilar,
  bildir,
}: {
  kapat: () => void;
  satiscilar: { id: string; ad_soyad: string }[];
  bildir: (m: string) => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sonuclar, setSonuclar] = useState<{ id: string; musteri_no: number; ad_soyad: string; telefon: string }[]>([]);
  const [secili, setSecili] = useState<{ id: string; ad_soyad: string } | null>(null);
  const [hizmet, setHizmet] = useState("");
  const [sorumlu, setSorumlu] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();

  useEffect(() => {
    if (secili) return;
    let iptal = false;
    const z = setTimeout(async () => {
      const s = await musteriAra(q);
      if (!iptal) setSonuclar(s);
    }, 250);
    return () => {
      iptal = true;
      clearTimeout(z);
    };
  }, [q, secili]);

  return (
    <Pencere
      acik
      kapat={kapat}
      baslik="Yeni satış süreci"
      aciklama="Mevcut bir müşteri için yeni hizmet talebi açın. Yeni müşteri için önce müşteri kaydı oluşturun."
      genislik={520}
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            {cevir("Vazgeç")}
          </button>
          <button
            className="btn btn-p"
            type="button"
            disabled={!secili || bekliyor}
            onClick={() =>
              baslat(async () => {
                if (!secili) return;
                setHata("");
                const s = await surecAc(secili.id, hizmet, sorumlu);
                if ("hata" in s) setHata(s.hata);
                else {
                  kapat();
                  bildir(`${secili.ad_soyad} için yeni satış süreci açıldı.`);
                  router.refresh();
                }
              })
            }
          >
            {cevir("Süreci Aç")}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <label className="lbl" htmlFor="ys-m">
            {cevir("Müşteri ")}<span className="req">*</span>
          </label>
          {secili ? (
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-girdi px-3 py-2 text-sm">
              <strong>{cevir(secili.ad_soyad)}</strong>
              <button type="button" className="btn btn-t btn-sm" onClick={() => setSecili(null)}>
                {cevir("Değiştir")}
              </button>
            </div>
          ) : (
            <>
              <input id="ys-m" className="inp" placeholder={cevir("Ad veya telefon ile arayın")} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
              {sonuclar.length > 0 && (
                <ul className="m-0 mt-1.5 list-none rounded-[10px] border border-cizgi p-1">
                  {sonuclar.map((m) => (
                    <li key={m.id}>
                      <button type="button" className="mi justify-between" onClick={() => setSecili(m)}>
                        <span>{cevir(m.ad_soyad)}</span>
                        <span className="text-xs text-soluk">{cevir(musteriNo(m.musteri_no))}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {q.trim().length >= 2 && sonuclar.length === 0 && (
                <p className="hint">
                  {cevir("Eşleşen aktif müşteri yok. ")}<Link href="/musteriler?yeni=1">{cevir("Yeni müşteri oluşturun")}</Link>.
                </p>
              )}
            </>
          )}
        </div>
        <div>
          <label className="lbl" htmlFor="ys-h2">
            {cevir("İlgilendiği işlem")}
          </label>
          <input id="ys-h2" className="inp" value={hizmet} onChange={(e) => setHizmet(e.target.value)} placeholder={cevir("Örn. DHI 3.000 greft")} />
        </div>
        {satiscilar.length > 0 && (
          <div>
            <label className="lbl" htmlFor="ys-s2">
              {cevir("Sorumlu")}
            </label>
            <select id="ys-s2" className="inp" value={sorumlu} onChange={(e) => setSorumlu(e.target.value)}>
              <option value="">{cevir("Müşterinin sorumlusu")}</option>
              {satiscilar.map((s) => (
                <option key={s.id} value={s.id}>
                  {cevir(s.ad_soyad)}
                </option>
              ))}
            </select>
          </div>
        )}
        {hata && <p className="errm m-0">{cevir(hata)}</p>}
      </div>
    </Pencere>
  );
}
