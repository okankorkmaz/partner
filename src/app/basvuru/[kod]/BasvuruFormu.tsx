"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { BasariSimgesi } from "@/components/kimlik/KimlikKart";
import { basvuruGonder } from "@/lib/eylemler/basvuru";

const ISLEMLER = ["Saç ekimi", "Sakal ekimi", "Kaş ekimi", "Henüz karar vermedim"];
const ZAMANLAR = ["En kısa sürede", "3 ay içinde", "12 ay içinde", "Sadece bilgi almak istiyorum"];

export function BasvuruFormu({ kod, ortak }: { kod: string; ortak: string }) {
  const [f, setF] = useState({ ad_soyad: "", telefon: "", talep: ISLEMLER[0], zaman: ZAMANLAR[0], not: "", web_sitesi: "" });
  const [kvkk, setKvkk] = useState(false);
  const [metinAcik, setMetinAcik] = useState(false);
  const acilis = useRef(0);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bitti, setBitti] = useState(false);
  const [bekliyor, baslat] = useTransition();

  useEffect(() => {
    acilis.current = Date.now();
  }, []);

  const rakam = f.telefon.replace(/\D/g, "");
  const e = { ad: f.ad_soyad.trim().length < 3, tel: rakam.length < 10 || rakam.length > 15, kvkk: !kvkk };

  const gonder = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (e.ad || e.tel || e.kvkk) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const r = await basvuruGonder({ kod, ...f, kvkk, acilis: acilis.current });
      if ("hata" in r) return setHata(r.hata);
      setBitti(true);
    });
  };

  if (bitti) {
    return (
      <div className="py-4 text-center" role="status">
        <BasariSimgesi />
        <h1 className="h-baslik m-0 mb-2 text-2xl font-extrabold">Teşekkürler, başvurunuz alındı</h1>
        <p className="m-0 text-sm leading-relaxed text-soluk">
          Uzman ekibimiz en kısa sürede <strong className="text-metin">{f.telefon.trim()}</strong> numarasından sizinle iletişime geçecek.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={gonder} noValidate className="flex flex-col gap-4" aria-label="Başvuru formu">
      <div>
        <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-altin-metin">{ortak} yönlendirmesi</p>
        <h1 className="h-baslik m-0 mb-1.5 text-2xl font-extrabold leading-tight">Ücretsiz saç analizi</h1>
        <p className="m-0 text-sm leading-relaxed text-soluk">Bilgilerinizi bırakın, uzman ekibimiz sizi arayarak ücretsiz ön değerlendirme yapsın.</p>
      </div>

      <div>
        <label className="lbl" htmlFor="b-ad">
          Ad soyad <span className="req">*</span>
        </label>
        <input id="b-ad" className="inp" autoComplete="name" aria-invalid={denendi && e.ad} value={f.ad_soyad} onChange={(ev) => setF({ ...f, ad_soyad: ev.target.value })} />
        {denendi && e.ad && <p className="errm">Adınızı ve soyadınızı yazın.</p>}
      </div>
      <div>
        <label className="lbl" htmlFor="b-tel">
          Telefon <span className="req">*</span>
        </label>
        <input id="b-tel" className="inp" type="tel" inputMode="tel" autoComplete="tel" placeholder="05XX XXX XX XX" aria-invalid={denendi && e.tel} value={f.telefon} onChange={(ev) => setF({ ...f, telefon: ev.target.value })} />
        {denendi && e.tel && <p className="errm">Geçerli bir telefon numarası yazın.</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="lbl" htmlFor="b-islem">
            İlgilendiğiniz işlem
          </label>
          <select id="b-islem" className="inp" value={f.talep} onChange={(ev) => setF({ ...f, talep: ev.target.value })}>
            {ISLEMLER.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="b-zaman">
            Ne zaman düşünüyorsunuz?
          </label>
          <select id="b-zaman" className="inp" value={f.zaman} onChange={(ev) => setF({ ...f, zaman: ev.target.value })}>
            {ZAMANLAR.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="lbl" htmlFor="b-not">
          Not <span className="font-normal text-soluk">(isteğe bağlı)</span>
        </label>
        <textarea id="b-not" className="inp" maxLength={1000} placeholder="Uygun arama saati, sorularınız vb." value={f.not} onChange={(ev) => setF({ ...f, not: ev.target.value })} />
      </div>

      {/* Bal küpü: ekran okuyucu ve klavyeden gizli */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="b-web">Web sitesi</label>
        <input id="b-web" tabIndex={-1} autoComplete="off" value={f.web_sitesi} onChange={(ev) => setF({ ...f, web_sitesi: ev.target.value })} />
      </div>

      <div>
        <label className="flex items-start gap-2.5 text-sm leading-normal">
          <input type="checkbox" checked={kvkk} onChange={(ev) => setKvkk(ev.target.checked)} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" aria-invalid={denendi && e.kvkk} />
          <span>
            Kişisel verilerimin, benimle iletişime geçilmesi ve ön değerlendirme yapılması amacıyla işlenmesine ilişkin{" "}
            <button type="button" className="font-semibold text-lacivert-900 underline" onClick={() => setMetinAcik(!metinAcik)} aria-expanded={metinAcik}>
              aydınlatma metnini
            </button>{" "}
            okudum ve onaylıyorum. <span className="req">*</span>
          </span>
        </label>
        {denendi && e.kvkk && <p className="errm">Devam etmek için onay vermeniz gerekir.</p>}
        {metinAcik && (
          <div className="mt-2.5 rounded-lg border border-cizgi bg-zemin p-3 text-xs leading-relaxed text-soluk">
            <p className="m-0 mb-1.5 font-semibold text-metin">KVKK Aydınlatma Metni</p>
            <p className="m-0 mb-1.5">
              6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında; adınız, telefon numaranız ve formda paylaştığınız bilgiler, yalnızca sizinle iletişime geçmek, saç ekimi
              ön değerlendirmesi yapmak ve randevu süreçlerini yürütmek amacıyla işlenir.
            </p>
            <p className="m-0 mb-1.5">
              Bilgileriniz, sizi yönlendiren iş ortağımızla yalnızca yönlendirme ve hak ediş takibi için gerekli olduğu ölçüde (adınızın kısaltması ve süreç durumu) paylaşılır; başka
              üçüncü kişilere aktarılmaz.
            </p>
            <p className="m-0">Kanunun 11. maddesindeki haklarınızı (bilgi talep etme, düzeltme, silme vb.) kliniğimize başvurarak kullanabilirsiniz.</p>
          </div>
        )}
      </div>

      {hata && (
        <p role="alert" className="errm m-0">
          {hata}
        </p>
      )}
      <button className="btn btn-p w-full justify-center" type="submit" disabled={bekliyor}>
        {bekliyor ? "Gönderiliyor…" : "Başvurumu Gönder"}
      </button>
    </form>
  );
}
