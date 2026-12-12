"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { ortakDurumDegistir, isOrtagiOlustur, ortakTelefonKontrol } from "@/lib/eylemler/ortak";
import { Cekmece, Pencere } from "@/components/pencere";
import { ORTAK_DURUM, ORTAK_DURUM_KODU, ortakNo } from "@/lib/etiketler";
import { cevir } from "@/lib/i18n";
import { turkiyeMi, ulkeSecenekleri, VARSAYILAN_ULKE } from "@/lib/ulkeler";

const DURUM_SECENEKLERI: [string, string][] = [
  ["aktif", "Yeni hasta yönlendirebilir, komisyon hak edişi devam eder."],
  ["askida", "Geçici olarak yeni yönlendirme kabul edilmez. Hak edişler bekletilir."],
  ["pasif", "İş ortaklığı sona erer. Geçmiş yönlendirmeler ve komisyonlar korunur."],
];

/** İş ortaklığı durumu: Aktif / Askıda / Pasif (askı ve pasif için neden zorunlu). */
export function DurumPenceresi({
  ortak,
  kapat,
  bitti,
}: {
  ortak: { id: string; ad: string; durum_grubu: string } | null;
  kapat: () => void;
  bitti: (mesaj: string) => void;
}) {
  const [secim, setSecim] = useState(ortak?.durum_grubu ?? "aktif");
  const [neden, setNeden] = useState("");
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  if (!ortak) return null;
  const nedenGerekli = secim !== "aktif" && secim !== ortak.durum_grubu;
  const nedenHatasi = denendi && nedenGerekli && !neden.trim();

  const kaydet = (e: React.FormEvent) => {
    e.preventDefault();
    if (secim === ortak.durum_grubu) return kapat();
    if (nedenGerekli && !neden.trim()) return setDenendi(true);
    baslat(async () => {
      const r = await ortakDurumDegistir(ortak.id, ORTAK_DURUM_KODU[secim], neden);
      if ("hata" in r) return setHata(r.hata);
      kapat();
      bitti(`${ortak.ad} durumu "${ORTAK_DURUM[secim][0]}" olarak güncellendi.`);
    });
  };

  return (
    <Pencere
      acik
      kapat={kapat}
      genislik={520}
      baslik="İş ortaklığı durumu"
      aciklama={
        <>
          {cevir(ortak.ad)}{cevir(" · şu an ")}<strong>{cevir(ORTAK_DURUM[ortak.durum_grubu]?.[0])}</strong>
        </>
      }
    >
      <form id="durum-formu" onSubmit={kaydet} noValidate className="flex flex-col gap-3.5">
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="sr-only-tr">{cevir("Yeni durum")}</legend>
          {DURUM_SECENEKLERI.map(([k, d]) => (
            <label key={k} className="rad">
              <input type="radio" name="durum" checked={secim === k} onChange={() => setSecim(k)} />
              <span>
                <strong className="block">{cevir(ORTAK_DURUM[k][0])}</strong>
                <span className="text-[13px] text-soluk">{cevir(d)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {nedenGerekli && (
          <div>
            <label className="lbl" htmlFor="durum-neden">
              {cevir("Neden ")}<span className="req">*</span>
            </label>
            <textarea
              id="durum-neden"
              className="inp"
              aria-invalid={nedenHatasi}
              value={neden}
              onChange={(e) => setNeden(e.target.value)}
              placeholder={cevir("Örn. sözleşme yenilenmedi")}
            />
            {nedenHatasi && <p className="errm">{cevir("Askıya alma ve pasife alma için neden zorunludur.")}</p>}
          </div>
        )}
        <p className="hint m-0">{cevir("Durum değişikliği işlem geçmişine kaydedilir. Mevcut yönlendirmeler ve komisyon hak edişleri korunur.")}</p>
        {hata && <p className="errm m-0">{cevir(hata)}</p>}
      </form>
      <div className="flex justify-end gap-2.5 py-5">
        <button className="btn btn-s" type="button" onClick={kapat}>
          {cevir("Vazgeç")}
        </button>
        <button className="btn btn-p" type="submit" form="durum-formu" disabled={bekliyor}>
          {cevir("Durumu Kaydet")}
        </button>
      </div>
    </Pencere>
  );
}

export const MODEL_SECENEKLERI: [string, string][] = [
  ["sabit", "Sabit Tutar"],
  ["yuzde", "Yüzde"],
  ["ozel", "Özel Anlaşma"],
  ["komisyonsuz", "Komisyonsuz"],
];

export type KomisyonGirdisi = { model: string; deger: string; aciklama: string; baslangic: string; kosul: string };

export function komisyonHatalari(k: KomisyonGirdisi, bugun: string) {
  const degerGerekli = k.model === "sabit" || k.model === "yuzde";
  const n = Number(k.deger.replace(/\./g, "").replace(",", "."));
  return {
    deger: degerGerekli && (!k.deger.trim() || !Number.isFinite(n) || n <= 0 || (k.model === "yuzde" && n > 100)),
    aciklama: k.model === "ozel" && !k.aciklama.trim(),
    baslangic: !k.baslangic || k.baslangic < bugun,
  };
}

/** Komisyon türü, değer, başlangıç ve hak ediş koşulu alanları. */
export function KomisyonAlanlari({
  k,
  setK,
  denendi,
  bugun,
  onek,
}: {
  k: KomisyonGirdisi;
  setK: (k: KomisyonGirdisi) => void;
  denendi: boolean;
  bugun: string;
  onek: string;
}) {
  const h = komisyonHatalari(k, bugun);
  const degerGerekli = k.model === "sabit" || k.model === "yuzde";
  const yuzde = k.model === "yuzde";
  return (
    <>
      <div>
        <label className="lbl" htmlFor={`${onek}-kt`}>
          {cevir("Komisyon türü ")}<span className="req">*</span>
        </label>
        <select id={`${onek}-kt`} className="inp" value={k.model} onChange={(e) => setK({ ...k, model: e.target.value })}>
          {MODEL_SECENEKLERI.map(([v, a]) => (
            <option key={v} value={v}>
              {cevir(a)}
            </option>
          ))}
        </select>
      </div>
      {degerGerekli && (
        <div>
          <label className="lbl" htmlFor={`${onek}-tu`}>
            {cevir(yuzde ? "Komisyon oranı (%)" : "Satış başına tutar (₺)")} <span className="req">*</span>
          </label>
          <input
            id={`${onek}-tu`}
            className="inp"
            inputMode="decimal"
            placeholder={cevir(yuzde ? "Örn. 3" : "Örn. 4.000")}
            aria-invalid={denendi && h.deger}
            value={k.deger}
            onChange={(e) => setK({ ...k, deger: e.target.value })}
          />
          <p className="hint">{cevir(yuzde ? "Teklifin son fiyatı üzerinden hesaplanır." : "Her tamamlanan satış için ödenir.")}</p>
          {denendi && h.deger && <p className="errm">{cevir("Komisyon değeri zorunludur.")}</p>}
        </div>
      )}
      {k.model === "ozel" && (
        <div>
          <label className="lbl" htmlFor={`${onek}-oz`}>
            {cevir("Anlaşma açıklaması ")}<span className="req">*</span>
          </label>
          <textarea
            id={`${onek}-oz`}
            className="inp"
            placeholder={cevir("Örn. ilk 5 satışta ₺3.000, sonrasında %4")}
            aria-invalid={denendi && h.aciklama}
            value={k.aciklama}
            onChange={(e) => setK({ ...k, aciklama: e.target.value })}
          />
          {denendi && h.aciklama && <p className="errm">{cevir("Anlaşma açıklaması zorunludur.")}</p>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3.5">
        <div>
          <label className="lbl" htmlFor={`${onek}-bt`}>
            {cevir("Başlangıç tarihi ")}<span className="req">*</span>
          </label>
          <input
            id={`${onek}-bt`}
            className="inp"
            type="date"
            min={bugun}
            aria-invalid={denendi && h.baslangic}
            value={k.baslangic}
            onChange={(e) => setK({ ...k, baslangic: e.target.value })}
          />
          {denendi && h.baslangic && <p className="errm">{cevir("Başlangıç bugünden önce olamaz.")}</p>}
        </div>
        <div>
          <label className="lbl" htmlFor={`${onek}-hk`}>
            {cevir("Hak ediş koşulu")}
          </label>
          <select id={`${onek}-hk`} className="inp" value={k.kosul} onChange={(e) => setK({ ...k, kosul: e.target.value })}>
            <option value="islem_tamamlandi">{cevir("İşlem tamamlandığında")}</option>
            <option value="tahsilat_onaylandi">{cevir("Tahsilat onaylandığında")}</option>
          </select>
        </div>
      </div>
    </>
  );
}

export const ILLER = ["İstanbul", "Kocaeli", "Bursa", "Ankara", "İzmir", "Antalya", "Sakarya", "Tekirdağ"];

/** Türkiye'de cep telefonu; yurt dışındaki iş ortakları için 10-15 hane. */
const telefonGecerli = (t: string, ulke?: string) => {
  const d = t.replace(/\D/g, "");
  return turkiyeMi(ulke) ? /^0?5\d{9}$/.test(d.replace(/^90(?=5\d{9}$)/, "")) : d.length >= 10 && d.length <= 15;
};

export type OrtakOnDegerleri = { isletme?: string; yetkili?: string; telefon?: string; ulke?: string; sehir?: string; ilce?: string };

/** Yeni iş ortağı çekmecesi. */
export function YeniOrtakCekmecesi({
  acik,
  kapat,
  bugun,
  bitti,
  onDegerler,
  adayId,
}: {
  acik: boolean;
  kapat: () => void;
  bugun: string;
  bitti: (mesaj: string, baglanti?: string) => void;
  /** Partner adayından dönüştürürken formu doldurur */
  onDegerler?: OrtakOnDegerleri;
  adayId?: string;
}) {
  const router = useRouter();
  const bos = { isletme: "", yetkili: "", telefon: "", e_posta: "", ulke: VARSAYILAN_ULKE, sehir: "İstanbul", ilce: "" };
  const [f, setF] = useState(() => {
    if (!onDegerler) return bos;
    const ulke = onDegerler.ulke || VARSAYILAN_ULKE;
    return { ...bos, ...onDegerler, ulke, sehir: onDegerler.sehir || (turkiyeMi(ulke) ? "İstanbul" : ""), ilce: onDegerler.ilce ?? "" };
  });
  const [k, setK] = useState<KomisyonGirdisi>({ model: "sabit", deger: "", aciklama: "", baslangic: bugun, kosul: "islem_tamamlandi" });
  const [davet, setDavet] = useState(true);
  const [denendi, setDenendi] = useState(false);
  const [mukerrer, setMukerrer] = useState<{ ad: string; ortak_no: number } | null>(null);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const ulkeler = useMemo(() => ulkeSecenekleri(), []);

  const kh = komisyonHatalari(k, bugun);
  const e = {
    isletme: !f.isletme.trim(),
    yetkili: !f.yetkili.trim(),
    telefon: !telefonGecerli(f.telefon, f.ulke),
    sehir: !f.sehir.trim(),
    ilce: turkiyeMi(f.ulke) && !f.ilce.trim(),
    e_posta: davet && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.e_posta.trim()),
  };
  const hataVar = Object.values(e).some(Boolean) || Object.values(kh).some(Boolean);

  const telefonDegisti = (t: string) => {
    setF({ ...f, telefon: t });
    setMukerrer(null);
    if (t.replace(/\D/g, "").length >= 10) {
      void ortakTelefonKontrol(t).then((r) => setMukerrer(r ? { ad: r.ad, ortak_no: r.ortak_no } : null));
    }
  };

  const kaydet = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (mukerrer) return;
    if (hataVar) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const r = await isOrtagiOlustur({ ...f, ...k, davet, aday_id: adayId });
      if ("hata" in r) return setHata(r.hata);
      setF(bos);
      setDenendi(false);
      kapat();
      router.refresh();
      const v = r.veri!;
      if (v.davetHatasi) bitti(`${f.isletme.trim()} eklendi. Davet oluşturulamadı: ${v.davetHatasi}`);
      else bitti(`${f.isletme.trim()} eklendi (${ortakNo(v.ortak_no)}).`, v.baglanti);
    });
  };

  return (
    <Cekmece
      acik={acik}
      kapat={kapat}
      genislik={520}
      baslik="Yeni İş Ortağı"
      aciklama="Komisyon anlaşması kayıtla birlikte oluşturulur; sonradan yeni sürüm açılır."
      form={{ onSubmit: kaydet, "aria-label": "Yeni İş Ortağı" }}
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            {cevir("Vazgeç")}
          </button>
          <button className="btn btn-p" type="submit" disabled={!!mukerrer || bekliyor}>
            {cevir("İş Ortağını Kaydet")}
          </button>
        </>
      }
    >
      <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">
        <legend className="bolum">{cevir("İŞLETME VE KİŞİ")}</legend>
        <div>
          <label className="lbl" htmlFor="yo-is">
            {cevir("İşletme adı ")}<span className="req">*</span>
          </label>
          <input id="yo-is" className="inp" aria-invalid={denendi && e.isletme} value={f.isletme} onChange={(ev) => setF({ ...f, isletme: ev.target.value })} />
          {denendi && e.isletme && <p className="errm">{cevir("İşletme adı zorunludur.")}</p>}
        </div>
        <div>
          <label className="lbl" htmlFor="yo-ye">
            {cevir("Yetkili ad soyad ")}<span className="req">*</span>
          </label>
          <input id="yo-ye" className="inp" aria-invalid={denendi && e.yetkili} value={f.yetkili} onChange={(ev) => setF({ ...f, yetkili: ev.target.value })} />
          {denendi && e.yetkili && <p className="errm">{cevir("Yetkili kişi zorunludur.")}</p>}
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="lbl" htmlFor="yo-te">
              {cevir("Telefon ")}<span className="req">*</span>
            </label>
            <input
              id="yo-te"
              className="inp"
              inputMode="tel"
              placeholder={cevir("05XX XXX XX XX")}
              aria-invalid={(denendi && e.telefon) || !!mukerrer}
              value={f.telefon}
              onChange={(ev) => telefonDegisti(ev.target.value)}
            />
            {denendi && e.telefon && !mukerrer && <p className="errm">{cevir("Geçerli bir telefon girin.")}</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="yo-em">
              {cevir("E-posta ")}{davet && <span className="req">*</span>}
            </label>
            <input
              id="yo-em"
              className="inp"
              type="email"
              placeholder={cevir(davet ? "Davet bu adrese açılır" : "İsteğe bağlı")}
              aria-invalid={denendi && e.e_posta}
              value={f.e_posta}
              onChange={(ev) => setF({ ...f, e_posta: ev.target.value })}
            />
            {denendi && e.e_posta && <p className="errm">{cevir("Panel daveti için geçerli e-posta girin.")}</p>}
          </div>
        </div>
        {mukerrer && (
          <div role="alert" className="uyari">
            <strong>
              {cevir("Bu telefon {0} ({1}) kaydında kullanılıyor.", mukerrer.ad, ortakNo(mukerrer.ortak_no))}
            </strong>{" "}
            {cevir("Aynı kişi için ikinci kayıt açılamaz; mevcut iş ortağına şube ekleyin.")}
          </div>
        )}
        <div>
          <label className="lbl" htmlFor="yo-ul">
            {cevir("Ülke ")}<span className="req">*</span>
          </label>
          <select
            id="yo-ul"
            className="inp"
            value={f.ulke}
            onChange={(ev) => setF({ ...f, ulke: ev.target.value, sehir: turkiyeMi(ev.target.value) ? "İstanbul" : "", ilce: "" })}
          >
            {ulkeler.map((u) => (
              <option key={u.kod} value={u.kod}>
                {u.ad}
              </option>
            ))}
          </select>
        </div>
        {turkiyeMi(f.ulke) ? (
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="lbl" htmlFor="yo-il">
                {cevir("İl ")}<span className="req">*</span>
              </label>
              <select id="yo-il" className="inp" value={f.sehir} onChange={(ev) => setF({ ...f, sehir: ev.target.value })}>
                {(ILLER.includes(f.sehir) || !f.sehir ? ILLER : [f.sehir, ...ILLER]).map((i) => (
                  <option key={i} value={i}>
                    {cevir(i)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="lbl" htmlFor="yo-ic">
                {cevir("İlçe ")}<span className="req">*</span>
              </label>
              <input id="yo-ic" className="inp" aria-invalid={denendi && e.ilce} value={f.ilce} onChange={(ev) => setF({ ...f, ilce: ev.target.value })} />
              {denendi && e.ilce && <p className="errm">{cevir("İlçe zorunludur.")}</p>}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="lbl" htmlFor="yo-se">
                {cevir("Şehir ")}<span className="req">*</span>
              </label>
              <input id="yo-se" className="inp" aria-invalid={denendi && e.sehir} value={f.sehir} onChange={(ev) => setF({ ...f, sehir: ev.target.value })} />
              {denendi && e.sehir && <p className="errm">{cevir("Şehir zorunludur.")}</p>}
            </div>
            <div>
              <label className="lbl" htmlFor="yo-bo">
                {cevir("Semt / bölge")}
              </label>
              <input id="yo-bo" className="inp" placeholder={cevir("İsteğe bağlı")} value={f.ilce} onChange={(ev) => setF({ ...f, ilce: ev.target.value })} />
            </div>
          </div>
        )}
      </fieldset>
      <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">
        <legend className="bolum">{cevir("KOMİSYON ANLAŞMASI")}</legend>
        <KomisyonAlanlari k={k} setK={setK} denendi={denendi} bugun={bugun} onek="yo" />
      </fieldset>
      <label className="flex items-start gap-2.5 rounded-xl bg-[#F8F9FB] px-3.5 py-3 text-sm leading-normal">
        <input type="checkbox" checked={davet} onChange={(ev) => setDavet(ev.target.checked)} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" />
        <span>
          <strong>{cevir("İş ortağı paneli için davet oluştur")}</strong>
          <span className="block text-[13px] text-soluk">
            {cevir("Kayıttan sonra kopyalanabilir davet bağlantısı oluşturulur. İş ortağı yalnızca kendi yönlendirmelerini ve komisyonlarını görür.")}
          </span>
        </span>
      </label>
      {hata && (
        <p role="alert" className="errm m-0">
          {cevir(hata)}
        </p>
      )}
    </Cekmece>
  );
}

/** Oluşturulan davet bağlantısını gösterir, panoya kopyalar. */
export function DavetBaglantisi({ baglanti, kapat }: { baglanti: string | null; kapat: () => void }) {
  const [kopyalandi, setKopyalandi] = useState(false);
  if (!baglanti) return null;
  return (
    <Pencere
      acik
      kapat={kapat}
      baslik="Davet bağlantısı hazır"
      aciklama="Bağlantıyı iş ortağına iletin. Bağlantı 7 gün geçerlidir ve yalnızca bir kez kullanılabilir."
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            {cevir("Kapat")}
          </button>
          <button
            className="btn btn-p"
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(baglanti).then(() => setKopyalandi(true));
            }}
          >
            <Copy />
            {cevir(kopyalandi ? "Kopyalandı" : "Bağlantıyı Kopyala")}
          </button>
        </>
      }
    >
      <input className="inp" readOnly value={baglanti} aria-label={cevir("Davet bağlantısı")} onFocus={(e) => e.target.select()} />
    </Pencere>
  );
}
