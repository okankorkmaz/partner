"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, UserPlus } from "lucide-react";
import { itirazEt, musteriYonlendir } from "@/lib/eylemler/ortak";
import { Pencere, useBilgi } from "@/components/pencere";
import { BosDurum } from "@/components/ui";
import { QrKodu } from "@/components/qr/QrKodu";
import { YONLENDIRME_DURUM, komisyonDegeri, komisyonEtiketi, odemeNo, tarih, tl } from "@/lib/etiketler";
import { cevir, yerel } from "@/lib/i18n";

export type IsOrtagiPaneliVeri = {
  ortak: { ad: string; yetkili: string; durum: string; kod: string };
  subeler: { id: string; ad: string }[];
  anlasma: { model: string; tutar: number | null; yuzde: number | null; aciklama: string | null } | null;
  kartlar: { toplam: number; bu_ay: number; bu_ay_satis: number; bekleyen: number; hak_edilen: number; yil_odenen: number; son_odeme: string | null };
  yonlendirmeler: { id: string; ad: string; sube: string | null; created_at: string; genel_durum: string; komisyon: string | null }[];
  komisyonlar: { id: string; ad: string; tutar: number; durum: string; itiraz_acik: boolean; itiraz_sonucu: string | null; satis_tarihi: string | null; created_at: string }[];
  odemeler: { odeme_no: number; tarih: string; yontem: string; tutar: number; adet: number }[];
};

const ITIRAZ_NEDENLERI = ["Tutar hatalı", "Hasta benim yönlendirmem", "Ödeme gecikti", "Diğer"];
const ISLEMLER = ["Saç ekimi", "Sakal ekimi", "Kaş ekimi", "Bilmiyor"];

