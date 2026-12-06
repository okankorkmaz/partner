"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import {
  adayAnaliziKaydet,
  fotograflarDegisti,
  gorevEkle,
  gorusmeEkle,
  notEkle,
  surecAc,
  type AdayAnalizi,
} from "@/lib/eylemler/musteri";
import { AdayAnaliziAlanlari, FotografAlanlari, fotografSil, fotograflariYukle, type FotoSecimi } from "@/components/AdayAnalizi";
import { GORUSME_SONUCU, GORUSME_TURLERI, PARA_BIRIMLERI } from "@/lib/etiketler";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { SatirMenusu } from "../SatirMenusu";
import { cevir } from "@/lib/i18n";

export function DetayMenusu(p: { id: string; ad: string; durum: string; yonetici: boolean }) {
  if (p.durum === "arsiv" && !p.yonetici) return null;
  return (
    <div className="relative">
      <SatirMenusu {...p} detay />
    </div>
  );
}

function simdiYerel() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function GorusmeFormu({ musteriId, surecId }: { musteriId: string; surecId: string | null }) {
  const [tur, setTur] = useState<string>("Telefon");
  const [ozet, setOzet] = useState("");
  const [sonuc, setSonuc] = useState("basarili");
  const [zaman, setZaman] = useState(simdiYerel);
  const [para, setPara] = useState("TRY");
  const [teklifTutari, setTeklifTutari] = useState("");
  const [harcama, setHarcama] = useState("");
  const [harcamaAck, setHarcamaAck] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const ulasilamadi = sonuc === "ulasilamadi";

  return (
    <form
      className="card flex flex-col gap-4 p-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setHata("");
        if (!ozet.trim() && !ulasilamadi) {
          setHata("Görüşme özetini yazın.");
          return;
        }
        baslat(async () => {
          const s = await gorusmeEkle({
            musteri_id: musteriId,
            surec_id: surecId,
            tur,
            sonuc,
            tarih: zaman,
            notlar: ozet,
            teklif_tutari: teklifTutari,
            harcama_tutari: harcama,
            harcama_aciklama: harcamaAck,
            para_birimi: para,
          });
          if ("hata" in s) setHata(s.hata);
          else {
            setOzet("");
            setTeklifTutari("");
            setHarcama("");
            setHarcamaAck("");
            setZaman(simdiYerel());
            bilgi.goster("Görüşme kaydedildi");
          }
        });
      }}
    >
      <h2 className="m-0 text-base font-semibold">{cevir("Görüşme ekle")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="lbl" htmlFor="g-tur">
            {cevir("Görüşme türü ")}<span className="req">*</span>
          </label>
          <select id="g-tur" className="inp" value={tur} onChange={(e) => setTur(e.target.value)}>
            {GORUSME_TURLERI.map((t) => (
              <option key={t}>{cevir(t)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="g-za">
            {cevir("Tarih ve saat")}
          </label>
          <input id="g-za" type="datetime-local" className="inp" value={zaman} max={simdiYerel()} onChange={(e) => setZaman(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="lbl" htmlFor="g-oz">
          {cevir("Görüşme özeti ")}{!ulasilamadi && <span className="req">*</span>}
        </label>
        <textarea
          id="g-oz"
          className="inp"
          value={ozet}
          onChange={(e) => setOzet(e.target.value)}
          placeholder={cevir("Konuşulanlar ve hastanın beklentisi")}
          aria-invalid={!!hata && !ozet.trim()}
        />
      </div>
      <div>
        <label className="lbl" htmlFor="g-so">
          {cevir("Sonuç")}
        </label>
        <select id="g-so" className="inp" value={sonuc} onChange={(e) => setSonuc(e.target.value)}>
          {Object.entries(GORUSME_SONUCU).map(([k, ad]) => (
            <option key={k} value={k}>
              {cevir(ad)}
            </option>
          ))}
        </select>
        <p className="hint">{cevir("\"Ulaşılamadı\" dışındaki sonuçlar ilk iletişimi tamamlar ve aday 24 saat kuralından çıkar.")}</p>
      </div>
      <div role="group" aria-labelledby="g-tutar" className="flex flex-col gap-3 rounded-xl border border-cizgi bg-[#F8F9FB] px-4 py-3.5">
        <p id="g-tutar" className="m-0 text-sm font-semibold text-metin">
          {cevir("Teklif ve harcama ")}<span className="text-xs font-normal text-soluk">{cevir("(isteğe bağlı)")}</span>
        </p>
        <div className="grid gap-3 sm:grid-cols-[110px_1fr_1fr]">
          <div>
            <label className="lbl" htmlFor="g-pb">
              {cevir("Para birimi")}
            </label>
            <select id="g-pb" className="inp bg-white" value={para} onChange={(e) => setPara(e.target.value)}>
              {PARA_BIRIMLERI.map(([k]) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="lbl" htmlFor="g-tt">
              {cevir("Konuşulan teklif tutarı")}
            </label>
            <input id="g-tt" className="inp bg-white" inputMode="decimal" placeholder={cevir("Örn. 150.000")} value={teklifTutari} onChange={(e) => setTeklifTutari(e.target.value)} />
          </div>
          <div>
            <label className="lbl" htmlFor="g-ht">
              {cevir("Harcama tutarı")}
            </label>
            <input id="g-ht" className="inp bg-white" inputMode="decimal" placeholder={cevir("Örn. 2.500")} value={harcama} onChange={(e) => setHarcama(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="lbl" htmlFor="g-ha">
            {cevir("Harcama açıklaması")}
          </label>
          <input id="g-ha" className="inp bg-white" placeholder={cevir("Örn. ilaç, kargo, konaklama")} value={harcamaAck} onChange={(e) => setHarcamaAck(e.target.value)} />
        </div>
      </div>
      {hata && (
        <p className="errm m-0" role="alert">
          {cevir(hata)}
        </p>
      )}
      <button className="btn btn-p self-start" type="submit" disabled={bekliyor}>
        {cevir(bekliyor ? "Kaydediliyor…" : "Görüşmeyi Kaydet")}
      </button>
      {bilgi.bilesen}
    </form>
  );
}

export function NotFormu({ musteriId }: { musteriId: string }) {
  const [metin, setMetin] = useState("");
  const [ozel, setOzel] = useState(true);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  return (
    <div className="mb-2">
      <label className="lbl" htmlFor="n-txt">
        {cevir("Yeni not")}
      </label>
      <textarea id="n-txt" className="inp" placeholder={cevir("Not yazın…")} value={metin} onChange={(e) => setMetin(e.target.value)} />
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[13px] text-ikincil">
          <input type="checkbox" checked={ozel} onChange={(e) => setOzel(e.target.checked)} className="h-4 w-4 accent-lacivert-900" />
          {cevir("Özel not (iş ortakları göremez)")}
        </label>
        <button
          className="btn btn-p btn-sm"
          type="button"
          disabled={bekliyor || !metin.trim()}
          onClick={() =>
            baslat(async () => {
              setHata("");
              const s = await notEkle(musteriId, metin, ozel);
              if ("hata" in s) setHata(s.hata);
              else {
                setMetin("");
                bilgi.goster("Not eklendi");
              }
            })
          }
        >
          {cevir("Notu Ekle")}
        </button>
      </div>
      {hata && <p className="errm">{cevir(hata)}</p>}
      {bilgi.bilesen}
    </div>
  );
}

export function GorevFormu({
  musteriId,
  acikBaslar,
  satiscilar,
}: {
  musteriId: string;
  acikBaslar: boolean;
  satiscilar: { id: string; ad_soyad: string }[];
}) {
  const router = useRouter();
  const yol = usePathname();
  const sp = useSearchParams();
  const [acik, setAcik] = useState(acikBaslar);
  const [f, setF] = useState({ baslik: "", son: "", oncelik: "normal", sorumlu: "" });
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const kapat = () => {
    setAcik(false);
    if (sp.get("yeni")) router.replace(`${yol}?sekme=gorevler`, { scroll: false });
  };
  return (
    <>
      <div className="flex justify-end">
        <button className="btn btn-p btn-sm" type="button" onClick={() => setAcik(true)}>
          <Plus />
          {cevir("Görev Ekle")}
        </button>
      </div>
      <Cekmece
        acik={acik}
        kapat={kapat}
        baslik="Yeni Görev"
        aciklama="Görev bu hastaya bağlanır ve sorumlunun görev listesine düşer."
        form={{
          onSubmit: (e) => {
            e.preventDefault();
            setHata("");
            if (!f.baslik.trim()) {
              setHata("Görev başlığı yazın.");
              return;
            }
            baslat(async () => {
              const s = await gorevEkle({ musteri_id: musteriId, baslik: f.baslik, son_tarih: f.son, oncelik: f.oncelik, sorumlu_id: f.sorumlu });
              if ("hata" in s) setHata(s.hata);
              else {
                setF({ baslik: "", son: "", oncelik: "normal", sorumlu: "" });
                kapat();
                bilgi.goster("Görev eklendi");
              }
            });
          },
        }}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={kapat}>
              {cevir("Vazgeç")}
            </button>
            <button className="btn btn-p" type="submit" disabled={bekliyor}>
              {cevir(bekliyor ? "Kaydediliyor…" : "Görevi Kaydet")}
            </button>
          </>
        }
      >
        <div>
          <label className="lbl" htmlFor="gv-b">
            {cevir("Görev ")}<span className="req">*</span>
          </label>
          <input id="gv-b" className="inp" value={f.baslik} onChange={(e) => setF({ ...f, baslik: e.target.value })} placeholder={cevir("Örn. teklif dönüşünü ara")} autoFocus />
        </div>
        <div>
          <label className="lbl" htmlFor="gv-s">
            {cevir("Son tarih")}
          </label>
          <input id="gv-s" type="datetime-local" className="inp" value={f.son} onChange={(e) => setF({ ...f, son: e.target.value })} />
        </div>
        <div>
          <label className="lbl" htmlFor="gv-o">
            {cevir("Öncelik")}
          </label>
          <select id="gv-o" className="inp" value={f.oncelik} onChange={(e) => setF({ ...f, oncelik: e.target.value })}>
            <option value="yuksek">{cevir("Yüksek")}</option>
            <option value="normal">{cevir("Normal")}</option>
            <option value="dusuk">{cevir("Düşük")}</option>
          </select>
        </div>
        {satiscilar.length > 0 && (
          <div>
            <label className="lbl" htmlFor="gv-k">
              {cevir("Sorumlu")}
            </label>
            <select id="gv-k" className="inp" value={f.sorumlu} onChange={(e) => setF({ ...f, sorumlu: e.target.value })}>
              <option value="">{cevir("Kendime")}</option>
              {satiscilar.map((s) => (
                <option key={s.id} value={s.id}>
                  {cevir(s.ad_soyad)}
                </option>
              ))}
            </select>
          </div>
        )}
        {hata && (
          <p className="errm" role="alert">
            {cevir(hata)}
          </p>
        )}
      </Cekmece>
      {bilgi.bilesen}
    </>
  );
}

export function YeniSurecDugmesi({ musteriId, satiscilar }: { musteriId: string; satiscilar: { id: string; ad_soyad: string }[] }) {
  const [acik, setAcik] = useState(false);
  const [hizmet, setHizmet] = useState("");
  const [sorumlu, setSorumlu] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  return (
    <>
      <button className="btn btn-s btn-sm" type="button" onClick={() => setAcik(true)}>
        {cevir("+ Yeni Süreç")}
      </button>
      <Pencere
        acik={acik}
        kapat={() => setAcik(false)}
        baslik="Yeni satış süreci"
        aciklama="Mevcut hasta için yeni bir hizmet talebi açılır. Süreç Yeni Talep aşamasında başlar."
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setAcik(false)}>
              {cevir("Vazgeç")}
            </button>
            <button
              className="btn btn-p"
              type="button"
              disabled={bekliyor}
              onClick={() =>
                baslat(async () => {
                  setHata("");
                  const s = await surecAc(musteriId, hizmet, sorumlu);
                  if ("hata" in s) setHata(s.hata);
                  else {
                    setAcik(false);
                    setHizmet("");
                    bilgi.goster("Satış süreci açıldı");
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
            <label className="lbl" htmlFor="ys-h">
              {cevir("İlgilendiği işlem")}
            </label>
            <input id="ys-h" className="inp" value={hizmet} onChange={(e) => setHizmet(e.target.value)} placeholder={cevir("Örn. FUE 4.000 greft")} />
          </div>
          {satiscilar.length > 0 && (
            <div>
              <label className="lbl" htmlFor="ys-s">
                {cevir("Sorumlu")}
              </label>
              <select id="ys-s" className="inp" value={sorumlu} onChange={(e) => setSorumlu(e.target.value)}>
                <option value="">{cevir("Hastanın sorumlusu")}</option>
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
      {bilgi.bilesen}
    </>
  );
}

/** Saç analizi alanları ve 4 açılı fotoğrafı düzenleme çekmecesi. */
export function AdayAnaliziDuzenle({
  musteriId,
  deger,
  fotolar,
}: {
  musteriId: string;
  deger: AdayAnalizi;
  fotolar: Record<string, string>;
}) {
  const [acik, setAcik] = useState(false);
  const [analiz, setAnaliz] = useState(deger);
  const [secim, setSecim] = useState<FotoSecimi>({});
  const [silinecek, setSilinecek] = useState<string[]>([]);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const ac = () => {
    setAnaliz(deger);
    setSecim({});
    setSilinecek([]);
    setHata("");
    setAcik(true);
  };
  const mevcut = Object.fromEntries(Object.entries(fotolar).filter(([k]) => !silinecek.includes(k)));
  const kaydet = (ev: React.FormEvent) => {
    ev.preventDefault();
    baslat(async () => {
      setHata("");
      const s = await adayAnaliziKaydet(musteriId, analiz);
      if ("hata" in s) {
        setHata(s.hata);
        return;
      }
      for (const aci of silinecek) {
        if (secim[aci]) continue;
        const h = await fotografSil(musteriId, aci);
        if (h) {
          setHata(h);
          return;
        }
      }
      if (Object.keys(secim).length) {
        const h = await fotograflariYukle(musteriId, secim);
        if (h) {
          setHata(h);
          await fotograflarDegisti(musteriId);
          return;
        }
      }
      await fotograflarDegisti(musteriId);
      setAcik(false);
      bilgi.goster("Saç analizi güncellendi");
    });
  };
  return (
    <>
      <button className="btn btn-s btn-sm" type="button" onClick={ac}>
        {cevir("Saç analizini düzenle")}
      </button>
      <Cekmece
        acik={acik}
        kapat={() => setAcik(false)}
        baslik="Saç analizi"
        aciklama="Norwood derecesi, dökülme süresi, işlem zamanı, teknik, ülke, dil ve fotoğraflar."
        genislik={560}
        form={{ onSubmit: kaydet, "aria-label": "Saç analizi" } as React.FormHTMLAttributes<HTMLFormElement>}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setAcik(false)}>
              {cevir("Vazgeç")}
            </button>
            <button className="btn btn-p" type="submit" disabled={bekliyor}>
              {cevir(bekliyor ? "Kaydediliyor…" : "Kaydet")}
            </button>
          </>
        }
      >
        <AdayAnaliziAlanlari deger={analiz} degistir={setAnaliz} onek="sa" />
        <FotografAlanlari
          secim={secim}
          degistir={setSecim}
          mevcut={mevcut}
          sil={(aci) => setSilinecek((x) => [...x, aci])}
          onek="sa"
        />
        {hata && (
          <p className="errm" role="alert">
            {cevir(hata)}
          </p>
        )}
      </Cekmece>
      {bilgi.bilesen}
    </>
  );
}
