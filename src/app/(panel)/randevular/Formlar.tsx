"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { cakismaKontrol, doktorDurum, doktorKaydet, randevuGerceklesti, randevuIptal, randevuKaydet, type Cakisma, type RandevuGirdisi } from "@/lib/eylemler/randevu";
import { Cekmece, Pencere } from "@/components/pencere";
import { IPTAL_NEDENLERI, RANDEVU_YERLERI, gunKodu, randevuDurumu, randevuNo, randevuTuruSinifi, saat, surecNo, tarih, tarihSaat } from "@/lib/etiketler";
import type { RandevuSatiri, Secenekler } from "./ortak";

const AY_UZUN = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** "28 Kasım 2026 · 10:30–11:15" */
export function randevuZamani(r: Pick<RandevuSatiri, "baslangic" | "bitis">) {
  const g = gunKodu(r.baslangic);
  return `${Number(g.slice(8))} ${AY_UZUN[Number(g.slice(5, 7)) - 1]} ${g.slice(0, 4)} · ${saat(r.baslangic)}–${saat(r.bitis)}`;
}
export const sureDk = (r: Pick<RandevuSatiri, "baslangic" | "bitis">) => Math.round((Date.parse(r.bitis) - Date.parse(r.baslangic)) / 60000);
export const sureMetin = (dk: number) => (dk >= 60 ? `${dk % 60 ? (dk / 60).toLocaleString("tr-TR", { maximumFractionDigits: 1 }) : dk / 60} saat` : `${dk} dk`);

const SAATLER = Array.from({ length: 41 }, (_, i) => {
  const dk = 8 * 60 + i * 15;
  return `${String(Math.floor(dk / 60)).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}`;
});
const SURELER = [30, 45, 60, 90, 120, 180, 240, 360, 420];
const VARSAYILAN: Record<string, { sure: number; yer: string }> = {
  "Ön Görüşme": { sure: 30, yer: "Görüşme Odası" },
  "Doktor Muayenesi": { sure: 45, yer: "Muayene Odası 1" },
  "Saç Ekimi İşlemi": { sure: 420, yer: "Ameliyathane" },
};
const NEDEN: Record<string, string> = { doktor: "aynı doktor", oda: "aynı oda", gorevli: "aynı görevli" };

