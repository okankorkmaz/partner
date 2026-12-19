"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Building2, Scissors, Sparkles, SquarePlay } from "lucide-react";
import { BasariSimgesi } from "@/components/kimlik/KimlikKart";
import { Secenek } from "@/app/basvuru/[kod]/BasvuruFormu";
import { partnerBasvuruGonder } from "@/lib/eylemler/partnerBasvuru";
import { PARTNER_ISLETME_TURU } from "@/lib/etiketler";
import { aktifDil, cevir } from "@/lib/i18n";
import { ulkeSecenekleri, VARSAYILAN_ULKE } from "@/lib/ulkeler";

const SIMGE: Record<string, React.ReactNode> = {
  berber: <Scissors className="h-5 w-5" />,
  guzellik_merkezi: <Sparkles className="h-5 w-5" />,
  influencer: <SquarePlay className="h-5 w-5" />,
  diger: <Building2 className="h-5 w-5" />,
};

/** Broşür QR kodundan açılan partner başvuru formu (tek sayfa). */
export function PartnerBasvuruFormu({ kaynak, marka, klinik }: { kaynak: string; marka: string; klinik: string | null }) {
  const [f, setF] = useState({ isletme_turu: "", isletme_adi: "", ad_soyad: "", telefon: "", ulke: VARSAYILAN_ULKE, sehir: "", not: "", web_sitesi: "" });
  const [kvkk, setKvkk] = useState(false);
  const resmiMetinDili = aktifDil() === "de" ? "tr" : undefined;
  const [metinAcik, setMetinAcik] = useState(false);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bitti, setBitti] = useState(false);
  const [bekliyor, baslat] = useTransition();
  const acilis = useRef(0);
  const ulkeler = useMemo(() => ulkeSecenekleri(), []);

  useEffect(() => {
    acilis.current = Date.now();
  }, []);

  const rakam = f.telefon.replace(/\D/g, "");
  const e = {
    tur: !f.isletme_turu,
    isletme: f.isletme_adi.trim().length < 2,
    ad: f.ad_soyad.trim().length < 3,
    tel: rakam.length < 10 || rakam.length > 15,
    sehir: !f.sehir.trim(),
    kvkk: !kvkk,
  };

  const gonder = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (Object.values(e).some(Boolean)) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const r = await partnerBasvuruGonder({ ...f, kaynak, klinik, kvkk, acilis: acilis.current });
      if ("hata" in r) return setHata(r.hata);
      setBitti(true);
    });
  };

  if (bitti) {
    return (
      <div className="py-4 text-center" role="status">
        <BasariSimgesi />
        <h1 className="h-baslik m-0 mb-2 text-2xl font-extrabold">{cevir("Teşekkürler, başvurunuz alındı")}</h1>
        <p className="m-0 text-sm leading-relaxed text-soluk">
          {cevir("İş birliği ekibimiz en kısa sürede {0} numarasından sizinle iletişime geçecek.", f.telefon.trim())}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={gonder} noValidate className="flex flex-col gap-4" aria-label={cevir("Partner başvuru formu")}>
      <div>
        <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-altin-metin">{cevir("{0} iş ortaklığı", marka)}</p>
        <h1 className="h-baslik m-0 text-xl font-extrabold leading-tight">{cevir("Partnerimiz olun")}</h1>
        <p className="m-0 mt-1 text-sm text-soluk">{cevir("Müşterilerinizi veya takipçilerinizi bize yönlendirin, her başarılı işlemden komisyon kazanın. Formu doldurun, ekibimiz sizi arasın.")}</p>
      </div>

      <fieldset className="m-0 border-0 p-0">
        <legend className="lbl">
          {cevir("Partner türü ")}<span className="req">*</span>
        </legend>
        <div className="grid grid-cols-1 gap-2.5 min-[440px]:grid-cols-2">
          {Object.entries(PARTNER_ISLETME_TURU).map(([k, ad]) => (
            <Secenek key={k} secili={f.isletme_turu === k} onClick={() => setF({ ...f, isletme_turu: k })} className="flex items-center gap-2.5 py-3 pl-3 pr-7 text-left">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-zemin text-lacivert-900">{SIMGE[k]}</span>
              <span className="min-w-0 break-words text-sm font-semibold leading-tight">{cevir(ad)}</span>
            </Secenek>
          ))}
        </div>
        {denendi && e.tur && <p className="errm">{cevir("İşletme türünü seçin.")}</p>}
      </fieldset>

      <div>
        <label className="lbl" htmlFor="pb-is">
          {cevir(f.isletme_turu === "influencer" ? "Kanal / hesap adı " : "İşletme adı ")}<span className="req">*</span>
        </label>
        <input id="pb-is" className="inp" autoComplete="organization" aria-invalid={denendi && e.isletme} value={f.isletme_adi} onChange={(ev) => setF({ ...f, isletme_adi: ev.target.value })} />
        {denendi && e.isletme && <p className="errm">{cevir(f.isletme_turu === "influencer" ? "Kanal veya hesap adını yazın." : "İşletme adını yazın.")}</p>}
      </div>
      <div>
        <label className="lbl" htmlFor="pb-ad">
          {cevir("Yetkili ad soyad ")}<span className="req">*</span>
        </label>
        <input id="pb-ad" className="inp" autoComplete="name" aria-invalid={denendi && e.ad} value={f.ad_soyad} onChange={(ev) => setF({ ...f, ad_soyad: ev.target.value })} />
        {denendi && e.ad && <p className="errm">{cevir("Adınızı ve soyadınızı yazın.")}</p>}
      </div>
      <div>
        <label className="lbl" htmlFor="pb-tel">
          {cevir("Telefon ")}<span className="req">*</span>
        </label>
        <input id="pb-tel" className="inp" type="tel" inputMode="tel" autoComplete="tel" placeholder={cevir("05XX XXX XX XX")} aria-invalid={denendi && e.tel} value={f.telefon} onChange={(ev) => setF({ ...f, telefon: ev.target.value })} />
        {denendi && e.tel && <p className="errm">{cevir("Geçerli bir telefon numarası yazın.")}</p>}
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label className="lbl" htmlFor="pb-ul">
            {cevir("Ülke ")}<span className="req">*</span>
          </label>
          <select id="pb-ul" className="inp" value={f.ulke} onChange={(ev) => setF({ ...f, ulke: ev.target.value })}>
            {ulkeler.map((u) => (
              // Ülke adları Intl verisinden gelir; sunucu ile tarayıcı arasında farklı olabilir.
              <option key={u.kod} value={u.kod} suppressHydrationWarning>
                {u.ad}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="pb-se">
            {cevir("Şehir ")}<span className="req">*</span>
          </label>
          <input id="pb-se" className="inp" autoComplete="address-level2" aria-invalid={denendi && e.sehir} value={f.sehir} onChange={(ev) => setF({ ...f, sehir: ev.target.value })} />
          {denendi && e.sehir && <p className="errm">{cevir("Şehir yazın.")}</p>}
        </div>
      </div>
      <div>
        <label className="lbl" htmlFor="pb-not">
          {cevir("Not ")}<span className="font-normal text-soluk">{cevir("(isteğe bağlı)")}</span>
        </label>
        <textarea id="pb-not" className="inp" maxLength={1000} placeholder={cevir("Uygun arama saati, ilçe / adres, sorularınız vb.")} value={f.not} onChange={(ev) => setF({ ...f, not: ev.target.value })} />
      </div>

      {/* Bal küpü: ekran okuyucu ve klavyeden gizli */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="pb-web">{cevir("Web sitesi")}</label>
        <input id="pb-web" tabIndex={-1} autoComplete="off" value={f.web_sitesi} onChange={(ev) => setF({ ...f, web_sitesi: ev.target.value })} />
      </div>

      <div>
        {resmiMetinDili && <p className="m-0 mb-2 text-xs text-soluk">{cevir("Başvuru formundaki resmî aydınlatma ve rıza metinleri Türkçedir. Açıklamaya ihtiyacınız varsa kliniğe danışın.")}</p>}
        <label className="flex items-start gap-2.5 text-sm leading-normal">
          <input type="checkbox" checked={kvkk} onChange={(ev) => setKvkk(ev.target.checked)} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" aria-invalid={denendi && e.kvkk} />
          <span>
            {cevir("Kişisel verilerimin iş birliği amacıyla benimle iletişime geçilmesi için işlenmesine ilişkin")}{" "}
            <button type="button" className="font-semibold text-lacivert-900 underline" onClick={() => setMetinAcik(!metinAcik)} aria-expanded={metinAcik}>
              {cevir("aydınlatma metnini")}
            </button>{" "}
            {cevir("okudum ve kabul ediyorum.")} <span className="req">*</span>
          </span>
        </label>
        {denendi && e.kvkk && <p className="errm">{cevir("Devam etmek için onay vermeniz gerekir.")}</p>}
        {metinAcik && (
          <div className="mt-2.5 rounded-lg border border-cizgi bg-zemin p-3 text-xs leading-relaxed text-soluk">
            <p className="m-0 mb-1.5 font-semibold text-metin">{cevir("KVKK Aydınlatma Metni")}</p>
            <div lang={resmiMetinDili}>
              <p className="m-0 mb-1.5">
                {cevir("6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında; adınız, telefon numaranız, işletme bilgileriniz ve formdaki notunuz yalnızca sizinle iş ortaklığı hakkında iletişime geçmek ve iş ortaklığı sürecini yürütmek amacıyla işlenir.")}
              </p>
              <p className="m-0 mb-1.5">{cevir("Bilgileriniz üçüncü kişilere aktarılmaz; iş ortaklığı kurulmazsa makul süre sonunda silinir.")}</p>
              <p className="m-0">{cevir("Kanunun 11. maddesindeki haklarınızı (bilgi talep etme, düzeltme, silme vb.) kliniğimize başvurarak kullanabilirsiniz.")}</p>
            </div>
          </div>
        )}
      </div>

      {hata && (
        <p role="alert" className="errm m-0">
          {cevir(hata)}
        </p>
      )}
      <button className="btn btn-p w-full justify-center" type="submit" disabled={bekliyor}>
        {cevir(bekliyor ? "Gönderiliyor…" : "Başvurumu Gönder")}
      </button>
    </form>
  );
}
