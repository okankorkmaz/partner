"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { ortakDurumDegistir, isOrtagiOlustur, ortakTelefonKontrol } from "@/lib/eylemler/ortak";
import { Cekmece, Pencere } from "@/components/pencere";
import { ORTAK_DURUM, ORTAK_DURUM_KODU, ortakNo } from "@/lib/etiketler";

const DURUM_SECENEKLERI: [string, string][] = [
  ["aktif", "Yeni müşteri yönlendirebilir, komisyon hak edişi devam eder."],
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
          {ortak.ad} · şu an <strong>{ORTAK_DURUM[ortak.durum_grubu]?.[0]}</strong>
        </>
      }
    >
      <form id="durum-formu" onSubmit={kaydet} noValidate className="flex flex-col gap-3.5">
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="sr-only-tr">Yeni durum</legend>
          {DURUM_SECENEKLERI.map(([k, d]) => (
            <label key={k} className="rad">
              <input type="radio" name="durum" checked={secim === k} onChange={() => setSecim(k)} />
              <span>
                <strong className="block">{ORTAK_DURUM[k][0]}</strong>
                <span className="text-[13px] text-soluk">{d}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {nedenGerekli && (
          <div>
            <label className="lbl" htmlFor="durum-neden">
              Neden <span className="req">*</span>
            </label>
            <textarea
              id="durum-neden"
              className="inp"
              aria-invalid={nedenHatasi}
              value={neden}
              onChange={(e) => setNeden(e.target.value)}
              placeholder="Örn. sözleşme yenilenmedi"
            />
            {nedenHatasi && <p className="errm">Askıya alma ve pasife alma için neden zorunludur.</p>}
          </div>
        )}
        <p className="hint m-0">Durum değişikliği işlem geçmişine kaydedilir. Mevcut yönlendirmeler ve komisyon hak edişleri korunur.</p>
        {hata && <p className="errm m-0">{hata}</p>}
      </form>
      <div className="flex justify-end gap-2.5 py-5">
        <button className="btn btn-s" type="button" onClick={kapat}>
          Vazgeç
        </button>
        <button className="btn btn-p" type="submit" form="durum-formu" disabled={bekliyor}>
          Durumu Kaydet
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
          Komisyon türü <span className="req">*</span>
        </label>
        <select id={`${onek}-kt`} className="inp" value={k.model} onChange={(e) => setK({ ...k, model: e.target.value })}>
          {MODEL_SECENEKLERI.map(([v, a]) => (
            <option key={v} value={v}>
              {a}
            </option>
          ))}
        </select>
      </div>
      {degerGerekli && (
        <div>
          <label className="lbl" htmlFor={`${onek}-tu`}>
            {yuzde ? "Komisyon oranı (%)" : "Satış başına tutar (₺)"} <span className="req">*</span>
          </label>
          <input
            id={`${onek}-tu`}
            className="inp"
            inputMode="decimal"
            placeholder={yuzde ? "Örn. 3" : "Örn. 4.000"}
            aria-invalid={denendi && h.deger}
            value={k.deger}
            onChange={(e) => setK({ ...k, deger: e.target.value })}
          />
          <p className="hint">{yuzde ? "Teklifin son fiyatı üzerinden hesaplanır." : "Her tamamlanan satış için ödenir."}</p>
          {denendi && h.deger && <p className="errm">Komisyon değeri zorunludur.</p>}
        </div>
      )}
      {k.model === "ozel" && (
        <div>
          <label className="lbl" htmlFor={`${onek}-oz`}>
            Anlaşma açıklaması <span className="req">*</span>
          </label>
          <textarea
            id={`${onek}-oz`}
            className="inp"
            placeholder="Örn. ilk 5 satışta ₺3.000, sonrasında %4"
            aria-invalid={denendi && h.aciklama}
            value={k.aciklama}
            onChange={(e) => setK({ ...k, aciklama: e.target.value })}
          />
          {denendi && h.aciklama && <p className="errm">Anlaşma açıklaması zorunludur.</p>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3.5">
        <div>
          <label className="lbl" htmlFor={`${onek}-bt`}>
            Başlangıç tarihi <span className="req">*</span>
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
          {denendi && h.baslangic && <p className="errm">Başlangıç bugünden önce olamaz.</p>}
        </div>
        <div>
          <label className="lbl" htmlFor={`${onek}-hk`}>
            Hak ediş koşulu
          </label>
          <select id={`${onek}-hk`} className="inp" value={k.kosul} onChange={(e) => setK({ ...k, kosul: e.target.value })}>
            <option value="islem_tamamlandi">İşlem tamamlandığında</option>
            <option value="tahsilat_onaylandi">Tahsilat onaylandığında</option>
          </select>
        </div>
      </div>
    </>
  );
}

export const ILLER = ["İstanbul", "Kocaeli", "Bursa", "Ankara", "İzmir", "Antalya", "Sakarya", "Tekirdağ"];

const telefonGecerli = (t: string) => /^0?5\d{9}$/.test(t.replace(/\D/g, "").replace(/^90(?=5\d{9}$)/, ""));

/** Yeni iş ortağı çekmecesi. */
export function YeniOrtakCekmecesi({
  acik,
  kapat,
  bugun,
  bitti,
}: {
  acik: boolean;
  kapat: () => void;
  bugun: string;
  bitti: (mesaj: string, baglanti?: string) => void;
}) {
  const router = useRouter();
  const bos = { isletme: "", yetkili: "", telefon: "", e_posta: "", sehir: "İstanbul", ilce: "" };
  const [f, setF] = useState(bos);
  const [k, setK] = useState<KomisyonGirdisi>({ model: "sabit", deger: "", aciklama: "", baslangic: bugun, kosul: "islem_tamamlandi" });
  const [davet, setDavet] = useState(true);
  const [denendi, setDenendi] = useState(false);
  const [mukerrer, setMukerrer] = useState<{ ad: string; ortak_no: number } | null>(null);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();

  const kh = komisyonHatalari(k, bugun);
  const e = {
    isletme: !f.isletme.trim(),
    yetkili: !f.yetkili.trim(),
    telefon: !telefonGecerli(f.telefon),
    ilce: !f.ilce.trim(),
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
      const r = await isOrtagiOlustur({ ...f, ...k, davet });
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
            Vazgeç
          </button>
          <button className="btn btn-p" type="submit" disabled={!!mukerrer || bekliyor}>
            İş Ortağını Kaydet
          </button>
        </>
      }
    >
      <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">
        <legend className="bolum">İŞLETME VE KİŞİ</legend>
        <div>
          <label className="lbl" htmlFor="yo-is">
            İşletme adı <span className="req">*</span>
          </label>
          <input id="yo-is" className="inp" aria-invalid={denendi && e.isletme} value={f.isletme} onChange={(ev) => setF({ ...f, isletme: ev.target.value })} />
          {denendi && e.isletme && <p className="errm">İşletme adı zorunludur.</p>}
        </div>
        <div>
          <label className="lbl" htmlFor="yo-ye">
            Yetkili ad soyad <span className="req">*</span>
          </label>
          <input id="yo-ye" className="inp" aria-invalid={denendi && e.yetkili} value={f.yetkili} onChange={(ev) => setF({ ...f, yetkili: ev.target.value })} />
          {denendi && e.yetkili && <p className="errm">Yetkili kişi zorunludur.</p>}
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="lbl" htmlFor="yo-te">
              Telefon <span className="req">*</span>
            </label>
            <input
              id="yo-te"
              className="inp"
              inputMode="tel"
              placeholder="05XX XXX XX XX"
              aria-invalid={(denendi && e.telefon) || !!mukerrer}
              value={f.telefon}
              onChange={(ev) => telefonDegisti(ev.target.value)}
            />
            {denendi && e.telefon && !mukerrer && <p className="errm">Geçerli bir telefon girin.</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="yo-em">
              E-posta {davet && <span className="req">*</span>}
            </label>
            <input
              id="yo-em"
              className="inp"
              type="email"
              placeholder={davet ? "Davet bu adrese açılır" : "İsteğe bağlı"}
              aria-invalid={denendi && e.e_posta}
              value={f.e_posta}
              onChange={(ev) => setF({ ...f, e_posta: ev.target.value })}
            />
            {denendi && e.e_posta && <p className="errm">Panel daveti için geçerli e-posta girin.</p>}
          </div>
        </div>
        {mukerrer && (
          <div role="alert" className="uyari">
            <strong>
              Bu telefon {mukerrer.ad} ({ortakNo(mukerrer.ortak_no)}) kaydında kullanılıyor.
            </strong>{" "}
            Aynı kişi için ikinci kayıt açılamaz; mevcut iş ortağına şube ekleyin.
          </div>
        )}
        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="lbl" htmlFor="yo-il">
              İl <span className="req">*</span>
            </label>
            <select id="yo-il" className="inp" value={f.sehir} onChange={(ev) => setF({ ...f, sehir: ev.target.value })}>
              {ILLER.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="lbl" htmlFor="yo-ic">
              İlçe <span className="req">*</span>
            </label>
            <input id="yo-ic" className="inp" aria-invalid={denendi && e.ilce} value={f.ilce} onChange={(ev) => setF({ ...f, ilce: ev.target.value })} />
            {denendi && e.ilce && <p className="errm">İlçe zorunludur.</p>}
          </div>
        </div>
      </fieldset>
      <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">
        <legend className="bolum">KOMİSYON ANLAŞMASI</legend>
        <KomisyonAlanlari k={k} setK={setK} denendi={denendi} bugun={bugun} onek="yo" />
      </fieldset>
      <label className="flex items-start gap-2.5 rounded-xl bg-[#F8F9FB] px-3.5 py-3 text-sm leading-normal">
        <input type="checkbox" checked={davet} onChange={(ev) => setDavet(ev.target.checked)} className="mt-0.5 h-[18px] w-[18px] flex-none accent-lacivert-900" />
        <span>
          <strong>İş ortağı paneli için davet oluştur</strong>
          <span className="block text-[13px] text-soluk">
            Kayıttan sonra kopyalanabilir davet bağlantısı oluşturulur. İş ortağı yalnızca kendi yönlendirmelerini ve komisyonlarını görür.
          </span>
        </span>
      </label>
      {hata && (
        <p role="alert" className="errm m-0">
          {hata}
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
            Kapat
          </button>
          <button
            className="btn btn-p"
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(baglanti).then(() => setKopyalandi(true));
            }}
          >
            <Copy />
            {kopyalandi ? "Kopyalandı" : "Bağlantıyı Kopyala"}
          </button>
        </>
      }
    >
      <input className="inp" readOnly value={baglanti} aria-label="Davet bağlantısı" onFocus={(e) => e.target.select()} />
    </Pencere>
  );
}
