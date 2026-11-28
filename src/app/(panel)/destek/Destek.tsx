"use client";

import { useEffect, useState, useTransition } from "react";
import { ChevronDown, LifeBuoy } from "lucide-react";
import { destekGonder, destekYanitla } from "@/lib/eylemler/destek";
import { destekNo, tarih, tarihSaat } from "@/lib/etiketler";
import { Cekmece, useBilgi } from "@/components/pencere";
import { BosDurum, SayfaBasligi } from "@/components/ui";

export type Talep = {
  id: string;
  talep_no: number;
  kullanici_id: string;
  tur: string;
  modul: string;
  etki: string | null;
  baslik: string;
  aciklama: string;
  adimlar: string | null;
  sayfa: string | null;
  tarayici: string | null;
  durum: string;
  yanit: string | null;
  created_at: string;
  updated_at: string;
  kullanici: string;
};

const TURLER: [string, string][] = [
  ["Hata", "Bir şey beklendiği gibi çalışmıyor"],
  ["Öneri", "Yeni özellik veya iyileştirme"],
  ["Soru", "Kullanım hakkında yardım"],
  ["Erişim talebi", "Bir ekran veya işlem için yetki"],
];
const DURUM: Record<string, [string, string]> = {
  acik: ["Açık", "t-blue"],
  inceleniyor: ["İnceleniyor", "t-orange"],
  planlandi: ["Planlandı", "t-gold"],
  cozuldu: ["Çözüldü", "t-green"],
};
const SSS: [string, string][] = [
  ["Şifremi unuttum, ne yapmalıyım?", "Giriş ekranındaki “Şifremi unuttum” bağlantısıyla talep oluşturun. Yöneticiniz size 24 saat geçerli yenileme bağlantısı iletir."],
  ["Havuzdaki adayın telefonunu neden göremiyorum?", "Telefon numarası adayı sahiplendiğinizde açılır. Aynı adayı aynı anda yalnızca bir satış yöneticisi sahiplenebilir."],
  ["Onaylanan tahsilatı nasıl düzeltirim?", "Onaylı kayıt değiştirilemez. Yöneticinizden düzeltme kaydı açmasını isteyin; iki kayıt da işlem geçmişinde kalır."],
  ["Bir ekranı neden göremiyorum?", "Rolünüz o modülü kapsamıyor olabilir. “Erişim talebi” türünde talep oluşturun."],
];
const BOS = { tur: "Hata", modul: "", etki: "İşimi engelliyor", baslik: "", aciklama: "", adimlar: "" };

function tarayiciAdi(ua: string) {
  const t = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Tarayıcı";
  const s = /Windows/.test(ua) ? "Windows" : /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return s ? `${t} · ${s}` : t;
}