/** İş ortağı (berber) ana sayfası: yönlendirmeler, komisyonlar ve ödemeler. */
export function IsOrtagiPaneli({ veri }: { veri: IsOrtagiPaneliVeri }) {
  const k = veri.kartlar;
  const [yonlendir, setYonlendir] = useState(false);
  const [itiraz, setItiraz] = useState<{ id: string; ad: string } | null>(null);
  const bilgi = useBilgi();
  const aktif = veri.ortak.durum === "aktif" || veri.ortak.durum === "davet_bekliyor";
  const donusum = k.bu_ay ? ((k.bu_ay_satis / k.bu_ay) * 100).toLocaleString(yerel(), { maximumFractionDigits: 1 }) : "0";
  const subeMetni = veri.subeler.length ? `${veri.subeler.map((s) => s.ad).join(" ve ")} ${veri.subeler.length > 1 ? "şubeleri" : "şubesi"}.` : "";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-baslik m-0 mb-1.5 text-2xl font-extrabold leading-tight sm:text-[28px]">{cevir("Ana Sayfa")}</h1>
          <p className="m-0 text-sm text-soluk">
            {cevir("Hoş geldiniz {0}. {1}{2}", veri.ortak.yetkili, veri.ortak.ad, subeMetni ? ` · ${subeMetni}` : "")}
          </p>
        </div>
        <button className="btn btn-g" type="button" onClick={() => setYonlendir(true)} disabled={!aktif} title={cevir(aktif ? undefined : "İş ortaklığınız askıda olduğu için yönlendirme yapılamaz.")}>
          <UserPlus />
          {cevir("Hasta Yönlendir")}
        </button>
      </div>
      {!aktif && (
        <div role="status" className="uyari">
          {cevir("İş ortaklığınız şu an askıda veya sona erdi. Mevcut yönlendirmelerinizi ve komisyonlarınızı görebilirsiniz; yeni yönlendirme yapılamaz.")}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Kart ad="Bu ay yönlendirdiğim" deger={String(k.bu_ay)} not={`toplam ${k.toplam} yönlendirme`} />
        <Kart ad="Satışa dönen · bu ay" deger={String(k.bu_ay_satis)} not={`%${donusum} dönüşüm`} notSinif="font-semibold text-[#166A45]" />
        <div className="card flex flex-col gap-1 border-lacivert-900 bg-lacivert-900 p-5 text-white">
          <span className="text-[13px] font-medium text-yan-metin">{cevir("Bekleyen komisyon")}</span>
          <span className="h-baslik my-1 text-[30px] font-extrabold leading-[1.1] text-[#E2CFA6]">{cevir(tl(k.bekleyen))}</span>
          <span className="text-xs text-yan-metin">{cevir(k.hak_edilen ? `${tl(k.hak_edilen)} hak edildi, ödeme bekliyor` : "Hak edilmiş ödeme yok")}</span>
        </div>
        <Kart ad="Bu yıl ödenen" deger={tl(k.yil_odenen)} not={k.son_odeme ? `son ödeme ${tarih(k.son_odeme)}` : "Henüz ödeme yok"} />
      </div>

      {aktif && veri.ortak.kod && (
        <QrKodu
          kod={veri.ortak.kod}
          ortak={veri.ortak.ad}
          baslik="QR kodum"
          aciklama="Saç ekimi düşünen hastanız bu kodu telefon kamerasıyla okutup formu doldurduğunda başvuru sizin yönlendirmeniz olarak sisteme düşer ve satış ekibi hastayı arar. Kodu yazdırıp dükkanınıza asabilirsiniz."
        />
      )}

      <section id="yonlendirmeler" className="card overflow-hidden" aria-labelledby="ym">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 id="ym" className="m-0 text-base font-semibold">
            {cevir("Yönlendirdiğim hastalar")}
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-soluk">
            <Lock className="h-3.5 w-3.5" />
            {cevir("Görüşme detayları, fiyatlar ve satış notları gizlidir.")}
          </span>
        </div>
        {veri.yonlendirmeler.length === 0 ? (
          <BosDurum baslik="Henüz yönlendirme yok" aciklama="“Hasta Yönlendir” ile ilk hastanızı gönderin. Satış ekibi en geç 24 saat içinde arar." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tb">
              <thead>
                <tr>
                  <th>{cevir("Hasta")}</th>
                  <th>{cevir("Şube")}</th>
                  <th>{cevir("Yönlendirme tarihi")}</th>
                  <th>{cevir("Genel durum")}</th>
                  <th>{cevir("Komisyon")}</th>
                </tr>
              </thead>
              <tbody>
                {veri.yonlendirmeler.map((r) => {
                  const [d, ds] = YONLENDIRME_DURUM[r.genel_durum] ?? ["—", "t-gray"];
                  const [kd, ks] = r.komisyon ? komisyonEtiketi(r.komisyon.split(":")[0], r.komisyon.endsWith(":itiraz")) : ["—", "t-gray"];
                  return (
                    <tr key={r.id}>
                      <td className="font-semibold">{cevir(r.ad)}</td>
                      <td>{cevir(r.sube ?? "—")}</td>
                      <td>{cevir(tarih(r.created_at))}</td>
                      <td>
                        <span className={`tag ${ds}`}>{cevir(d)}</span>
                      </td>
                      <td>{r.komisyon ? <span className={`tag ${ks}`}>{cevir(kd)}</span> : <span className="text-silik">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="m-0 border-t border-cizgi px-5 py-3 text-xs text-soluk">{cevir("Genel durumlar: Değerlendiriliyor · Randevu Aşamasında · Satış Gerçekleşti · Sonuçlanmadı")}</p>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section id="komisyonlar" className="card overflow-hidden" aria-labelledby="km">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <h2 id="km" className="m-0 text-base font-semibold">
              {cevir("Komisyonlarım")}
            </h2>
            {!veri.anlasma && aktif && <span className="text-[13px] text-soluk">{cevir("Komisyon anlaşmanız henüz tanımlanmadı; ekibimiz sizinle görüşüp girecek.")}</span>}
            {veri.anlasma && <span className="text-[13px] text-soluk">{cevir("Anlaşma: {0}", komisyonDegeri(veri.anlasma.model, veri.anlasma.tutar, veri.anlasma.yuzde, veri.anlasma.aciklama))}</span>}
          </div>
          {veri.komisyonlar.length === 0 ? (
            <p className="m-0 px-5 pb-5 text-sm text-soluk">{cevir("Satışı onaylanan yönlendirmeleriniz için komisyon kaydı burada görünür.")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="tb">
                <thead>
                  <tr>
                    <th>{cevir("Hasta")}</th>
                    <th className="num">{cevir("Tutar")}</th>
                    <th>{cevir("Durum")}</th>
                    <th>
                      <span className="sr-only-tr">{cevir("İşlemler")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {veri.komisyonlar.map((h) => {
                    const [d, s] = komisyonEtiketi(h.durum, h.itiraz_acik);
                    const itirazEdilebilir = !h.itiraz_acik && !h.itiraz_sonucu && (h.durum === "bekleyen" || h.durum === "hak_edildi");
                    return (
                      <tr key={h.id}>
                        <td className="font-semibold">
                          {cevir(h.ad)}
                          <div className="text-xs font-normal text-soluk">{cevir(h.satis_tarihi ? `Satış ${tarih(h.satis_tarihi)}` : tarih(h.created_at))}</div>
                          {h.itiraz_sonucu && <div className="max-w-[260px] whitespace-normal text-xs font-normal text-soluk">{cevir("İtiraz sonucu: {0}", h.itiraz_sonucu)}</div>}
                        </td>
                        <td className="num font-semibold">{cevir(tl(h.tutar))}</td>
                        <td>
                          <span className={`tag ${s}`}>{cevir(d)}</span>
                        </td>
                        <td className="text-right">
                          {itirazEdilebilir && (
                            <button className="btn btn-t btn-sm" type="button" onClick={() => setItiraz({ id: h.id, ad: h.ad })}>
                              {cevir("İtiraz Et")}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section id="odemeler" className="card p-5" aria-labelledby="so">
          <h2 id="so" className="m-0 mb-2 text-base font-semibold">
            {cevir("Son ödemeler")}
          </h2>
          {veri.odemeler.length === 0 ? (
            <p className="m-0 text-sm text-soluk">{cevir("Henüz ödeme yapılmadı.")}</p>
          ) : (
            veri.odemeler.map((p) => (
              <div key={p.odeme_no} className="flex items-center justify-between gap-3 border-b border-cizgi-acik py-3 text-sm">
                <span>
                  <span className="block font-semibold">
                    {cevir("{0} · {1} komisyon", odemeNo(p.odeme_no), p.adet)}
                  </span>
                  <span className="block text-xs text-soluk">
                    {cevir(tarih(p.tarih))} · {cevir(p.yontem)}
                  </span>
                </span>
                <strong className="tabular-nums">{cevir(tl(p.tutar))}</strong>
              </div>
            ))
          )}
          <p className="m-0 mt-3 text-xs text-soluk">{cevir("Ödemeler her ayın ilk iş günü, bir önceki ay hak edilen komisyonlar için yapılır.")}</p>
        </section>
      </div>

      {yonlendir && <YonlendirPenceresi subeler={veri.subeler} kapat={() => setYonlendir(false)} bitti={bilgi.goster} />}
      {itiraz && <ItirazPenceresi komisyon={itiraz} kapat={() => setItiraz(null)} bitti={bilgi.goster} />}
      {bilgi.bilesen}
    </>
  );
}

function Kart({ ad, deger, not, notSinif }: { ad: string; deger: string; not?: string; notSinif?: string }) {
  return (
    <div className="card flex flex-col gap-1 p-5">
      <span className="text-[13px] font-medium text-soluk">{cevir(ad)}</span>
      <span className="h-baslik my-1 text-[30px] font-extrabold leading-[1.1]">{cevir(deger)}</span>
      {not && <span className={`text-xs ${notSinif ?? "text-soluk"}`}>{cevir(not)}</span>}
    </div>
  );
}

function YonlendirPenceresi({ subeler, kapat, bitti }: { subeler: { id: string; ad: string }[]; kapat: () => void; bitti: (m: string) => void }) {
  const router = useRouter();
  const [f, setF] = useState({ ad_soyad: "", telefon: "", sube: subeler[0]?.id ?? "", talep: ISLEMLER[0], not: "" });
  const [onay, setOnay] = useState(false);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const telOk = /^0?5\d{9}$/.test(f.telefon.replace(/\D/g, ""));
  const e = { ad: !f.ad_soyad.trim(), tel: !telOk, onay: !onay };
  const gonder = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (e.ad || e.tel || e.onay) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const r = await musteriYonlendir(f);
      if ("hata" in r) return setHata(r.hata);
      kapat();
      router.refresh();
      bitti(r.veri?.durum === "olusturuldu" ? `${f.ad_soyad.trim()} yönlendirildi. Satış ekibi en geç 24 saat içinde arayacak.` : "Bu telefonla kayıtlı bir hasta var. Satış ekibi bilgilendirildi.");
    });
  };
  return (
    <Pencere acik kapat={kapat} genislik={520} baslik="Hasta yönlendir" aciklama="Satış ekibi hastayla en geç 24 saat içinde iletişime geçer.">
      <form id="yonlendir-formu" onSubmit={gonder} noValidate className="flex flex-col gap-3.5">
        <div>
          <label className="lbl" htmlFor="yn-ad">
            {cevir("Ad soyad ")}<span className="req">*</span>
          </label>
          <input id="yn-ad" className="inp" aria-invalid={denendi && e.ad} value={f.ad_soyad} onChange={(ev) => setF({ ...f, ad_soyad: ev.target.value })} />
          {denendi && e.ad && <p className="errm">{cevir("Ad soyad zorunludur.")}</p>}
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="lbl" htmlFor="yn-tel">
              {cevir("Telefon ")}<span className="req">*</span>
            </label>
            <input id="yn-tel" className="inp" inputMode="tel" placeholder={cevir("05XX XXX XX XX")} aria-invalid={denendi && e.tel} value={f.telefon} onChange={(ev) => setF({ ...f, telefon: ev.target.value })} />
            {denendi && e.tel && <p className="errm">{cevir("Geçerli bir telefon girin.")}</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="yn-sube">
              {cevir("Şube")}
            </label>
            <select id="yn-sube" className="inp" value={f.sube} onChange={(ev) => setF({ ...f, sube: ev.target.value })}>
              {subeler.map((s) => (
                <option key={s.id} value={s.id}>
                  {cevir(s.ad)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="lbl" htmlFor="yn-islem">
            {cevir("İlgilendiği işlem")}
          </label>
          <select id="yn-islem" className="inp" value={f.talep} onChange={(ev) => setF({ ...f, talep: ev.target.value })}>
            {ISLEMLER.map((i) => (
              <option key={i}>{cevir(i)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="yn-not">
            {cevir("Not")}
          </label>
          <textarea id="yn-not" className="inp" placeholder={cevir("Uygun arama saati vb.")} value={f.not} onChange={(ev) => setF({ ...f, not: ev.target.value })} />
        </div>
        <div>
          <label className="flex items-start gap-2.5 text-sm leading-normal">
            <input type="checkbox" checked={onay} onChange={(ev) => setOnay(ev.target.checked)} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" />
            <span>
              {cevir("Hastadan iletişim bilgilerini paylaşma onayı aldım. ")}<span className="req">*</span>
            </span>
          </label>
          {denendi && e.onay && <p className="errm">{cevir("Hasta onayı olmadan yönlendirme yapılamaz.")}</p>}
        </div>
        {hata && (
          <p role="alert" className="errm m-0">
            {cevir(hata)}
          </p>
        )}
      </form>
      <div className="flex justify-end gap-2.5 py-5">
        <button className="btn btn-s" type="button" onClick={kapat}>
          {cevir("Vazgeç")}
        </button>
        <button className="btn btn-p" type="submit" form="yonlendir-formu" disabled={bekliyor}>
          {cevir("Yönlendirmeyi Gönder")}
        </button>
      </div>
    </Pencere>
  );
}

function ItirazPenceresi({ komisyon, kapat, bitti }: { komisyon: { id: string; ad: string }; kapat: () => void; bitti: (m: string) => void }) {
  const router = useRouter();
  const [neden, setNeden] = useState(ITIRAZ_NEDENLERI[0]);
  const [aciklama, setAciklama] = useState("");
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const gonder = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!aciklama.trim()) return setDenendi(true);
    baslat(async () => {
      const r = await itirazEt(komisyon.id, neden, aciklama);
      if ("hata" in r) return setHata(r.hata);
      kapat();
      router.refresh();
      bitti("İtirazınız iletildi. Yönetici inceleyip size dönüş yapacak.");
    });
  };
  return (
    <Pencere acik kapat={kapat} baslik="Komisyon itirazı" aciklama={`${komisyon.ad} için komisyon kaydına itiraz ediyorsunuz.`}>
      <form id="itiraz-formu" onSubmit={gonder} noValidate className="flex flex-col gap-3.5">
        <div>
          <label className="lbl" htmlFor="it-neden">
            {cevir("İtiraz nedeni ")}<span className="req">*</span>
          </label>
          <select id="it-neden" className="inp" value={neden} onChange={(ev) => setNeden(ev.target.value)}>
            {ITIRAZ_NEDENLERI.map((n) => (
              <option key={n}>{cevir(n)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="it-aciklama">
            {cevir("Açıklama ")}<span className="req">*</span>
          </label>
          <textarea id="it-aciklama" className="inp" aria-invalid={denendi && !aciklama.trim()} value={aciklama} onChange={(ev) => setAciklama(ev.target.value)} />
          {denendi && !aciklama.trim() && <p className="errm">{cevir("Kısa bir açıklama yazın.")}</p>}
        </div>
        {hata && (
          <p role="alert" className="errm m-0">
            {cevir(hata)}
          </p>
        )}
      </form>
      <div className="flex justify-end gap-2.5 py-5">
        <button className="btn btn-s" type="button" onClick={kapat}>
          {cevir("Vazgeç")}
        </button>
        <button className="btn btn-p" type="submit" form="itiraz-formu" disabled={bekliyor}>
          {cevir("İtirazı Gönder")}
        </button>
      </div>
    </Pencere>
  );
}
