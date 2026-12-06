"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Pencil, Plus, Wallet } from "lucide-react";
import { anlasmaOlustur, itirazSonuclandir, odemeKaydet, odemeOnayla, ortakGuncelle, subeEkle } from "@/lib/eylemler/ortak";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { asamaSinifi, odemeNo, tarih, tl } from "@/lib/etiketler";
import { BosDurum } from "@/components/ui";
import { DurumPenceresi, ILLER, KomisyonAlanlari, komisyonHatalari, type KomisyonGirdisi } from "../Formlar";
import { cevir } from "@/lib/i18n";
import { turkiyeMi, ulkeSecenekleri } from "@/lib/ulkeler";

type OrtakForm = {
  id: string;
  ad: string;
  durum_grubu: string;
  isletme: string;
  yetkili: string;
  telefon: string;
  e_posta: string;
  ulke: string;
  sehir: string;
  ilce: string;
  adres: string;
  isletme_turu: string;
  vergi_no: string;
  sorumlu_id: string;
};

type Odenebilir = { id: string; ad: string; satis: string | null; anlasma: string; tutar: number };

/** Kart başlığındaki düğmeler: Düzenle, Durumu Değiştir, Komisyon Ödemesi Kaydet. */
export function DetayIslemleri({
  ortak,
  yoneticiler,
  odenebilir,
  bugun,
  odemeAcik = false,
}: {
  ortak: OrtakForm;
  yoneticiler: { id: string; ad_soyad: string }[];
  odenebilir: Odenebilir[];
  bugun: string;
  /** Komisyonlar ekranındaki "Ödeme Kaydet" ile gelindiğinde ödeme penceresi açık başlar */
  odemeAcik?: boolean;
}) {
  const router = useRouter();
  const [acik, setAcik] = useState<"duzenle" | "durum" | "odeme" | null>(odemeAcik ? "odeme" : null);
  const bilgi = useBilgi();
  const bitti = (m: string) => {
    router.refresh();
    bilgi.goster(m);
  };
  return (
    <div className="flex flex-wrap gap-2.5">
      <button className="btn btn-s" type="button" onClick={() => setAcik("duzenle")}>
        <Pencil />
        {cevir("Düzenle")}
      </button>
      <button className="btn btn-s" type="button" onClick={() => setAcik("durum")}>
        {cevir("Durumu Değiştir")}
      </button>
      <button className="btn btn-p" type="button" onClick={() => setAcik("odeme")}>
        <Wallet />
        {cevir("Komisyon Ödemesi Kaydet")}
      </button>
      {acik === "durum" && <DurumPenceresi ortak={ortak} kapat={() => setAcik(null)} bitti={bitti} />}
      {acik === "duzenle" && <DuzenleCekmecesi ortak={ortak} yoneticiler={yoneticiler} kapat={() => setAcik(null)} bitti={bitti} />}
      {acik === "odeme" && <OdemePenceresi ortak={ortak.id} odenebilir={odenebilir} bugun={bugun} kapat={() => setAcik(null)} bitti={bitti} />}
      {bilgi.bilesen}
    </div>
  );
}