/** Yeni randevu veya düzenleme çekmecesi; doktor, oda ve görevli çakışmasını canlı kontrol eder. */
export function RandevuFormu({
  kayit,
  varsayilanGun,
  secenekler,
  kapat,
  bitti,
}: {
  kayit: RandevuSatiri | null;
  varsayilanGun: string;
  secenekler: Secenekler;
  kapat: () => void;
  bitti: (m: string) => void;
}) {
  const router = useRouter();
  const ilkTur = secenekler.turler.find((t) => t.ad === "Doktor Muayenesi") ?? secenekler.turler[0];
  const ilkDoktor = secenekler.doktorlar.find((d) => d.aktif);
  const [f, setF] = useState<RandevuGirdisi>(() =>
    kayit
      ? {
          id: kayit.id,
          musteri_id: kayit.musteri_id,
          tur_id: kayit.tur_id,
          gun: gunKodu(kayit.baslangic),
          saat: saat(kayit.baslangic),
          sure: sureDk(kayit),
          gorevli: kayit.doktor_id ? `d:${kayit.doktor_id}` : `u:${kayit.sorumlu_id}`,
          yer: kayit.yer ?? "",
          notlar: kayit.notlar ?? "",
          cakisma_onayli: false,
        }
      : {
          musteri_id: "",
          tur_id: ilkTur?.id ?? 1,
          gun: varsayilanGun,
          saat: "10:00",
          sure: VARSAYILAN[ilkTur?.ad ?? ""]?.sure ?? 45,
          gorevli: ilkDoktor ? `d:${ilkDoktor.id}` : secenekler.gorevliler[0] ? `u:${secenekler.gorevliler[0].id}` : "",
          yer: VARSAYILAN[ilkTur?.ad ?? ""]?.yer ?? "Görüşme Odası",
          notlar: "",
          cakisma_onayli: false,
        },
  );
  const [cakisma, setCakisma] = useState<Cakisma[] | null>(null);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const istek = useRef(0);

  const kontrolEt = (g: RandevuGirdisi) => {
    const no = ++istek.current;
    setCakisma(null);
    void cakismaKontrol(g).then((c) => {
      if (no === istek.current) setCakisma(c);
    });
  };
  const degistir = (p: Partial<RandevuGirdisi>, kontrol = true) => {
    const yeni = { ...f, ...p, cakisma_onayli: kontrol ? false : f.cakisma_onayli };
    setF(yeni);
    if (kontrol) kontrolEt(yeni);
  };
  // Form açılınca ilk uygunluk kontrolü
  useEffect(() => {
    const no = ++istek.current;
    void cakismaKontrol(f).then((c) => {
      if (no === istek.current) setCakisma(c);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const engel = !!cakisma?.length && !f.cakisma_onayli;
  const kaydet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.musteri_id) return setDenendi(true);
    if (engel) return;
    setHata("");
    baslat(async () => {
      const r = await randevuKaydet(f);
      if ("hata" in r) return setHata(r.hata);
      kapat();
      router.refresh();
      bitti(kayit ? `${randevuNo(r.veri!.randevu_no)} güncellendi.` : `${randevuNo(r.veri!.randevu_no)} oluşturuldu.`);
    });
  };
  const musteriler = kayit && !secenekler.musteriler.some((m) => m.id === kayit.musteri_id) ? [{ id: kayit.musteri_id, ad: kayit.ad_soyad }, ...secenekler.musteriler] : secenekler.musteriler;

  return (
    <Cekmece
      acik
      kapat={kapat}
      baslik={kayit ? "Randevuyu Düzenle" : "Yeni Randevu"}
      aciklama="Doktor ve oda uygunluğu kaydetmeden önce kontrol edilir."
      form={{ onSubmit: kaydet, "aria-label": kayit ? "Randevuyu Düzenle" : "Yeni Randevu" }}
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            Vazgeç
          </button>
          <button className="btn btn-p" type="submit" disabled={engel || bekliyor}>
            Randevuyu Kaydet
          </button>
        </>
      }
    >
      <div>
        <label className="lbl" htmlFor="rf-m">
          Müşteri <span className="req">*</span>
        </label>
        <select id="rf-m" className="inp" aria-invalid={denendi && !f.musteri_id} value={f.musteri_id} disabled={!!kayit} onChange={(e) => degistir({ musteri_id: e.target.value }, false)}>
          <option value="">Müşteri seçin</option>
          {musteriler.map((m) => (
            <option key={m.id} value={m.id}>
              {m.ad}
            </option>
          ))}
        </select>
        {denendi && !f.musteri_id && <p className="errm">Müşteri seçin.</p>}
      </div>
      <div>
        <label className="lbl" htmlFor="rf-t">
          Randevu türü <span className="req">*</span>
        </label>
        <select
          id="rf-t"
          className="inp"
          value={f.tur_id}
          onChange={(e) => {
            const tur = secenekler.turler.find((t) => t.id === Number(e.target.value));
            const v = !kayit && tur ? VARSAYILAN[tur.ad] : undefined;
            degistir({ tur_id: Number(e.target.value), ...(v ? { sure: v.sure, yer: v.yer } : {}) });
          }}
        >
          {secenekler.turler.map((t) => (
            <option key={t.id} value={t.id}>
              {t.ad}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="lbl" htmlFor="rf-g">
            Gün <span className="req">*</span>
          </label>
          <input id="rf-g" className="inp px-2" type="date" value={f.gun} onChange={(e) => degistir({ gun: e.target.value })} />
        </div>
        <div>
          <label className="lbl" htmlFor="rf-s">
            Başlangıç <span className="req">*</span>
          </label>
          <select id="rf-s" className="inp" value={f.saat} onChange={(e) => degistir({ saat: e.target.value })}>
            {(SAATLER.includes(f.saat) ? SAATLER : [f.saat, ...SAATLER]).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="rf-d">
            Süre <span className="req">*</span>
          </label>
          <select id="rf-d" className="inp" value={f.sure} onChange={(e) => degistir({ sure: Number(e.target.value) })}>
            {(SURELER.includes(f.sure) ? SURELER : [f.sure, ...SURELER]).map((s) => (
              <option key={s} value={s}>
                {sureMetin(s)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="lbl" htmlFor="rf-p">
          Doktor / görevli <span className="req">*</span>
        </label>
        <select id="rf-p" className="inp" value={f.gorevli} onChange={(e) => degistir({ gorevli: e.target.value })}>
          {secenekler.doktorlar.some((d) => d.aktif) && (
            <optgroup label="Doktorlar">
              {secenekler.doktorlar
                .filter((d) => d.aktif || f.gorevli === `d:${d.id}`)
                .map((d) => (
                  <option key={d.id} value={`d:${d.id}`}>
                    {d.ad}
                  </option>
                ))}
            </optgroup>
          )}
          <optgroup label="Satış ekibi">
            {secenekler.gorevliler.map((g) => (
              <option key={g.id} value={`u:${g.id}`}>
                {g.ad}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      <div>
        <label className="lbl" htmlFor="rf-y">
          Yer <span className="req">*</span>
        </label>
        <select id="rf-y" className="inp" value={f.yer} onChange={(e) => degistir({ yer: e.target.value })}>
          {RANDEVU_YERLERI.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      {cakisma && cakisma.length > 0 && (
        <div role="alert" className="uyari uyari-k">
          <strong>Çakışma var.</strong>{" "}
          {cakisma.map((c) => `${c.ad_soyad} ${saat(c.baslangic)}–${saat(c.bitis)} (${NEDEN[c.neden] ?? c.neden})`).join("; ")}
          <label className="mt-2.5 flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={!!f.cakisma_onayli} onChange={(e) => degistir({ cakisma_onayli: e.target.checked }, false)} className="h-4 w-4 accent-[#B42318]" />
            Çakışmayı bilerek kaydet
          </label>
        </div>
      )}
      {cakisma && cakisma.length === 0 && (
        <div role="status" className="uyari uyari-y">
          Seçilen doktor ve oda bu saatte uygun.
        </div>
      )}
      <div>
        <label className="lbl" htmlFor="rf-n">
          Not
        </label>
        <textarea id="rf-n" className="inp" placeholder="Hazırlık bilgisi vb." value={f.notlar} onChange={(e) => degistir({ notlar: e.target.value }, false)} />
      </div>
      {hata && (
        <p role="alert" className="errm m-0">
          {hata}
        </p>
      )}
    </Cekmece>
  );
}

/** Randevu ayrıntısı: durum, görevli, yer, süre, satış süreci; iptal / düzenle / gerçekleşti. */
export function RandevuDetayi({
  r,
  cakisanlar,
  kapat,
  duzenle,
  bitti,
}: {
  r: RandevuSatiri;
  cakisanlar: RandevuSatiri[];
  kapat: () => void;
  duzenle: () => void;
  bitti: (m: string) => void;
}) {
  const router = useRouter();
  const [iptal, setIptal] = useState(false);
  const [bekliyor, baslat] = useTransition();
  const [hata, setHata] = useState("");
  const [durum, durumSinif] = randevuDurumu(r.durum, r.iptal_nedeni);
  const kapali = r.durum === "iptal" || r.durum === "tamamlandi";
  return (
    <>
      <Cekmece
        acik
        kapat={kapat}
        genislik={440}
        baslik={
          <>
            <span className={`tag ${randevuTuruSinifi(r.tur)} mb-1.5`}>{r.tur}</span>
            <span className="block">{r.ad_soyad}</span>
          </>
        }
        aciklama={`${randevuNo(r.randevu_no)} · ${randevuZamani(r)}`}
        altKisim={
          <>
            <button className="btn btn-t text-[#A3261C]" type="button" onClick={() => setIptal(true)} disabled={kapali}>
              İptal Et
            </button>
            <button className="btn btn-s" type="button" onClick={duzenle} disabled={kapali}>
              Düzenle
            </button>
            <button
              className="btn btn-p"
              type="button"
              disabled={kapali || bekliyor}
              onClick={() =>
                baslat(async () => {
                  const s = await randevuGerceklesti(r.id);
                  if ("hata" in s) return setHata(s.hata);
                  kapat();
                  router.refresh();
                  bitti(`${randevuNo(r.randevu_no)} gerçekleşti olarak işaretlendi.`);
                })
              }
            >
              Gerçekleşti
            </button>
          </>
        }
      >
        {cakisanlar.length > 0 && r.durum !== "iptal" && (
          <div role="alert" className="uyari uyari-k">
            <strong>Çakışma:</strong> {cakisanlar.map((b) => `${b.ad_soyad} (${saat(b.baslangic)}, ${b.gorevli_adi ?? "—"})`).join(", ")} ile aynı doktor/oda.
            {r.cakisma_onayli && " Bilerek kaydedildi."}
          </div>
        )}
        <dl className="kv m-0">
          <div>
            <dt>Durum</dt>
            <dd>
              <span className={`tag ${durumSinif}`}>{durum}</span>
            </dd>
          </div>
          {r.iptal_nedeni && (
            <div>
              <dt>İptal nedeni</dt>
              <dd>{r.iptal_nedeni}</dd>
            </div>
          )}
          <div>
            <dt>Doktor / görevli</dt>
            <dd>{r.gorevli_adi ?? "—"}</dd>
          </div>
          {r.doktor_id && (
            <div>
              <dt>Satış sorumlusu</dt>
              <dd>{r.sorumlu_adi ?? "—"}</dd>
            </div>
          )}
          <div>
            <dt>Yer</dt>
            <dd>{r.yer ?? "—"}</dd>
          </div>
          <div>
            <dt>Süre</dt>
            <dd>{sureMetin(sureDk(r))}</dd>
          </div>
          <div>
            <dt>Satış süreci</dt>
            <dd>{r.surec_no ? <Link href={`/musteriler/${r.musteri_id}`}>{surecNo(r.surec_no)}</Link> : <Link href={`/musteriler/${r.musteri_id}`}>Müşteri kartı</Link>}</dd>
          </div>
          <div className="border-b-0">
            <dt>Oluşturan</dt>
            <dd>
              {r.olusturan_adi ?? "—"} · {tarih(r.created_at)}
            </dd>
          </div>
        </dl>
        {r.notlar && (
          <div>
            <h3 className="m-0 mb-1.5 text-sm font-semibold">Not</h3>
            <p className="m-0 whitespace-pre-wrap text-sm text-ikincil">{r.notlar}</p>
          </div>
        )}
        <div>
          <h3 className="m-0 mb-2.5 text-sm font-semibold">Randevu geçmişi</h3>
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-[13px]">
            {Date.parse(r.updated_at) - Date.parse(r.created_at) > 5000 && (
              <li className="flex gap-2.5">
                <span className="mt-[5px] h-2 w-2 flex-none rounded-full bg-altin-500" />
                <span>
                  {r.durum === "iptal" ? "İptal edildi" : r.durum === "tamamlandi" ? "Gerçekleşti olarak işaretlendi" : "Randevu güncellendi"}
                  <span className="block text-xs text-soluk">{tarihSaat(r.updated_at)}</span>
                </span>
              </li>
            )}
            <li className="flex gap-2.5">
              <span className="mt-[5px] h-2 w-2 flex-none rounded-full bg-silik" />
              <span>
                Randevu oluşturuldu
                <span className="block text-xs text-soluk">
                  {r.olusturan_adi ?? "—"} · {tarihSaat(r.created_at)}
                </span>
              </span>
            </li>
          </ol>
        </div>
        {hata && <p className="errm m-0">{hata}</p>}
      </Cekmece>
      {iptal && (
        <IptalPenceresi
          r={r}
          kapat={() => setIptal(false)}
          bitti={(m) => {
            setIptal(false);
            kapat();
            bitti(m);
          }}
        />
      )}
    </>
  );
}

export function IptalPenceresi({ r, kapat, bitti }: { r: RandevuSatiri; kapat: () => void; bitti: (m: string) => void }) {
  const router = useRouter();
  const [neden, setNeden] = useState("");
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const iptalEt = () => {
    if (!neden) return setDenendi(true);
    baslat(async () => {
      const s = await randevuIptal(r.id, neden);
      if ("hata" in s) return setHata(s.hata);
      router.refresh();
      bitti(`${randevuNo(r.randevu_no)} iptal edildi.`);
    });
  };
  return (
    <Pencere
      acik
      kapat={kapat}
      baslik="Randevu iptal edilsin mi?"
      aciklama={`${r.ad_soyad} · ${randevuZamani(r)}. İptal edilen randevu silinmez, geçmişte görünür.`}
      altKisim={
        <>
          <button className="btn btn-s" type="button" onClick={kapat}>
            Vazgeç
          </button>
          <button className="btn btn-d" type="button" onClick={iptalEt} disabled={bekliyor}>
            Randevuyu İptal Et
          </button>
        </>
      }
    >
      <label className="lbl" htmlFor="ip-n">
        İptal nedeni <span className="req">*</span>
      </label>
      <select id="ip-n" className="inp" aria-invalid={denendi && !neden} value={neden} onChange={(e) => setNeden(e.target.value)}>
        <option value="">Seçin</option>
        {IPTAL_NEDENLERI.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      {denendi && !neden && <p className="errm">İptal nedeni zorunludur.</p>}
      {hata && <p className="errm">{hata}</p>}
    </Pencere>
  );
}

/** Doktor listesi (yöneticiler ekler, pasife alır). */
export function DoktorPenceresi({ doktorlar, kapat }: { doktorlar: Secenekler["doktorlar"]; kapat: () => void }) {
  const router = useRouter();
  const [ad, setAd] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const yap = (f: () => Promise<{ hata: string } | { tamam: true }>) =>
    baslat(async () => {
      const r = await f();
      if ("hata" in r) return setHata(r.hata);
      setHata("");
      router.refresh();
    });
  return (
    <Pencere acik kapat={kapat} baslik="Doktorlar" aciklama="Takvimde ve randevu formunda listelenen doktorlar. Pasif doktorların geçmiş randevuları korunur." altKisim={<button className="btn btn-s" type="button" onClick={kapat}>Kapat</button>}>
      <ul className="m-0 flex list-none flex-col p-0">
        {doktorlar.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 border-b border-cizgi-acik py-2.5 text-sm">
            <span className={d.aktif ? "font-semibold" : "text-silik"}>{d.ad}</span>
            <button className="btn btn-t btn-sm" type="button" disabled={bekliyor} onClick={() => yap(() => doktorDurum(d.id, !d.aktif))}>
              {d.aktif ? "Pasife Al" : "Aktife Al"}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          yap(async () => {
            const r = await doktorKaydet(ad);
            if (!("hata" in r)) setAd("");
            return r;
          });
        }}
      >
        <label htmlFor="dk-ad" className="sr-only-tr">
          Doktor adı
        </label>
        <input id="dk-ad" className="inp" placeholder="Ad soyad (Dr. eklenir)" value={ad} onChange={(e) => setAd(e.target.value)} />
        <button className="btn btn-p" type="submit" disabled={!ad.trim() || bekliyor}>
          Ekle
        </button>
      </form>
      {hata && (
        <p className="errm flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5" />
          {hata}
        </p>
      )}
    </Pencere>
  );
}
