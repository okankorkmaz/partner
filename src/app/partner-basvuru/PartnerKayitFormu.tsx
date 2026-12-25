"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Building2, Eye, EyeOff, QrCode, Scissors, Sparkles, SquarePlay } from "lucide-react";
import { BasariSimgesi } from "@/components/kimlik/KimlikKart";
import { Secenek } from "@/app/basvuru/[kod]/BasvuruFormu";
import { partnerKayitOl } from "@/lib/eylemler/partnerKayit";
import { PARTNER_ISLETME_TURU } from "@/lib/etiketler";
import { aktifDil, cevir, resmiMetinTurkce } from "@/lib/i18n";
import { SIFRE_KURAL_METNI, sifreHatasi } from "@/lib/sifre";
import { telefonGecerli, telefonNormallestir } from "@/lib/telefon";
import { ulkeSecenekleri, VARSAYILAN_ULKE } from "@/lib/ulkeler";

const SIMGE: Record<string, React.ReactNode> = {
  berber: <Scissors className="h-5 w-5" />,
  guzellik_merkezi: <Sparkles className="h-5 w-5" />,
  influencer: <SquarePlay className="h-5 w-5" />,
  diger: <Building2 className="h-5 w-5" />,
};

/** Broşür QR kodundan açılan iş ortağı üyelik formu (tek sayfa). Hesap hemen açılır. */
export function PartnerKayitFormu({ kaynak, marka, klinik }: { kaynak: string; marka: string; klinik: string | null }) {
  const [f, setF] = useState({ isletme_turu: "", isletme_adi: "", ad_soyad: "", telefon: "", ulke: VARSAYILAN_ULKE, sehir: "", sifre: "", web_sitesi: "" });
  const [kvkk, setKvkk] = useState(false);
  const resmiMetinDili = resmiMetinTurkce(aktifDil()) ? "tr" : undefined;
  const [metinAcik, setMetinAcik] = useState(false);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [sonuc, setSonuc] = useState<{ girisli: boolean } | null>(null);
  const [goster, setGoster] = useState(false);
  const [bekliyor, baslat] = useTransition();
  const acilis = useRef(0);
  const ulkeler = useMemo(() => ulkeSecenekleri(), []);

  useEffect(() => {
    acilis.current = Date.now();
  }, []);

  const telTamam = telefonGecerli(f.telefon);
  const sifreSorunu = telTamam && f.sifre.includes(telefonNormallestir(f.telefon)) ? "Şifre telefon numaranızı içermemelidir." : sifreHatasi(f.sifre);
  const e = {
    tur: !f.isletme_turu,
    isletme: f.isletme_adi.trim().length < 2,
    ad: f.ad_soyad.trim().length < 3,
    tel: !telTamam,
    sehir: !f.sehir.trim(),
    sifre: !!sifreSorunu,
    kvkk: !kvkk,
  };

  const gonder = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (Object.values(e).some(Boolean)) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const r = await partnerKayitOl({ ...f, kaynak, klinik, kvkk, acilis: acilis.current });
      if ("hata" in r) return setHata(r.hata);
      setSonuc(r);
    });
  };

  if (sonuc) {
    return (
      <div className="py-4 text-center" role="status">
        <BasariSimgesi />
        <h1 className="h-baslik m-0 mb-2 text-2xl font-extrabold">{cevir("Üyeliğiniz açıldı")}</h1>
        <p className="m-0 text-sm leading-relaxed text-soluk">
          {cevir("QR kodunuz panelinizde hazır. Yazdırıp işletmenize asın veya telefonunuzdan müşterilerinize okutun.")}
        </p>
        <p className="m-0 my-5 rounded-lg bg-zemin px-3 py-2.5 text-sm">
          {cevir("Giriş adınız: {0}", f.telefon.trim())}
          <span className="mt-0.5 block text-xs text-soluk">{cevir("Sonraki girişlerinizde bu telefon numarasını ve belirlediğiniz şifreyi kullanın.")}</span>
        </p>
        {sonuc.girisli ? (
          // Tam sayfa geçişi: yeni oturum çereziyle panel baştan yüklenir.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a className="btn btn-p btn-tam" href="/">
            <QrCode />
            {cevir("QR kodumu göster")}
          </a>
        ) : (
          <Link className="btn btn-p btn-tam" href="/giris">
            {cevir("Giriş Yap")}
          </Link>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={gonder} noValidate className="flex flex-col gap-4" aria-label={cevir("İş ortağı üyelik formu")}>
      <div>
        <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-altin-metin">{cevir("{0} iş ortaklığı", marka)}</p>
        <h1 className="h-baslik m-0 text-xl font-extrabold leading-tight">{cevir("Partnerimiz olun")}</h1>
        <p className="m-0 mt-1 text-sm text-soluk">{cevir("Üyeliğinizi açın, kendi QR kodunuzu hemen alın. Müşterileriniz okuttukça başvurular size yazılır, her başarılı işlemden komisyon kazanırsınız.")}</p>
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
        <label className="lbl" htmlFor="pb-sifre">
          {cevir("Şifre belirleyin ")}<span className="req">*</span>
        </label>
        <div className="relative">
          <input id="pb-sifre" className="inp pr-[52px]" type={goster ? "text" : "password"} autoComplete="new-password" maxLength={72} aria-describedby="pb-sifre-kural" aria-invalid={denendi && e.sifre} value={f.sifre} onChange={(ev) => setF({ ...f, sifre: ev.target.value })} />
          <button type="button" onClick={() => setGoster(!goster)} aria-label={cevir(goster ? "Şifreyi gizle" : "Şifreyi göster")} className="absolute right-1.5 top-[3px] grid h-[34px] w-9 place-items-center rounded-lg text-soluk">
            {goster ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
          </button>
        </div>
        <p id="pb-sifre-kural" className="hint">{cevir(SIFRE_KURAL_METNI)}</p>
        {denendi && sifreSorunu && <p className="errm">{cevir(sifreSorunu)}</p>}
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
            {cevir("Kişisel verilerimin iş ortaklığı hesabımın açılması ve benimle iletişime geçilmesi için işlenmesine ilişkin")}{" "}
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
                {cevir("6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında; adınız, telefon numaranız ve işletme bilgileriniz yalnızca iş ortaklığı hesabınızı açmak, sizinle iletişime geçmek ve iş ortaklığı sürecini yürütmek amacıyla işlenir.")}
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
        {cevir(bekliyor ? "Hesap oluşturuluyor…" : "Üyeliğimi Aç")}
      </button>
      <p className="m-0 text-center text-sm text-soluk">
        {cevir("Zaten üye misiniz?")} <Link href="/giris" className="font-semibold">{cevir("Giriş Yap")}</Link>
      </p>
    </form>
  );
}