function DuzenleCekmecesi({ ortak, yoneticiler, kapat, bitti }: { ortak: OrtakForm; yoneticiler: { id: string; ad_soyad: string }[]; kapat: () => void; bitti: (m: string) => void }) {
  const [f, setF] = useState(ortak);
  const ulkeler = useMemo(() => ulkeSecenekleri(), []);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const alan = (k: keyof OrtakForm, ad: string, zorunlu = false, tip = "text") => (
    <div>
      <label className="lbl" htmlFor={`od-${k}`}>
        {cevir(ad)} {zorunlu && <span className="req">*</span>}
      </label>
      <input id={`od-${k}`} className="inp" type={tip} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );
  const kaydet = (e: React.FormEvent) => {
    e.preventDefault();
    setHata("");
    baslat(async () => {
      const r = await ortakGuncelle(ortak.id, f);
      if ("hata" in r) return setHata(r.hata);
      kapat();
      bitti("İş ortağı bilgileri güncellendi.");
    });
  };
  return (
    <Cekmece
      acik
      kapat={kapat}
      genislik={520}
      baslik="İş Ortağı Düzenleme"
      aciklama="Değişiklikler işlem geçmişine kaydedilir."
      form={{ onSubmit: kaydet, "aria-label": "İş Ortağı Düzenleme" }}
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            {cevir("Vazgeç")}
          </button>
          <button className="btn btn-p" type="submit" disabled={bekliyor}>
            {cevir("Değişiklikleri Kaydet")}
          </button>
        </>
      }
    >
      {alan("isletme", "İşletme adı", true)}
      {alan("yetkili", "Yetkili ad soyad", true)}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {alan("telefon", "Telefon", true, "tel")}
        {alan("e_posta", "E-posta", false, "email")}
      </div>
      <div>
        <label className="lbl" htmlFor="od-ulke">
          {cevir("Ülke")}
        </label>
        <select
          id="od-ulke"
          className="inp"
          value={f.ulke}
          onChange={(e) => setF({ ...f, ulke: e.target.value, ...(turkiyeMi(e.target.value) !== turkiyeMi(f.ulke) ? { sehir: "", ilce: "" } : {}) })}
        >
          {ulkeler.map((u) => (
            <option key={u.kod} value={u.kod}>
              {u.ad}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3.5">
        {turkiyeMi(f.ulke) ? (
          <div>
            <label className="lbl" htmlFor="od-sehir">
              {cevir("İl")}
            </label>
            <select id="od-sehir" className="inp" value={f.sehir} onChange={(e) => setF({ ...f, sehir: e.target.value })}>
              <option value="">{cevir("Seçin")}</option>
              {[...new Set([...(f.sehir ? [f.sehir] : []), ...ILLER])].map((i) => (
                <option key={i} value={i}>
                  {cevir(i)}
                </option>
              ))}
            </select>
          </div>
        ) : (
          alan("sehir", "Şehir")
        )}
        {alan("ilce", turkiyeMi(f.ulke) ? "İlçe" : "Semt / bölge")}
      </div>
      {alan("adres", "Adres")}
      <div className="grid grid-cols-2 gap-3.5">
        {alan("isletme_turu", "İşletme türü")}
        {alan("vergi_no", "Vergi no")}
      </div>
      <div>
        <label className="lbl" htmlFor="od-sorumlu">
          {cevir("Sorumlu yönetici")}
        </label>
        <select id="od-sorumlu" className="inp" value={f.sorumlu_id} onChange={(e) => setF({ ...f, sorumlu_id: e.target.value })}>
          <option value="">{cevir("Seçilmedi")}</option>
          {yoneticiler.map((y) => (
            <option key={y.id} value={y.id}>
              {cevir(y.ad_soyad)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2 rounded-[10px] bg-[#F8F9FB] px-3 py-2.5 text-[13px] text-ikincil">
        <Lock className="h-4 w-4 flex-none" />
        {cevir("Komisyon bilgileri bu formdan değiştirilemez. Komisyon sekmesinden yeni anlaşma oluşturun.")}
      </div>
      {hata && (
        <p role="alert" className="errm m-0">
          {cevir(hata)}
        </p>
      )}
    </Cekmece>
  );
}

function OdemePenceresi({ ortak, odenebilir, bugun, kapat, bitti }: { ortak: string; odenebilir: Odenebilir[]; bugun: string; kapat: () => void; bitti: (m: string) => void }) {
  const [secili, setSecili] = useState<Set<string>>(() => new Set(odenebilir.map((o) => o.id)));
  const [yontem, setYontem] = useState("Havale / EFT");
  const [gun, setGun] = useState(bugun);
  const [aciklama, setAciklama] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const toplam = odenebilir.filter((o) => secili.has(o.id)).reduce((t, o) => t + o.tutar, 0);
  const degistir = (id: string) => {
    const s = new Set(secili);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setSecili(s);
  };
  const kaydet = (e: React.FormEvent) => {
    e.preventDefault();
    if (secili.size === 0) return;
    setHata("");
    baslat(async () => {
      const r = await odemeKaydet(ortak, { komisyonlar: [...secili], yontem, tarih: gun, aciklama });
      if ("hata" in r) return setHata(r.hata);
      kapat();
      bitti(`${odemeNo(r.veri!.odeme_no)} · ${tl(r.veri!.tutar)} onaya gönderildi.`);
    });
  };
  return (
    <Pencere acik kapat={kapat} genislik={560} baslik="Komisyon ödemesi kaydet" aciklama="Ödenecek hak edişleri seçin.">
      <form id="odeme-formu" onSubmit={kaydet} noValidate className="flex flex-col gap-4">
        {odenebilir.length === 0 ? (
          <BosDurum baslik="Ödenecek hak ediş yok" aciklama="Hak edilmiş, ödenmemiş ve itirazı olmayan komisyonlar burada listelenir." />
        ) : (
          <div className="overflow-hidden rounded-xl border border-cizgi">
            {odenebilir.map((h) => (
              <label key={h.id} className="flex cursor-pointer items-center gap-3 border-b border-cizgi-acik px-3.5 py-3 text-sm">
                <input type="checkbox" checked={secili.has(h.id)} onChange={() => degistir(h.id)} className="h-[18px] w-[18px] flex-none accent-lacivert-900" />
                <span className="min-w-0 flex-1">
                  <strong>{cevir(h.ad)}</strong>
                  <span className="block text-xs text-soluk">
                    {cevir(h.satis ? tarih(h.satis) : "—")} · {cevir(h.anlasma)}
                  </span>
                </span>
                <strong className="tabular-nums">{cevir(tl(h.tutar))}</strong>
              </label>
            ))}
            <div className="flex justify-between bg-[#F8F9FB] px-3.5 py-3 text-sm">
              <span>{cevir("Toplam")}</span>
              <strong className="tabular-nums">{cevir(tl(toplam))}</strong>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="lbl" htmlFor="od-yontem">
              {cevir("Ödeme yöntemi ")}<span className="req">*</span>
            </label>
            <select id="od-yontem" className="inp" value={yontem} onChange={(e) => setYontem(e.target.value)}>
              <option>{cevir("Havale / EFT")}</option>
              <option>{cevir("Nakit")}</option>
            </select>
          </div>
          <div>
            <label className="lbl" htmlFor="od-tarih">
              {cevir("Ödeme tarihi ")}<span className="req">*</span>
            </label>
            <input id="od-tarih" className="inp" type="date" value={gun} onChange={(e) => setGun(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="lbl" htmlFor="od-aciklama">
            {cevir("Dekont / açıklama")}
          </label>
          <input id="od-aciklama" className="inp" placeholder={cevir("Örn. dekont numarası")} value={aciklama} onChange={(e) => setAciklama(e.target.value)} />
        </div>
        {odenebilir.length > 0 && secili.size === 0 && <p className="errm m-0">{cevir("En az bir hak ediş seçin.")}</p>}
        {hata && (
          <p role="alert" className="errm m-0">
            {cevir(hata)}
          </p>
        )}
        <p className="hint m-0">{cevir("Ödeme kaydı başka bir yöneticinin onayından sonra “Ödendi” olur ve iş ortağına bildirilir.")}</p>
      </form>
      <div className="flex justify-end gap-2.5 py-5">
        <button className="btn btn-s" type="button" onClick={kapat}>
          {cevir("Vazgeç")}
        </button>
        <button className="btn btn-p" type="submit" form="odeme-formu" disabled={secili.size === 0 || !gun || bekliyor}>
          {cevir("Onaya Gönder")}
        </button>
      </div>
    </Pencere>
  );
}

export function SubeEkleDugmesi({ ortak }: { ortak: string }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [f, setF] = useState({ ad: "", adres: "", sorumlu: "" });
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const kaydet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.ad.trim()) return setDenendi(true);
    baslat(async () => {
      const r = await subeEkle(ortak, f);
      if ("hata" in r) return setHata(r.hata);
      setAcik(false);
      setF({ ad: "", adres: "", sorumlu: "" });
      router.refresh();
      bilgi.goster("Şube eklendi.");
    });
  };
  return (
    <>
      <button className="btn btn-s btn-sm" type="button" onClick={() => setAcik(true)}>
        <Plus />
        {cevir("Şube Ekle")}
      </button>
      <Pencere acik={acik} kapat={() => setAcik(false)} baslik="Şube ekle" aciklama="Şubeden gelen yönlendirmeler ayrı izlenir; komisyon iş ortağına ödenir.">
        <form id="sube-formu" onSubmit={kaydet} noValidate className="flex flex-col gap-3.5">
          <div>
            <label className="lbl" htmlFor="sb-ad">
              {cevir("Şube adı ")}<span className="req">*</span>
            </label>
            <input id="sb-ad" className="inp" aria-invalid={denendi && !f.ad.trim()} value={f.ad} onChange={(e) => setF({ ...f, ad: e.target.value })} />
            {denendi && !f.ad.trim() && <p className="errm">{cevir("Şube adı zorunludur.")}</p>}
          </div>
          <div>
            <label className="lbl" htmlFor="sb-adres">
              {cevir("Adres")}
            </label>
            <input id="sb-adres" className="inp" value={f.adres} onChange={(e) => setF({ ...f, adres: e.target.value })} />
          </div>
          <div>
            <label className="lbl" htmlFor="sb-sorumlu">
              {cevir("Şube sorumlusu")}
            </label>
            <input id="sb-sorumlu" className="inp" value={f.sorumlu} onChange={(e) => setF({ ...f, sorumlu: e.target.value })} />
          </div>
          {hata && <p className="errm m-0">{cevir(hata)}</p>}
        </form>
        <div className="flex justify-end gap-2.5 py-5">
          <button className="btn btn-s" type="button" onClick={() => setAcik(false)}>
            {cevir("Vazgeç")}
          </button>
          <button className="btn btn-p" type="submit" form="sube-formu" disabled={bekliyor}>
            {cevir("Şubeyi Kaydet")}
          </button>
        </div>
      </Pencere>
      {bilgi.bilesen}
    </>
  );
}

export function YeniAnlasmaDugmesi({ ortak, gecerliNo, bugun }: { ortak: string; gecerliNo: string | null; bugun: string }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [k, setK] = useState<KomisyonGirdisi>({ model: "sabit", deger: "", aciklama: "", baslangic: bugun, kosul: "islem_tamamlandi" });
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const kaydet = (e: React.FormEvent) => {
    e.preventDefault();
    if (Object.values(komisyonHatalari(k, bugun)).some(Boolean)) return setDenendi(true);
    setHata("");
    baslat(async () => {
      const r = await anlasmaOlustur(ortak, k);
      if ("hata" in r) return setHata(r.hata);
      setAcik(false);
      router.refresh();
      bilgi.goster(`KA-${String(r.veri!.anlasma_no).padStart(4, "0")} oluşturuldu.`);
    });
  };
  return (
    <>
      <button className="btn btn-s mt-4" type="button" onClick={() => setAcik(true)}>
        {cevir("Yeni Komisyon Anlaşması")}
      </button>
      <Pencere acik={acik} kapat={() => setAcik(false)} genislik={520} baslik="Yeni komisyon anlaşması">
        <form id="anlasma-formu" onSubmit={kaydet} noValidate className="flex flex-col gap-4">
          <div className="uyari-b uyari">
            {cevir("{0} Önceki satışların hak edişleri değişmez.", gecerliNo ? `Geçerli anlaşma (${gecerliNo}) başlangıç tarihinden bir gün önce kapanır ve geçmişte saklanır.` : "Anlaşma seçilen tarihte yürürlüğe girer.")}
          </div>
          <KomisyonAlanlari k={k} setK={setK} denendi={denendi} bugun={bugun} onek="ya" />
          <p className="hint m-0">{cevir("Bugünden önceki bir tarih seçilemez.")}</p>
          {hata && (
            <p role="alert" className="errm m-0">
              {cevir(hata)}
            </p>
          )}
        </form>
        <div className="flex justify-end gap-2.5 py-5">
          <button className="btn btn-s" type="button" onClick={() => setAcik(false)}>
            {cevir("Vazgeç")}
          </button>
          <button className="btn btn-p" type="submit" form="anlasma-formu" disabled={bekliyor}>
            {cevir("Anlaşmayı Oluştur")}
          </button>
        </div>
      </Pencere>
      {bilgi.bilesen}
    </>
  );
}

export function OdemeOnayDugmeleri({ ortak, odeme, no, kendi }: { ortak: string; odeme: string; no: string; kendi: boolean }) {
  const router = useRouter();
  const [ret, setRet] = useState(false);
  const [gerekce, setGerekce] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const yap = (onay: boolean) =>
    baslat(async () => {
      const r = await odemeOnayla(ortak, odeme, onay, gerekce);
      if ("hata" in r) {
        if (onay) bilgi.goster(r.hata);
        else setHata(r.hata);
        return;
      }
      setRet(false);
      router.refresh();
      bilgi.goster(onay ? `${no} onaylandı.` : `${no} reddedildi.`);
    });
  if (kendi) return <span className="text-xs text-soluk">{cevir("Başka bir yönetici onaylar")}</span>;
  return (
    <span className="inline-flex gap-1.5">
      <button className="btn btn-t btn-sm" type="button" onClick={() => setRet(true)} disabled={bekliyor}>
        {cevir("Reddet")}
      </button>
      <button className="btn btn-p btn-sm" type="button" onClick={() => yap(true)} disabled={bekliyor}>
        {cevir("Onayla")}
      </button>
      <Pencere
        acik={ret}
        kapat={() => setRet(false)}
        baslik={`${no} reddedilsin mi?`}
        aciklama="Seçilen hak edişler yeniden ödenebilir olur."
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setRet(false)}>
              {cevir("Vazgeç")}
            </button>
            <button className="btn btn-d" type="button" disabled={!gerekce.trim() || bekliyor} onClick={() => yap(false)}>
              {cevir("Reddet")}
            </button>
          </>
        }
      >
        <label className="lbl" htmlFor={`ret-${odeme}`}>
          {cevir("Ret gerekçesi ")}<span className="req">*</span>
        </label>
        <textarea id={`ret-${odeme}`} className="inp" value={gerekce} onChange={(e) => setGerekce(e.target.value)} />
        {hata && <p className="errm">{cevir(hata)}</p>}
      </Pencere>
      {bilgi.bilesen}
    </span>
  );
}

export function ItirazDugmesi({ ortak, komisyon, ad }: { ortak: string; komisyon: string; ad: string }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [sonuc, setSonuc] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  return (
    <>
      <button className="btn btn-s btn-sm" type="button" onClick={() => setAcik(true)}>
        {cevir("Sonuçlandır")}
      </button>
      <Pencere
        acik={acik}
        kapat={() => setAcik(false)}
        baslik="İtirazı sonuçlandır"
        aciklama={`${ad} komisyonu için iş ortağına iletilecek sonucu yazın. Tutar değişecekse yeni komisyon anlaşması değil, satış kaydı üzerinden düzeltin.`}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setAcik(false)}>
              {cevir("Vazgeç")}
            </button>
            <button
              className="btn btn-p"
              type="button"
              disabled={!sonuc.trim() || bekliyor}
              onClick={() =>
                baslat(async () => {
                  const r = await itirazSonuclandir(ortak, komisyon, sonuc);
                  if ("hata" in r) return setHata(r.hata);
                  setAcik(false);
                  router.refresh();
                })
              }
            >
              {cevir("Sonucu Kaydet")}
            </button>
          </>
        }
      >
        <label className="lbl" htmlFor={`it-${komisyon}`}>
          {cevir("Sonuç ")}<span className="req">*</span>
        </label>
        <textarea id={`it-${komisyon}`} className="inp" value={sonuc} onChange={(e) => setSonuc(e.target.value)} placeholder={cevir("Örn. Tutar anlaşmaya uygun, itiraz reddedildi.")} />
        {hata && <p className="errm">{cevir(hata)}</p>}
      </Pencere>
    </>
  );
}

export type Yonlendirme = {
  id: string;
  ad: string;
  sube: string;
  tarih: string;
  asama: string | null;
  sira: number | null;
  sorumlu: string | null;
  komisyon: number | null;
  komisyonDurum: [string, string] | null;
};

export function YonlendirmeTablosu({ satirlar, bugun }: { satirlar: Yonlendirme[]; bugun: string }) {
  const [sonuc, setSonuc] = useState("");
  const [donem, setDonem] = useState("3ay");
  const sinir = donem === "3ay" ? new Date(new Date(`${bugun}T00:00:00+03:00`).getTime() - 92 * 86400000).toISOString() : donem === "yil" ? `${bugun.slice(0, 4)}-01-01` : "";
  const grup = (s: number | null) => ((s ?? 0) >= 13 ? "kayip" : (s ?? 0) >= 9 ? "satis" : "devam");
  const gorunen = satirlar.filter((r) => (!sonuc || grup(r.sira) === sonuc) && (!sinir || r.tarih >= sinir));
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi px-4 py-3.5">
        <label htmlFor="yf" className="sr-only-tr">
          {cevir("Sonuç")}
        </label>
        <select id="yf" className="inp w-auto min-w-[200px]" value={sonuc} onChange={(e) => setSonuc(e.target.value)}>
          <option value="">{cevir("Tüm yönlendirmeler")}</option>
          <option value="devam">{cevir("Devam ediyor")}</option>
          <option value="satis">{cevir("Satışa döndü")}</option>
          <option value="kayip">{cevir("Sonuçlanmadı")}</option>
        </select>
        <select className="inp w-auto min-w-[150px]" aria-label={cevir("Dönem")} value={donem} onChange={(e) => setDonem(e.target.value)}>
          <option value="3ay">{cevir("Son 3 ay")}</option>
          <option value="yil">{cevir("Bu yıl")}</option>
          <option value="tum">{cevir("Tüm zamanlar")}</option>
        </select>
        <span className="flex-1" />
        <span className="max-w-[440px] text-xs text-soluk">{cevir("İlk kaynak ilişkisi değiştirilemez; hasta başka kanaldan dönse de yönlendirme bu iş ortağında kalır.")}</span>
      </div>
      {gorunen.length === 0 ? (
        <BosDurum baslik="Bu filtreyle yönlendirme yok" aciklama="Dönemi veya sonuç filtresini değiştirin." />
      ) : (
        <div className="overflow-x-auto">
          <table className="tb">
            <thead>
              <tr>
                <th>{cevir("Hasta")}</th>
                <th>{cevir("Şube")}</th>
                <th>{cevir("Yönlendirme tarihi")}</th>
                <th>{cevir("Satış aşaması")}</th>
                <th>{cevir("Sorumlu")}</th>
                <th className="num">{cevir("Komisyon")}</th>
                <th>{cevir("Komisyon durumu")}</th>
              </tr>
            </thead>
            <tbody>
              {gorunen.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/musteriler/${r.id}`} className="font-semibold">
                      {cevir(r.ad)}
                    </Link>
                  </td>
                  <td>{cevir(r.sube)}</td>
                  <td>{cevir(tarih(r.tarih))}</td>
                  <td>{r.asama ? <span className={`tag ${asamaSinifi(r.sira, (r.sira ?? 0) >= 13 ? "kayip" : null)}`}>{cevir(r.asama)}</span> : "—"}</td>
                  <td className={r.sorumlu ? "" : "text-silik"}>{cevir(r.sorumlu ?? "Ortak havuzda")}</td>
                  <td className="num font-semibold">{cevir(r.komisyon != null ? tl(r.komisyon) : "—")}</td>
                  <td>{r.komisyonDurum ? <span className={`tag ${r.komisyonDurum[1]}`}>{cevir(r.komisyonDurum[0])}</span> : <span className="tag t-gray">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="px-4 py-3 text-[13px] text-soluk">{cevir("{0} yönlendirme gösteriliyor", gorunen.length)}</div>
    </section>
  );
}
