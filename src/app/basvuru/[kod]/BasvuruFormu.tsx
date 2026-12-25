"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, X } from "lucide-react";
import { BasariSimgesi } from "@/components/kimlik/KimlikKart";
import { basvuruGonder } from "@/lib/eylemler/basvuru";
import { FOTO_ACILARI, FOTO_KOVASI, FOTO_TURLERI } from "@/lib/etiketler";
import { supabaseTarayici } from "@/lib/supabase/tarayici";
import { aktifDil, cevir, resmiMetinTurkce } from "@/lib/i18n";

const ADIMLAR = ["Cinsiyet", "Dökülme tipi", "Dökülme süresi", "Zamanlama", "Fotoğraflar", "İletişim"] as const;

const NORWOOD_ACIKLAMA: Record<string, string> = {
  "1": "Dökülme yok veya çok az",
  "2": "Şakaklarda hafif açılma",
  "3": "Şakaklarda belirgin açılma",
  "4": "Ön açılma ve tepede seyrelme",
  "5": "Ön ve tepe genişlemiş",
  "6": "Ön ve tepe birleşmiş",
  "7": "Yalnızca yanlar ve ense",
};
const LUDWIG_ACIKLAMA: Record<string, string> = {
  "1": "Ayrımda hafif incelme",
  "2": "Tepede belirgin seyrelme",
  "3": "Tepede yaygın seyrelme",
};
const SURELER: [string, string][] = [
  ["0", "1 yıldan az"],
  ["2", "1–3 yıl"],
  ["4", "3–5 yıl"],
  ["7", "5–10 yıl"],
  ["10", "10 yıldan fazla"],
];
const ZAMANLAR: [string, string][] = [
  ["hemen", "En kısa sürede"],
  ["uc_ay", "3 ay içinde"],
  ["on_iki_ay", "12 ay içinde"],
  ["bilgi", "Sadece bilgi almak istiyorum"],
];
const ISLEMLER = ["Saç ekimi", "Sakal ekimi", "Kaş ekimi", "Henüz karar vermedim"];

/** Fotoğrafı en fazla 1600 piksele küçültüp JPEG yapar (mobil yüklemeyi hızlandırır). */
export async function kucult(f: File | Blob, azami = 1600): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(f);
    const oran = Math.min(1, azami / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * oran);
    c.height = Math.round(bmp.height * oran);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
    return b ?? f;
  } catch {
    return f;
  }
}

export function Secenek({ secili, onClick, children, className = "" }: { secili: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={secili}
      className={`relative rounded-xl border-2 bg-white transition-colors ${secili ? "border-lacivert-900 bg-lacivert-900/[0.03]" : "border-cizgi hover:border-altin-500"} ${className}`}
    >
      {secili && (
        <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-lacivert-900 text-white">
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
      )}
      {cevir(children)}
    </button>
  );
}

/** Tarayıcının saat dilimi (uluslararası hastalar için) */
export function saatDilimi() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