export function Destek({
  talepler,
  benimId,
  kim,
  yonetici,
  moduller,
  simdi,
}: {
  talepler: Talep[];
  benimId: string;
  kim: string;
  yonetici: boolean;
  moduller: string[];
  simdi: number;
}) {
  const [f, setF] = useState(BOS);
  const [denendi, setDenendi] = useState(false);
  const [acik, setAcik] = useState<string | null>(null);
  const [ortam, setOrtam] = useState({ sayfa: "", tarayici: "" });
  const [gorunum, setGorunum] = useState<"benim" | "gelen">("benim");
  const [secili, setSecili] = useState<Talep | null>(null);
  const [yanit, setYanit] = useState({ durum: "acik", metin: "" });
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();

  useEffect(() => {
    let sayfa = "";
    try {
      const r = document.referrer ? new URL(document.referrer) : null;
      if (r && r.origin === location.origin && r.pathname !== "/destek") sayfa = r.pathname;
    } catch {}
    // Tarayıcı bilgisi yalnızca istemcide okunabilir
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrtam({ sayfa, tarayici: tarayiciAdi(navigator.userAgent) });
  }, []);

  const kotu = { modul: !f.modul, baslik: !f.baslik.trim(), aciklama: f.aciklama.trim().length < 20 };
  const benim = talepler.filter((t) => t.kullanici_id === benimId);
  const acikGelen = talepler.filter((t) => t.durum !== "cozuldu").length;
  const hata = f.tur === "Hata";

  const gonder = (e: React.FormEvent) => {
    e.preventDefault();
    setDenendi(true);
    if (kotu.modul || kotu.baslik || kotu.aciklama) return;
    baslat(async () => {
      const s = await destekGonder({ ...f, sayfa: ortam.sayfa, tarayici: ortam.tarayici });
      if ("hata" in s) {
        bilgi.goster(s.hata);
        return;
      }
      bilgi.goster(`${destekNo(s.veri!.no)} numaralı talebiniz oluşturuldu.`);
      setF(BOS);
      setDenendi(false);
      setGorunum("benim");
    });
  };

  const liste = gorunum === "benim" ? benim : talepler;

  return (
    <>
      <SayfaBasligi
        baslik="Destek ve Hata Bildirimi"
        aciklama="Karşılaştığınız hatayı, öneriyi veya erişim ihtiyacını bildirin. Talepler sistem yöneticisine iletilir."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Destek ve Hata Bildirimi" }]}
      />
      <div className="flex flex-wrap items-start gap-5">
        <form className="card flex min-w-0 flex-[1_1_520px] flex-col gap-[18px] p-[22px]" onSubmit={gonder} noValidate>
          <h2 className="m-0 text-base font-semibold">Yeni talep</h2>
          <fieldset className="m-0 border-0 p-0">
            <legend className="lbl">
              Talep türü <span className="req">*</span>
            </legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {TURLER.map(([ad, aciklama]) => {
                const on = f.tur === ad;
                return (
                  <label
                    key={ad}
                    className={`flex cursor-pointer flex-col gap-0.5 rounded-xl border px-3.5 py-3 ${on ? "border-lacivert-900 bg-[#F8F9FB]" : "border-cizgi bg-white"}`}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <input type="radio" name="tur" className="h-4 w-4 accent-lacivert-900" checked={on} onChange={() => setF({ ...f, tur: ad })} />
                      {ad}
                    </span>
                    <span className="pl-6 text-xs text-soluk">{aciklama}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="lbl" htmlFor="m-mod">
                İlgili modül <span className="req">*</span>
              </label>
              <select id="m-mod" className="inp" value={f.modul} aria-invalid={(denendi && kotu.modul) || undefined} onChange={(e) => setF({ ...f, modul: e.target.value })}>
                <option value="">Seçin</option>
                {moduller.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              {denendi && kotu.modul && <p className="errm">Modül seçin.</p>}
            </div>
            {hata && (
              <div>
                <label className="lbl" htmlFor="m-etki">
                  Etki düzeyi
                </label>
                <select id="m-etki" className="inp" value={f.etki} onChange={(e) => setF({ ...f, etki: e.target.value })}>
                  <option>İşimi engelliyor</option>
                  <option>Zorlaştırıyor</option>
                  <option>Küçük sorun</option>
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="lbl" htmlFor="m-bas">
              Başlık <span className="req">*</span>
            </label>
            <input
              id="m-bas"
              className="inp"
              value={f.baslik}
              maxLength={160}
              aria-invalid={(denendi && kotu.baslik) || undefined}
              onChange={(e) => setF({ ...f, baslik: e.target.value })}
              placeholder={hata ? "Örn. Teklif kaydederken hata alıyorum" : f.tur === "Erişim talebi" ? "Örn. Komisyon raporunu görüntüleme" : "Kısa başlık"}
            />
            {denendi && kotu.baslik && <p className="errm">Kısa bir başlık yazın.</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="m-ac">
              Açıklama <span className="req">*</span>
            </label>
            <textarea
              id="m-ac"
              className="inp min-h-[110px] py-2.5"
              value={f.aciklama}
              aria-invalid={(denendi && kotu.aciklama) || undefined}
              onChange={(e) => setF({ ...f, aciklama: e.target.value })}
              placeholder={hata ? "Ne yapmaya çalışıyordunuz, ne oldu, ne bekliyordunuz?" : "Ayrıntıları yazın"}
            />
            {denendi && kotu.aciklama ? <p className="errm">Açıklama en az 20 karakter olmalıdır.</p> : <p className="hint">{f.aciklama.trim().length}/20 karakter en az</p>}
          </div>
          {hata && (
            <div>
              <label className="lbl" htmlFor="m-adim">
                Hatayı tekrarlama adımları
              </label>
              <textarea
                id="m-adim"
                className="inp min-h-[90px] py-2.5"
                value={f.adimlar}
                onChange={(e) => setF({ ...f, adimlar: e.target.value })}
                placeholder={"1. Müşteriler sayfasını açtım\n2. …"}
              />
              <p className="hint">Müşteri telefonu veya özel not gibi bilgileri yazmayın.</p>
            </div>
          )}
          <details className="rounded-[10px] bg-zemin px-3.5 py-2.5 text-[13px]">
            <summary className="cursor-pointer font-semibold text-ikincil">Talebe otomatik eklenecek bilgiler</summary>
            <dl className="m-0 mt-2 grid grid-cols-[90px_1fr] gap-x-3 gap-y-1 text-soluk">
              <dt>Kullanıcı</dt>
              <dd className="m-0 text-metin">{kim}</dd>
              <dt>Sayfa</dt>
              <dd className="m-0 text-metin">{ortam.sayfa || "Destek ve Hata Bildirimi"}</dd>
              <dt>Tarayıcı</dt>
              <dd className="m-0 text-metin">{ortam.tarayici || "—"}</dd>
              <dt>Zaman</dt>
              <dd className="m-0 text-metin">{tarih(new Date(simdi).toISOString())}</dd>
            </dl>
          </details>
          <div className="flex justify-end gap-2.5">
            <button
              className="btn btn-s"
              type="button"
              onClick={() => {
                setF(BOS);
                setDenendi(false);
              }}
            >
              Temizle
            </button>
            <button className="btn btn-p" type="submit" disabled={bekliyor}>
              {bekliyor ? "Gönderiliyor…" : "Talebi Gönder"}
            </button>
          </div>
        </form>

        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-5">
          <section className="card overflow-hidden" aria-labelledby="tl">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-2 pt-5">
              <h2 id="tl" className="m-0 text-base font-semibold">
                {gorunum === "benim" ? "Taleplerim" : "Gelen talepler"}
              </h2>
              {yonetici && (
                <div className="flex rounded-[10px] bg-zemin p-0.5 text-[13px] font-semibold" role="group" aria-label="Talep listesi">
                  <button type="button" aria-pressed={gorunum === "benim"} className={`rounded-lg px-3 py-1.5 ${gorunum === "benim" ? "bg-white shadow-sm" : "text-soluk"}`} onClick={() => setGorunum("benim")}>
                    Taleplerim
                  </button>
                  <button type="button" aria-pressed={gorunum === "gelen"} className={`rounded-lg px-3 py-1.5 ${gorunum === "gelen" ? "bg-white shadow-sm" : "text-soluk"}`} onClick={() => setGorunum("gelen")}>
                    Tümü {acikGelen > 0 && <span className="ml-1 rounded-full bg-altin-500 px-1.5 text-[11px] text-lacivert-900">{acikGelen}</span>}
                  </button>
                </div>
              )}
            </div>
            {liste.length === 0 ? (
              <BosDurum baslik="Henüz talep yok" aciklama="Gönderdiğiniz talepler ve yanıtları burada görünür." ikon={<LifeBuoy className="h-[26px] w-[26px]" />} />
            ) : (
              <ul className="m-0 flex max-h-[560px] flex-col overflow-y-auto p-0">
                {liste.map((t) => {
                  const [durumAdi, sinif] = DURUM[t.durum] ?? [t.durum, "t-gray"];
                  const genis = acik === t.id;
                  return (
                    <li key={t.id} className={`list-none border-t border-cizgi ${genis ? "bg-[#FFFCF5]" : ""}`}>
                      <button type="button" className="flex w-full flex-col gap-1 px-5 py-3.5 text-left" aria-expanded={genis} onClick={() => setAcik(genis ? null : t.id)}>
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold">{t.baslik}</span>
                          <span className="flex flex-none items-center gap-1.5">
                            <span className={`tag ${sinif}`}>{durumAdi}</span>
                            <ChevronDown className={`h-4 w-4 text-silik transition-transform ${genis ? "rotate-180" : ""}`} />
                          </span>
                        </span>
                        <span className="text-xs text-soluk">
                          {destekNo(t.talep_no)} · {t.tur} · {t.modul} · {tarih(t.created_at)}
                          {gorunum === "gelen" && ` · ${t.kullanici}`}
                        </span>
                      </button>
                      {genis && (
                        <div className="flex flex-col gap-2 px-5 pb-4 text-[13px]">
                          <p className="m-0 whitespace-pre-line text-ikincil">{t.aciklama}</p>
                          {t.adimlar && <p className="m-0 whitespace-pre-line rounded-lg bg-zemin px-3 py-2 text-ikincil">{t.adimlar}</p>}
                          <p className="m-0 rounded-lg border border-cizgi bg-white px-3 py-2">
                            <strong>Yanıt:</strong> {t.yanit ?? "Talebiniz alındı. En geç 1 iş günü içinde yanıtlanacak."}
                          </p>
                          {yonetici && (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs text-soluk">
                                {t.etki && `${t.etki} · `}
                                {t.sayfa && `${t.sayfa} · `}
                                {t.tarayici}
                              </span>
                              <button
                                className="btn btn-s btn-sm"
                                type="button"
                                onClick={() => {
                                  setYanit({ durum: t.durum === "acik" ? "inceleniyor" : t.durum, metin: t.yanit ?? "" });
                                  setSecili(t);
                                }}
                              >
                                Yanıtla
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card p-5" aria-labelledby="sss">
            <h2 id="sss" className="m-0 mb-2 text-base font-semibold">
              Sık sorulanlar
            </h2>
            {SSS.map(([s, c]) => (
              <details key={s} className="border-t border-cizgi py-3 first-of-type:border-t-0">
                <summary className="cursor-pointer text-sm font-semibold">{s}</summary>
                <p className="m-0 mt-2 text-[13px] leading-normal text-soluk">{c}</p>
              </details>
            ))}
          </section>
        </div>
      </div>

      <Cekmece
        acik={!!secili}
        kapat={() => !bekliyor && setSecili(null)}
        baslik={secili ? `${destekNo(secili.talep_no)} · ${secili.baslik}` : ""}
        aciklama={secili ? `${secili.kullanici} · ${secili.tur} · ${secili.modul} · ${tarihSaat(secili.created_at)}` : undefined}
        genislik={480}
        form={{
          onSubmit: (e) => {
            e.preventDefault();
            baslat(async () => {
              if (!secili) return;
              const s = await destekYanitla(secili.id, yanit.durum, yanit.metin);
              if ("hata" in s) bilgi.goster(s.hata);
              else {
                setSecili(null);
                bilgi.goster("Yanıt kaydedildi. Talep sahibine bildirim gönderildi.");
              }
            });
          },
        }}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setSecili(null)} disabled={bekliyor}>
              Vazgeç
            </button>
            <button className="btn btn-p" type="submit" disabled={bekliyor}>
              {bekliyor ? "Kaydediliyor…" : "Yanıtı Kaydet"}
            </button>
          </>
        }
      >
        {secili && (
          <div className="flex flex-col gap-4">
            <p className="m-0 whitespace-pre-line rounded-[10px] bg-zemin px-3.5 py-3 text-[13px] text-ikincil">{secili.aciklama}</p>
            <div>
              <label className="lbl" htmlFor="y-durum">
                Durum
              </label>
              <select id="y-durum" className="inp" value={yanit.durum} onChange={(e) => setYanit({ ...yanit, durum: e.target.value })}>
                {Object.entries(DURUM).map(([k, [ad]]) => (
                  <option key={k} value={k}>
                    {ad}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="lbl" htmlFor="y-metin">
                Yanıt
              </label>
              <textarea id="y-metin" className="inp min-h-[120px] py-2.5" value={yanit.metin} onChange={(e) => setYanit({ ...yanit, metin: e.target.value })} />
              <p className="hint">Talep sahibi yanıtı Taleplerim listesinde görür ve bildirim alır.</p>
            </div>
          </div>
        )}
      </Cekmece>
      {bilgi.bilesen}
    </>
  );
}