/** Saç ekimi başvurusu (mevcut akış). `geri` verilirse ilk adımda kategori seçimine dönülebilir. */
export function BasvuruFormu({ kod, ortak, geri }: { kod: string; ortak: string; geri?: () => void }) {
  const [adim, setAdim] = useState(0);
  const [f, setF] = useState({ cinsiyet: "", derece: "", sure: "", zaman: "", talep: ISLEMLER[0], ad_soyad: "", telefon: "", not: "", web_sitesi: "" });
  const [fotolar, setFotolar] = useState<Partial<Record<string, File>>>({});
  const [kvkk, setKvkk] = useState(false);
  const resmiMetinDili = resmiMetinTurkce(aktifDil()) ? "tr" : undefined;
  const [metinAcik, setMetinAcik] = useState(false);
  const acilis = useRef(0);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [fotoHata, setFotoHata] = useState("");
  const [bitti, setBitti] = useState<"" | "tamam" | "fotosuz">("");
  const [bekliyor, baslat] = useTransition();

  useEffect(() => {
    acilis.current = Date.now();
  }, []);
  const onizleme = useMemo(() => {
    const u: Record<string, string> = {};
    for (const [a, d] of Object.entries(fotolar)) if (d) u[a] = URL.createObjectURL(d);
    return u;
  }, [fotolar]);
  useEffect(() => () => Object.values(onizleme).forEach((x) => URL.revokeObjectURL(x)), [onizleme]);

  const sec = (alan: "cinsiyet" | "derece" | "sure" | "zaman", deger: string) => {
    setF((o) => ({ ...o, [alan]: deger, ...(alan === "cinsiyet" && o.cinsiyet !== deger ? { derece: "" } : {}) }));
    setAdim((a) => Math.min(a + 1, ADIMLAR.length - 1));
  };

  const rakam = f.telefon.replace(/\D/g, "");
  const e = { ad: f.ad_soyad.trim().length < 3, tel: rakam.length < 10 || rakam.length > 15, kvkk: !kvkk };

  const gonder = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (e.ad || e.tel || e.kvkk) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const r = await basvuruGonder({ kod, ...f, kvkk, acilis: acilis.current, fotolar: Object.keys(fotolar).filter((a) => fotolar[a]), kategori: "sac", saat_dilimi: saatDilimi() });
      if ("hata" in r) return setHata(r.hata);
      let eksik = false;
      if (r.yuklemeler?.length) {
        const depo = supabaseTarayici().storage.from(FOTO_KOVASI);
        const sonuc = await Promise.all(
          r.yuklemeler.map(async (y) => {
            const d = fotolar[y.aci];
            if (!d) return true;
            const veri = await kucult(d);
            const { error } = await depo.uploadToSignedUrl(y.yol, y.token, veri, { contentType: veri.type || d.type, upsert: true });
            return !error;
          }),
        );
        eksik = sonuc.some((x) => !x);
      }
      setBitti(eksik ? "fotosuz" : "tamam");
    });
  };

  if (bitti) {
    return (
      <div className="py-4 text-center" role="status">
        <BasariSimgesi />
        <h1 className="h-baslik m-0 mb-2 text-2xl font-extrabold">{cevir("Teşekkürler, başvurunuz alındı")}</h1>
        <p className="m-0 text-sm leading-relaxed text-soluk">
          {cevir("Uzman ekibimiz en kısa sürede ")}<strong className="text-metin">{cevir(f.telefon.trim())}</strong>{cevir(" numarasından sizinle iletişime geçecek.")}
        </p>
        {bitti === "fotosuz" && <p className="m-0 mt-3 text-xs text-soluk">{cevir("Fotoğraflarınızın bir kısmı yüklenemedi. Görüşme sırasında ekibimiz sizden tekrar isteyebilir.")}</p>}
      </div>
    );
  }

  const baslik = (b: string, a?: string) => (
    <div className="mb-4">
      <h2 className="h-baslik m-0 text-xl font-extrabold leading-tight">{cevir(b)}</h2>
      {a && <p className="m-0 mt-1 text-sm text-soluk">{cevir(a)}</p>}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-altin-metin">{cevir("Ücretsiz saç analizi · {0} iş birliğiyle", ortak)}</p>
        <div className="flex items-center justify-between gap-3 text-xs text-soluk">
          <span>
            {cevir("Adım {0} / {1} · {2}", adim + 1, ADIMLAR.length, ADIMLAR[adim])}
          </span>
          {(adim > 0 || geri) && (
            <button type="button" className="inline-flex items-center gap-1 font-semibold text-lacivert-900" onClick={() => (adim > 0 ? setAdim(adim - 1) : geri?.())}>
              <ArrowLeft className="h-3.5 w-3.5" />{cevir(" Geri")}
            </button>
          )}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cizgi-acik" role="progressbar" aria-valuemin={1} aria-valuemax={ADIMLAR.length} aria-valuenow={adim + 1} aria-label={cevir("Form ilerlemesi")}>
          <div className="h-full rounded-full bg-altin-500 transition-all" style={{ width: `${((adim + 1) / ADIMLAR.length) * 100}%` }} />
        </div>
      </div>

      {adim === 0 && (
        <section>
          {baslik("Cinsiyetiniz nedir?", "Dökülme tipleri kadın ve erkekte farklıdır.")}
          <div className="grid grid-cols-2 gap-3">
            {[
              ["erkek", "Erkek"],
              ["kadin", "Kadın"],
            ].map(([k, ad]) => (
              <Secenek key={k} secili={f.cinsiyet === k} onClick={() => sec("cinsiyet", k)} className="px-4 py-6 text-center">
                <span className="block text-base font-semibold">{cevir(ad)}</span>
              </Secenek>
            ))}
          </div>
        </section>
      )}

      {adim === 1 && (
        <section>
          {baslik("Saç dökülmeniz hangisine benziyor?", "Başınızı üstten düşünün; açık renkli bölgeler saçsız alanları gösterir.")}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {(f.cinsiyet === "kadin" ? ["1", "2", "3"] : ["1", "2", "3", "4", "5", "6", "7"]).map((d) => {
              const deger = f.cinsiyet === "kadin" ? `Ludwig ${d}` : d;
              return (
                <Secenek key={d} secili={f.derece === deger} onClick={() => sec("derece", deger)} className="flex flex-col items-center gap-1 p-2.5 pb-3">
                  <span className={`block w-full overflow-hidden rounded-lg bg-[#FFFBF5] ${f.cinsiyet === "kadin" ? "aspect-[343/569]" : "aspect-[308/262]"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/sac/${f.cinsiyet === "kadin" ? "ludwig" : "norwood"}-${d}.webp`} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </span>
                  <span className="text-sm font-semibold">{cevir("Evre {0}", d)}</span>
                  <span className="text-center text-xs leading-snug text-soluk">{cevir(f.cinsiyet === "kadin" ? LUDWIG_ACIKLAMA[d] : NORWOOD_ACIKLAMA[d])}</span>
                </Secenek>
              );
            })}
          </div>
          <button type="button" className="mt-3 text-sm font-semibold text-lacivert-900 underline" onClick={() => sec("derece", "")}>
            {cevir("Emin değilim, bu adımı atla")}
          </button>
        </section>
      )}

      {adim === 2 && (
        <section>
          {baslik("Ne zamandır saç dökülmesi yaşıyorsunuz?")}
          <div className="flex flex-col gap-2.5">
            {SURELER.map(([k, ad]) => (
              <Secenek key={k} secili={f.sure === k} onClick={() => sec("sure", k)} className="px-4 py-3.5 text-left">
                <span className="text-sm font-semibold">{cevir(ad)}</span>
              </Secenek>
            ))}
          </div>
        </section>
      )}

      {adim === 3 && (
        <section>
          {baslik("İşlemi ne zaman düşünüyorsunuz?")}
          <div className="mb-4">
            <label className="lbl" htmlFor="b-islem">
              {cevir("İlgilendiğiniz işlem")}
            </label>
            <select id="b-islem" className="inp" value={f.talep} onChange={(ev) => setF({ ...f, talep: ev.target.value })}>
              {ISLEMLER.map((i) => (
                <option key={i}>{cevir(i)}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2.5">
            {ZAMANLAR.map(([k, ad]) => (
              <Secenek key={k} secili={f.zaman === k} onClick={() => sec("zaman", k)} className="px-4 py-3.5 text-left">
                <span className="text-sm font-semibold">{cevir(ad)}</span>
              </Secenek>
            ))}
          </div>
        </section>
      )}

      {adim === 4 && (
        <section>
          {baslik("Fotoğraflarınızı ekleyin", "İsteğe bağlıdır. Fotoğraflar doktorumuzun daha doğru ön değerlendirme yapmasını sağlar ve yalnızca klinik ekibi tarafından görülür.")}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {FOTO_ACILARI.map(([aci, ad]) => (
              <div key={aci} className="flex flex-col gap-1">
                <label
                  htmlFor={`b-foto-${aci}`}
                  className="relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-girdi bg-zemin text-silik hover:border-lacivert-700"
                >
                  {onizleme[aci] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={onizleme[aci]} alt={cevir(`${ad} fotoğrafı`)} className="h-full w-full object-cover" />
                  ) : (
                    <>
                      <Camera className="h-6 w-6" />
                      <span className="text-xs">{cevir("Ekle")}</span>
                    </>
                  )}
                  <input
                    id={`b-foto-${aci}`}
                    type="file"
                    accept={FOTO_TURLERI.join(",")}
                    className="sr-only"
                    onChange={(ev) => {
                      const d = ev.target.files?.[0];
                      ev.target.value = "";
                      if (!d) return;
                      if (!FOTO_TURLERI.includes(d.type)) return setFotoHata("Yalnızca JPG, PNG veya WEBP fotoğraf ekleyin.");
                      if (d.size > 20 * 1024 * 1024) return setFotoHata("Fotoğraf çok büyük.");
                      setFotoHata("");
                      setFotolar({ ...fotolar, [aci]: d });
                    }}
                  />
                  {fotolar[aci] && (
                    <button
                      type="button"
                      aria-label={cevir(`${ad} fotoğrafını kaldır`)}
                      className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-metin shadow"
                      onClick={(ev) => {
                        ev.preventDefault();
                        const y = { ...fotolar };
                        delete y[aci];
                        setFotolar(y);
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </label>
                <span className="text-center text-xs text-soluk">{cevir(ad)}</span>
              </div>
            ))}
          </div>
          {fotoHata && (
            <p role="alert" className="errm">
              {cevir(fotoHata)}
            </p>
          )}
          <button className="btn btn-p mt-4 w-full justify-center" type="button" onClick={() => setAdim(5)}>
            {cevir(Object.values(fotolar).some(Boolean) ? "Devam" : "Fotoğrafsız devam et")}
            <ArrowRight />
          </button>
        </section>
      )}

      {adim === 5 && (
        <form onSubmit={gonder} noValidate className="flex flex-col gap-4" aria-label={cevir("İletişim bilgileri")}>
          {baslik("Size nasıl ulaşalım?", "Uzman ekibimiz sizi arayarak ücretsiz ön değerlendirme yapsın.")}
          <div>
            <label className="lbl" htmlFor="b-ad">
              {cevir("Ad soyad ")}<span className="req">*</span>
            </label>
            <input id="b-ad" className="inp" autoComplete="name" aria-invalid={denendi && e.ad} value={f.ad_soyad} onChange={(ev) => setF({ ...f, ad_soyad: ev.target.value })} />
            {denendi && e.ad && <p className="errm">{cevir("Adınızı ve soyadınızı yazın.")}</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="b-tel">
              {cevir("Telefon ")}<span className="req">*</span>
            </label>
            <input id="b-tel" className="inp" type="tel" inputMode="tel" autoComplete="tel" placeholder={cevir("05XX XXX XX XX")} aria-invalid={denendi && e.tel} value={f.telefon} onChange={(ev) => setF({ ...f, telefon: ev.target.value })} />
            {denendi && e.tel && <p className="errm">{cevir("Geçerli bir telefon numarası yazın.")}</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="b-not">
              {cevir("Not ")}<span className="font-normal text-soluk">{cevir("(isteğe bağlı)")}</span>
            </label>
            <textarea id="b-not" className="inp" maxLength={1000} placeholder={cevir("Uygun arama saati, sorularınız vb.")} value={f.not} onChange={(ev) => setF({ ...f, not: ev.target.value })} />
          </div>

          {/* Bal küpü: ekran okuyucu ve klavyeden gizli */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="b-web">{cevir("Web sitesi")}</label>
            <input id="b-web" tabIndex={-1} autoComplete="off" value={f.web_sitesi} onChange={(ev) => setF({ ...f, web_sitesi: ev.target.value })} />
          </div>

          <div>
            {resmiMetinDili && <p className="m-0 mb-2 text-xs text-soluk">{cevir("Başvuru formundaki resmî aydınlatma ve rıza metinleri Türkçedir. Açıklamaya ihtiyacınız varsa kliniğe danışın.")}</p>}
            <label className="flex items-start gap-2.5 text-sm leading-normal">
              <input type="checkbox" checked={kvkk} onChange={(ev) => setKvkk(ev.target.checked)} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" aria-invalid={denendi && e.kvkk} />
              <span>
                {cevir("Kişisel verilerimin ve paylaştığım fotoğrafların, benimle iletişime geçilmesi ve ön değerlendirme yapılması amacıyla işlenmesine ilişkin")}{" "}
                <button type="button" className="font-semibold text-lacivert-900 underline" onClick={() => setMetinAcik(!metinAcik)} aria-expanded={metinAcik}>
                  {cevir("aydınlatma metnini")}
                </button>{" "}
                {cevir("okudum ve onaylıyorum. ")}<span className="req">*</span>
              </span>
            </label>
            {denendi && e.kvkk && <p className="errm">{cevir("Devam etmek için onay vermeniz gerekir.")}</p>}
            {metinAcik && (
              <div className="mt-2.5 rounded-lg border border-cizgi bg-zemin p-3 text-xs leading-relaxed text-soluk">
                <p className="m-0 mb-1.5 font-semibold text-metin">{cevir("KVKK Aydınlatma Metni")}</p>
                <div lang={resmiMetinDili}>
                  <p className="m-0 mb-1.5">
                    {cevir("6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında; adınız, telefon numaranız, formda verdiğiniz yanıtlar ve paylaştığınız fotoğraflar, yalnızca sizinle iletişime geçmek, saç ekimi ön değerlendirmesi yapmak ve randevu süreçlerini yürütmek amacıyla işlenir. Fotoğraflarınız sağlık verisi niteliğinde olabileceğinden açık rızanıza dayanılarak işlenir ve yalnızca klinik ekibi tarafından görülür.")}
                  </p>
                  <p className="m-0 mb-1.5">
                    {cevir("Bilgileriniz, sizi yönlendiren iş ortağımızla yalnızca yönlendirme ve hak ediş takibi için gerekli olduğu ölçüde (adınızın kısaltması ve süreç durumu) paylaşılır; başka üçüncü kişilere aktarılmaz.")}
                  </p>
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
      )}
    </div>
  );
}
