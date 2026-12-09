"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Building2, Download, History, LayoutGrid, Plus, SlidersHorizontal, Tag, TextCursorInput } from "lucide-react";
import { KATEGORILER, KATEGORI_ADI, KATEGORI_ACIKLAMA } from "@/lib/estetik";
import {
  etiketKaydet,
  etiketSil,
  estetikKaydet,
  genelKaydet,
  ozelAlanDurumu,
  ozelAlanEkle,
  ozelAlanSira,
  sirketKaydet,
  type EstetikAyari,
  type GenelAyar,
  type Klinik,
  type SirketAyari,
} from "@/lib/eylemler/ayar";
import { tarihSaat, gunKodu, veriMetni } from "@/lib/etiketler";
import { csvIndir } from "@/lib/csv";
import { Cekmece, Pencere, useBilgi } from "@/components/pencere";
import { BosDurum, SayfaBasligi } from "@/components/ui";
import { aktifDil, cevir, DILLER, dilGecerli } from "@/lib/i18n";
import { dilDegistir } from "@/lib/eylemler/dil";

export type Bolum = "sirket" | "genel" | "kategori" | "etiket" | "alan" | "denetim";
export type Etiket = { id: number; ad: string; renk: string; kullanim: string; created_at: string; olusturan: string; kayit: number };
export type OzelAlan = { id: number; ad: string; tur: string; secenekler: string[]; zorunlu: boolean; ortak_gorur: boolean; aktif: boolean; sira: number };
export type DenetimSatiri = {
  id: number;
  islem: string;
  tablo: string;
  kayit_id: string | null;
  onceki: Record<string, unknown> | null;
  yeni: Record<string, unknown> | null;
  created_at: string;
  kullanici: string;
};

const BOLUM_ADI: [Bolum, string, typeof Building2][] = [
  ["sirket", "Şirket Bilgileri", Building2],
  ["genel", "Genel Ayarlar", SlidersHorizontal],
  ["kategori", "Hizmet Kategorileri", LayoutGrid],
  ["etiket", "Etiket Yönetimi", Tag],
  ["alan", "Hasta Özel Alanları", TextCursorInput],
  ["denetim", "İşlem Geçmişi / Denetim", History],
];

/** [ad, zemin, metin] */
export const ETIKET_RENKLERI: [string, string, string][] = [
  ["Lacivert", "#E6EBF5", "#0F1E3D"],
  ["Altın", "#F6EEDF", "#7A5A22"],
  ["Mavi", "#E6EEFC", "#1E4FB8"],
  ["Yeşil", "#E3F4EC", "#166A45"],
  ["Turuncu", "#FDEEDF", "#9A4A0B"],
  ["Kırmızı", "#FBE7E5", "#A3261C"],
];
const renkBul = (hex: string) => ETIKET_RENKLERI.find((r) => r[2].toLowerCase() === hex.toLowerCase()) ?? ["", "#EEF0F4", hex];

function Bolumbasligi({ children, sag }: { children: React.ReactNode; sag?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p className="m-0 text-[11px] font-bold tracking-wider text-soluk">{cevir(children)}</p>
      {cevir(sag)}
    </div>
  );
}

function Alan({ id, etiket, zorunlu, ipucu, children }: { id: string; etiket: string; zorunlu?: boolean; ipucu?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="lbl" htmlFor={id}>
        {cevir(etiket)} {zorunlu && <span className="req">*</span>}
      </label>
      {cevir(children)}
      {ipucu && <p className="hint">{cevir(ipucu)}</p>}
    </div>
  );
}

export function AyarEkrani({
  bolum,
  anaYonetici,
  sirket,
  genel,
  estetik,
  aiAnahtari,
  etiketler,
  alanlar,
  denetim,
  simdi,
}: {
  estetik: Partial<EstetikAyari>;
  aiAnahtari: boolean;
  simdi: number;
  bolum: Bolum;
  anaYonetici: boolean;
  sirket: Partial<SirketAyari>;
  genel: Partial<GenelAyar>;
  etiketler: Etiket[];
  alanlar: OzelAlan[];
  denetim: DenetimSatiri[];
}) {
  const bolumler = BOLUM_ADI.filter(([k]) => k !== "denetim" || anaYonetici);
  const baslik = BOLUM_ADI.find(([k]) => k === bolum)![1];
  return (
    <>
      <SayfaBasligi
        baslik="Ayarlar"
        aciklama="Şirket bilgileri, iş kuralları, etiketler ve hasta kartı alanları. Değişiklikler denetim kayıtlarına yazılır."
        konum={[{ ad: "Ana Sayfa", yol: "/" }, { ad: "Ayarlar", yol: "/ayarlar" }, { ad: baslik }]}
      />
      <div className="flex flex-wrap items-start gap-5">
        <nav aria-label={cevir("Ayar bölümleri")} className="card flex w-full gap-1 overflow-x-auto p-2 md:w-60 md:flex-none md:flex-col md:gap-0.5">
          {bolumler.map(([k, ad, Ikon]) => {
            const aktif = k === bolum;
            return (
              <Link
                key={k}
                href={`/ayarlar?bolum=${k}`}
                aria-current={aktif ? "page" : undefined}
                className={`flex h-[42px] flex-none items-center gap-2.5 whitespace-nowrap rounded-[10px] px-3 text-sm font-semibold no-underline ${aktif ? "bg-lacivert-900 text-white" : "text-ikincil hover:bg-zemin"}`}
              >
                <Ikon className={`h-[18px] w-[18px] ${aktif ? "text-altin-500" : "text-soluk"}`} strokeWidth={1.8} />
                {cevir(ad)}
              </Link>
            );
          })}
        </nav>
        <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-[18px]">
          {bolum === "sirket" && <SirketBolumu ilk={sirket} />}
          {bolum === "genel" && <GenelBolum ilk={genel} />}
          {bolum === "kategori" && <KategoriBolumu ilk={estetik} aiAnahtari={aiAnahtari} />}
          {bolum === "etiket" && <EtiketBolumu etiketler={etiketler} />}
          {bolum === "alan" && <AlanBolumu alanlar={alanlar} />}
          {bolum === "denetim" && <DenetimBolumu kayitlar={denetim} simdi={simdi} />}
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------
function SirketBolumu({ ilk }: { ilk: Partial<SirketAyari> }) {
  const [f, setF] = useState<SirketAyari>({
    unvan: ilk.unvan ?? "",
    marka: ilk.marka ?? "",
    vergi_dairesi: ilk.vergi_dairesi ?? "",
    vergi_no: ilk.vergi_no ?? "",
    telefon: ilk.telefon ?? "",
    e_posta: ilk.e_posta ?? "",
    adres: ilk.adres ?? "",
    klinikler: ilk.klinikler ?? [],
  });
  const [denendi, setDenendi] = useState(false);
  const [klinik, setKlinik] = useState<{ i: number; k: Klinik } | null>(null);
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const bos = (s: string) => denendi && !s.trim();
  const g = (alan: keyof Omit<SirketAyari, "klinikler">) => ({
    id: `s-${alan}`,
    className: "inp",
    value: f[alan],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [alan]: e.target.value }),
  });

  const kaydetVe = (yeni: SirketAyari, mesaj: string) =>
    baslat(async () => {
      const s = await sirketKaydet(yeni);
      bilgi.goster("hata" in s ? s.hata : mesaj);
    });

  return (
    <form
      className="card flex flex-col gap-6 p-[22px]"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setDenendi(true);
        if (!f.unvan.trim() || !f.marka.trim() || !f.telefon.trim() || !f.adres.trim()) return;
        kaydetVe(f, "Şirket bilgileri kaydedildi. Değişiklik denetim kaydına yazıldı.");
      }}
    >
      <div>
        <Bolumbasligi>{cevir("ŞİRKET BİLGİLERİ")}</Bolumbasligi>
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan id="s-unvan" etiket="Ticari unvan" zorunlu>
            <input {...g("unvan")} aria-invalid={bos(f.unvan) || undefined} />
            {bos(f.unvan) && <p className="errm">{cevir("Ticari unvan zorunludur.")}</p>}
          </Alan>
          <Alan id="s-marka" etiket="Marka adı" zorunlu>
            <input {...g("marka")} aria-invalid={bos(f.marka) || undefined} />
            {bos(f.marka) && <p className="errm">{cevir("Marka adı zorunludur.")}</p>}
          </Alan>
          <Alan id="s-vergi_dairesi" etiket="Vergi dairesi">
            <input {...g("vergi_dairesi")} />
          </Alan>
          <Alan id="s-vergi_no" etiket="Vergi no">
            <input {...g("vergi_no")} inputMode="numeric" />
          </Alan>
          <Alan id="s-telefon" etiket="Telefon" zorunlu>
            <input {...g("telefon")} inputMode="tel" aria-invalid={bos(f.telefon) || undefined} />
            {bos(f.telefon) && <p className="errm">{cevir("Telefon zorunludur.")}</p>}
          </Alan>
          <Alan id="s-e_posta" etiket="E-posta">
            <input {...g("e_posta")} type="email" />
          </Alan>
          <div className="sm:col-span-2">
            <Alan id="s-adres" etiket="Adres" zorunlu>
              <input {...g("adres")} aria-invalid={bos(f.adres) || undefined} />
              {bos(f.adres) && <p className="errm">{cevir("Adres zorunludur.")}</p>}
            </Alan>
          </div>
        </div>
      </div>

      <div>
        <Bolumbasligi
          sag={
            <button className="btn btn-s btn-sm" type="button" onClick={() => setKlinik({ i: -1, k: { ad: "", odalar: "", saatler: "", aktif: true } })}>
              <Plus />{cevir(" Klinik / Oda Ekle")}
            </button>
          }
        >
          {cevir("KLİNİK VE ODALAR")}
        </Bolumbasligi>
        {f.klinikler.length === 0 ? (
          <p className="m-0 rounded-[10px] bg-zemin px-4 py-6 text-center text-sm text-soluk">{cevir("Henüz klinik eklenmedi.")}</p>
        ) : (
          <div className="overflow-x-auto rounded-[10px] border border-cizgi">
            <table className="tb">
              <thead>
                <tr>
                  <th>{cevir("Klinik")}</th>
                  <th>{cevir("Odalar")}</th>
                  <th>{cevir("Çalışma saatleri")}</th>
                  <th>{cevir("Durum")}</th>
                  <th>
                    <span className="sr-only-tr">{cevir("İşlem")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {f.klinikler.map((k, i) => (
                  <tr key={i}>
                    <td className="font-semibold">{cevir(k.ad)}</td>
                    <td>{cevir(k.odalar || "—")}</td>
                    <td>{cevir(k.saatler || "—")}</td>
                    <td>
                      <span className={`tag ${k.aktif ? "t-green" : "t-gray"}`}>{cevir(k.aktif ? "Aktif" : "Pasif")}</span>
                    </td>
                    <td className="text-right">
                      <button className="btn btn-t btn-sm" type="button" onClick={() => setKlinik({ i, k })}>
                        {cevir("Düzenle")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex justify-end border-t border-cizgi pt-4">
        <button className="btn btn-p" type="submit" disabled={bekliyor}>
          {cevir(bekliyor ? "Kaydediliyor…" : "Kaydet")}
        </button>
      </div>

      <Pencere
        acik={!!klinik}
        kapat={() => setKlinik(null)}
        baslik={klinik?.i === -1 ? "Klinik / oda ekle" : "Kliniği düzenle"}
        genislik={520}
        altKisim={
          <>
            {klinik && klinik.i >= 0 && (
              <button
                className="btn btn-t mr-auto text-hata"
                type="button"
                onClick={() => {
                  const yeni = { ...f, klinikler: f.klinikler.filter((_, j) => j !== klinik.i) };
                  setF(yeni);
                  setKlinik(null);
                  kaydetVe(yeni, "Klinik kaldırıldı.");
                }}
              >
                {cevir("Kaldır")}
              </button>
            )}
            <button className="btn btn-s" type="button" onClick={() => setKlinik(null)}>
              {cevir("Vazgeç")}
            </button>
            <button
              className="btn btn-p"
              type="button"
              disabled={!klinik?.k.ad.trim()}
              onClick={() => {
                if (!klinik) return;
                const liste = [...f.klinikler];
                if (klinik.i === -1) liste.push(klinik.k);
                else liste[klinik.i] = klinik.k;
                const yeni = { ...f, klinikler: liste };
                setF(yeni);
                setKlinik(null);
                kaydetVe(yeni, klinik.i === -1 ? "Klinik eklendi." : "Klinik güncellendi.");
              }}
            >
              {cevir("Kaydet")}
            </button>
          </>
        }
      >
        {klinik && (
          <div className="flex flex-col gap-4">
            <Alan id="k-ad" etiket="Klinik adı" zorunlu>
              <input id="k-ad" className="inp" value={klinik.k.ad} onChange={(e) => setKlinik({ ...klinik, k: { ...klinik.k, ad: e.target.value } })} />
            </Alan>
            <Alan id="k-oda" etiket="Odalar" ipucu="Virgülle ayırın.">
              <input id="k-oda" className="inp" value={klinik.k.odalar} onChange={(e) => setKlinik({ ...klinik, k: { ...klinik.k, odalar: e.target.value } })} />
            </Alan>
            <Alan id="k-saat" etiket="Çalışma saatleri">
              <input
                id="k-saat"
                className="inp"
                placeholder={cevir("Pzt–Cmt 08:00–19:00")}
                value={klinik.k.saatler}
                onChange={(e) => setKlinik({ ...klinik, k: { ...klinik.k, saatler: e.target.value } })}
              />
            </Alan>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-lacivert-900" checked={klinik.k.aktif} onChange={(e) => setKlinik({ ...klinik, k: { ...klinik.k, aktif: e.target.checked } })} />
              {cevir("Aktif")}
            </label>
          </div>
        )}
      </Pencere>
      {bilgi.bilesen}
    </form>
  );
}

// ---------------------------------------------------------------------
function KategoriBolumu({ ilk, aiAnahtari }: { ilk: Partial<EstetikAyari>; aiAnahtari: boolean }) {
  const bas: EstetikAyari = {
    kategoriler: ilk.kategoriler ?? ["sac"],
    ai_gorsel: !!ilk.ai_gorsel,
    ai_gunluk_sinir: Number(ilk.ai_gunluk_sinir ?? 50),
  };
  const [f, setF] = useState<EstetikAyari>(bas);
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const degisti = JSON.stringify(f) !== JSON.stringify(bas);
  return (
    <form
      className="card flex flex-col gap-6 p-[22px]"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        baslat(async () => {
          const s = await estetikKaydet(f);
          bilgi.goster("hata" in s ? s.hata : "Ayarlar kaydedildi. Değişiklik denetim kaydına yazıldı.");
        });
      }}
    >
      <div>
        <Bolumbasligi>{cevir("QR BAŞVURU FORMUNDAKİ KATEGORİLER")}</Bolumbasligi>
        <div className="flex flex-col gap-2.5">
          {KATEGORILER.map((k) => (
            <label key={k} className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-lacivert-900"
                checked={k === "sac" || f.kategoriler.includes(k)}
                disabled={k === "sac"}
                onChange={(e) => setF({ ...f, kategoriler: e.target.checked ? [...f.kategoriler, k] : f.kategoriler.filter((x) => x !== k) })}
              />
              <span>
                <span className="block font-semibold">{cevir(KATEGORI_ADI[k])}</span>
                <span className="block text-xs text-soluk">{cevir(KATEGORI_ACIKLAMA[k])}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="hint">{cevir("Saç ekimi her zaman açıktır. Yalnızca saç ekimi açıksa form doğrudan saç analiziyle başlar. İş ortakları QR kartından kategoriye özel bağlantı da alabilir.")}</p>
      </div>
      <div>
        <Bolumbasligi>{cevir("AI TEMSİLİ GÖRSEL (BURUN ESTETİĞİ)")}</Bolumbasligi>
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-lacivert-900" checked={f.ai_gorsel} onChange={(e) => setF({ ...f, ai_gorsel: e.target.checked })} />
          <span>
            <span className="block font-semibold">{cevir("Hastaya AI ile temsili görsel sun")}</span>
            <span className="block text-xs text-soluk">
              {cevir("Hasta yan profil fotoğrafı ve seçtiği burun modeliyle temsili bir görsel oluşturabilir. Görselde sonuç garantisi olmadığı uyarısı ve AI işareti bulunur. Servis: Black Forest Labs (AB sunucuları).")}
            </span>
          </span>
        </label>
        {!aiAnahtari && (
          <p className="m-0 mt-2.5 rounded-lg bg-[#FDEEDF] p-2.5 text-xs text-[#9A4A0B]">
            {cevir("Sunucuda AI servis anahtarı (BFL_API_KEY) tanımlı değil. Ayar açık olsa da formda AI görseli çalışmaz.")}
          </p>
        )}
        <div className="mt-4 max-w-[260px]">
          <Alan id="k-sinir" etiket="Günlük en fazla AI görseli" ipucu="Kötüye kullanımı önler. Ayrıca aynı cihaz saatte en fazla 3 görsel oluşturabilir.">
            <input id="k-sinir" className="inp" type="number" min={0} max={1000} value={f.ai_gunluk_sinir} onChange={(e) => setF({ ...f, ai_gunluk_sinir: Number(e.target.value) })} />
          </Alan>
        </div>
      </div>
      <div className="flex justify-end">
        <button className="btn btn-p" type="submit" disabled={!degisti || bekliyor}>
          {cevir(bekliyor ? "Kaydediliyor…" : "Kaydet")}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------
function GenelBolum({ ilk }: { ilk: Partial<GenelAyar> }) {
  const bas: GenelAyar = {
    saat_dilimi: "Europe/Istanbul",
    dil: dilGecerli(ilk.dil) ? ilk.dil : "tr",
    para_birimi: ilk.para_birimi ?? "TRY",
    tarih_bicimi: ilk.tarih_bicimi ?? "kisa",
    ilk_iletisim_saat: Number(ilk.ilk_iletisim_saat ?? 24),
    gunluk_sahiplenme: Number(ilk.gunluk_sahiplenme ?? 10),
    indirim_esigi: Number(ilk.indirim_esigi ?? 15),
    teklif_gecerlilik_gun: Number(ilk.teklif_gecerlilik_gun ?? 14),
    komisyon_odeme_gunu: ilk.komisyon_odeme_gunu ?? "ilk_is_gunu",
    oturum_zaman_asimi: Number(ilk.oturum_zaman_asimi ?? 30),
    giris_siniri: ilk.giris_siniri ?? "5_15",
    bildirim_aday: ilk.bildirim_aday ?? true,
    bildirim_tahsilat: ilk.bildirim_tahsilat ?? true,
    bildirim_itiraz: ilk.bildirim_itiraz ?? true,
    bildirim_gorev: ilk.bildirim_gorev ?? false,
  };
  const [f, setF] = useState<GenelAyar>(bas);
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  // Seçilen dil yöneticinin o anki arayüz dilinden farklıysa da kaydedilebilir.
  const degisti = JSON.stringify(f) !== JSON.stringify(bas) || f.dil !== aktifDil();
  const sec = <K extends keyof GenelAyar>(k: K, sayi = false) => ({
    id: `g-${k}`,
    className: "inp",
    value: String(f[k]),
    onChange: (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => setF({ ...f, [k]: sayi ? Number(e.target.value) : e.target.value }),
  });

  return (
    <form
      className="card flex flex-col gap-6 p-[22px]"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        baslat(async () => {
          const s = await genelKaydet(f);
          if (!("hata" in s) && f.dil !== aktifDil()) {
            // Kaydeden yöneticinin arayüzü de yeni dile geçer; sayfa yeni dille yeniden yüklenir.
            await dilDegistir(f.dil);
            window.location.reload();
            return;
          }
          bilgi.goster("hata" in s ? s.hata : "Ayarlar kaydedildi. Değişiklik denetim kaydına yazıldı.");
        });
      }}
    >
      <div>
        <Bolumbasligi>{cevir("BÖLGE VE BİÇİM")}</Bolumbasligi>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Alan id="g-dil" etiket="Arayüz dili">
            <select {...sec("dil")}>
              {DILLER.map((d) => (
                <option key={d.kod} value={d.kod}>
                  {cevir(d.ad)}
                </option>
              ))}
            </select>
          </Alan>
          <Alan id="g-saat" etiket="Saat dilimi">
            <select id="g-saat" className="inp" disabled>
              <option>{cevir("İstanbul (UTC+3)")}</option>
            </select>
          </Alan>
          <Alan id="g-para_birimi" etiket="Para birimi">
            <select {...sec("para_birimi")} disabled>
              <option value="TRY">{cevir("Türk lirası (₺)")}</option>
            </select>
          </Alan>
          <Alan id="g-tarih_bicimi" etiket="Tarih biçimi">
            <select {...sec("tarih_bicimi")} disabled>
              <option value="kisa">29.11.2026</option>
            </select>
          </Alan>
        </div>
        <p className="hint">{cevir("Arayüz dili, kendi dilini seçmemiş kullanıcılar ile giriş ve QR başvuru ekranları için varsayılandır. Her kullanıcı profil menüsünden kendi dilini seçebilir. Saat İstanbul saatidir.")}</p>
      </div>

      <div>
        <Bolumbasligi>{cevir("HASTA ADAYI KURALLARI")}</Bolumbasligi>
        <div className="grid gap-4 sm:grid-cols-3">
          <Alan id="g-ilk_iletisim_saat" etiket="İlk iletişim süresi" ipucu="Süre dolarsa aday havuza geri döner.">
            <select {...sec("ilk_iletisim_saat", true)}>
              {[12, 24, 48].map((s) => (
                <option key={s} value={s}>
                  {cevir("{0} saat", s)}
                </option>
              ))}
            </select>
          </Alan>
          <Alan id="g-gunluk_sahiplenme" etiket="Günlük sahiplenme sınırı" ipucu="Satış yöneticisi başına.">
            <input {...sec("gunluk_sahiplenme", true)} type="number" min={1} max={200} />
          </Alan>
          <Alan id="g-mukerrer" etiket="Mükerrer kontrol" ipucu="Bu sürümde değiştirilemez.">
            <select id="g-mukerrer" className="inp" disabled>
              <option>{cevir("Telefon numarası")}</option>
            </select>
          </Alan>
        </div>
      </div>

      <div>
        <Bolumbasligi>{cevir("TEKLİF VE TAHSİLAT")}</Bolumbasligi>
        <div className="grid gap-4 sm:grid-cols-3">
          <Alan id="g-indirim_esigi" etiket="Yönetici onayı gereken indirim" ipucu="Bu oranın üzerindeki indirimler yönetici onayına düşer.">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-soluk">%</span>
              <input {...sec("indirim_esigi", true)} type="number" min={0} max={100} className="inp pl-7" />
            </div>
          </Alan>
          <Alan id="g-teklif_gecerlilik_gun" etiket="Varsayılan teklif geçerliliği">
            <select {...sec("teklif_gecerlilik_gun", true)}>
              {[7, 14, 30].map((s) => (
                <option key={s} value={s}>
                  {cevir("{0} gün", s)}
                </option>
              ))}
            </select>
          </Alan>
          <Alan id="g-komisyon_odeme_gunu" etiket="Komisyon ödeme günü">
            <select {...sec("komisyon_odeme_gunu")}>
              <option value="ilk_is_gunu">{cevir("Her ayın ilk iş günü")}</option>
              <option value="ayin_15i">{cevir("Her ayın 15’i")}</option>
            </select>
          </Alan>
        </div>
        <label className="mt-4 flex items-start gap-2.5 rounded-[10px] bg-zemin px-3.5 py-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-lacivert-900" checked disabled />
          <span>
            <strong>{cevir("Tahsilatlar yönetici onayı gerektirir")}</strong>
            <span className="block text-[13px] text-soluk">{cevir("Kaydı oluşturan kişi kendi kaydını onaylayamaz. Bu kural kapatılamaz.")}</span>
          </span>
        </label>
      </div>

      <div>
        <Bolumbasligi>{cevir("GÜVENLİK VE BİLDİRİMLER")}</Bolumbasligi>
        <div className="grid gap-4 sm:grid-cols-2">
          <Alan id="g-oturum" etiket="Oturum zaman aşımı">
            <select id="g-oturum" className="inp" disabled>
              <option>{cevir("Kimlik doğrulama ayarlarına göre")}</option>
            </select>
          </Alan>
          <Alan id="g-giris" etiket="Başarısız giriş sınırı">
            <select id="g-giris" className="inp" disabled>
              <option>{cevir("Kimlik doğrulama ayarlarına göre")}</option>
            </select>
          </Alan>
        </div>
        <div className="mt-4 flex flex-col gap-2 text-sm">
          {[
            "Yeni hasta adayı havuza düştüğünde",
            "Onay bekleyen tahsilat olduğunda",
            "Komisyon itirazı açıldığında",
            "İndirim onayı beklendiğinde",
          ].map((l) => (
            <label key={l} className="flex items-center gap-2.5">
              <input type="checkbox" className="h-4 w-4 accent-lacivert-900" checked disabled />
              {cevir(l)}
            </label>
          ))}
          <p className="hint m-0">{cevir("Oturum ve giriş güvenliği kimlik doğrulama hizmetinde yönetilir. Bildirimler yalnızca sistem içinde, ilgili yöneticilere gösterilir.")}</p>
        </div>
      </div>

      <div className="flex justify-end gap-2.5 border-t border-cizgi pt-4">
        <button className="btn btn-s" type="button" disabled={!degisti || bekliyor} onClick={() => setF(bas)}>
          {cevir("Vazgeç")}
        </button>
        <button className="btn btn-p" type="submit" disabled={!degisti || bekliyor}>
          {cevir(bekliyor ? "Kaydediliyor…" : "Ayarları Kaydet")}
        </button>
      </div>
      {bilgi.bilesen}
    </form>
  );
}

// ---------------------------------------------------------------------
function RenkSecici({ deger, sec }: { deger: string; sec: (r: string) => void }) {
  return (
    <div role="radiogroup" aria-label={cevir("Etiket rengi")} className="flex h-11 items-center gap-2">
      {ETIKET_RENKLERI.map(([ad, , metin]) => {
        const secili = deger.toLowerCase() === metin.toLowerCase();
        return (
          <button
            key={ad}
            type="button"
            role="radio"
            aria-checked={secili}
            aria-label={cevir(ad)}
            title={cevir(ad)}
            onClick={() => sec(metin)}
            className={`h-7 w-7 rounded-full ring-2 ring-offset-2 ${secili ? "ring-altin-500" : "ring-transparent"}`}
            style={{ background: metin }}
          />
        );
      })}
    </div>
  );
}

function EtiketBolumu({ etiketler }: { etiketler: Etiket[] }) {
  const [f, setF] = useState({ ad: "", renk: ETIKET_RENKLERI[1][2], kullanim: "Müşteri" });
  const [denendi, setDenendi] = useState(false);
  const [duzenle, setDuzenle] = useState<Etiket | null>(null);
  const [sil, setSil] = useState<Etiket | null>(null);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const ayni = (ad: string, haric?: number) => etiketler.some((e) => e.id !== haric && e.ad.toLocaleLowerCase("tr-TR") === ad.trim().toLocaleLowerCase("tr-TR"));
  const yeniHata = denendi ? (!f.ad.trim() ? "Etiket adı zorunludur." : ayni(f.ad) ? "Bu adla bir etiket zaten var." : "") : "";

  return (
    <section className="card overflow-hidden">
      <form
        noValidate
        className="flex flex-wrap items-start gap-3 border-b border-cizgi p-[18px]"
        onSubmit={(e) => {
          e.preventDefault();
          setDenendi(true);
          if (!f.ad.trim() || ayni(f.ad)) return;
          baslat(async () => {
            const s = await etiketKaydet(f);
            if ("hata" in s) bilgi.goster(s.hata);
            else {
              bilgi.goster("Etiket eklendi.");
              setF({ ...f, ad: "" });
              setDenendi(false);
            }
          });
        }}
      >
        <div className="min-w-[200px] flex-1">
          <label className="lbl" htmlFor="e-ad">
            {cevir("Yeni etiket ")}<span className="req">*</span>
          </label>
          <input id="e-ad" className="inp" placeholder={cevir("Örn. Yurt dışı")} value={f.ad} aria-invalid={!!yeniHata || undefined} onChange={(e) => setF({ ...f, ad: e.target.value })} />
          {yeniHata && <p className="errm">{cevir(yeniHata)}</p>}
        </div>
        <div>
          <span className="lbl">{cevir("Renk")}</span>
          <RenkSecici deger={f.renk} sec={(renk) => setF({ ...f, renk })} />
        </div>
        <div className="min-w-[160px]">
          <label className="lbl" htmlFor="e-kul">
            {cevir("Kullanım alanı")}
          </label>
          <select id="e-kul" className="inp" value={f.kullanim} onChange={(e) => setF({ ...f, kullanim: e.target.value })}>
            <option value="Müşteri">{cevir("Hasta")}</option>
            <option value="Müşteri adayı">{cevir("Hasta adayı")}</option>
            <option value="Görev">{cevir("Görev")}</option>
          </select>
        </div>
        <button className="btn btn-p mt-[26px]" type="submit" disabled={bekliyor}>
          {cevir("Etiket Ekle")}
        </button>
      </form>
      {etiketler.length === 0 ? (
        <BosDurum baslik="Henüz etiket yok" aciklama="Hastaları gruplamak için ilk etiketi ekleyin." ikon={<Tag className="h-[26px] w-[26px]" />} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tb">
            <thead>
              <tr>
                <th>{cevir("Etiket")}</th>
                <th>{cevir("Kullanım alanı")}</th>
                <th className="text-right">{cevir("Kayıt")}</th>
                <th>{cevir("Oluşturan")}</th>
                <th>
                  <span className="sr-only-tr">{cevir("İşlem")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {etiketler.map((e) => {
                const [, zemin, metin] = renkBul(e.renk);
                return (
                  <tr key={e.id}>
                    <td>
                      <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: zemin, color: metin }}>
                        {cevir(e.ad)}
                      </span>
                    </td>
                    <td>{cevir(veriMetni(e.kullanim))}</td>
                    <td className="num text-right">{e.kayit}</td>
                    <td>{cevir(e.olusturan)}</td>
                    <td className="text-right">
                      <span className="inline-flex gap-1">
                        <button
                          className="btn btn-t btn-sm"
                          type="button"
                          onClick={() => {
                            setHata("");
                            setDuzenle(e);
                          }}
                        >
                          {cevir("Düzenle")}
                        </button>
                        <button className="btn btn-t btn-sm text-hata" type="button" onClick={() => setSil(e)}>
                          {cevir("Sil")}
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pencere
        acik={!!duzenle}
        kapat={() => setDuzenle(null)}
        baslik="Etiketi düzenle"
        genislik={480}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setDuzenle(null)}>
              {cevir("Vazgeç")}
            </button>
            <button
              className="btn btn-p"
              type="button"
              disabled={bekliyor}
              onClick={() =>
                baslat(async () => {
                  if (!duzenle) return;
                  if (!duzenle.ad.trim()) return setHata("Etiket adı zorunludur.");
                  if (ayni(duzenle.ad, duzenle.id)) return setHata("Bu adla bir etiket zaten var.");
                  const s = await etiketKaydet(duzenle);
                  if ("hata" in s) setHata(s.hata);
                  else {
                    setDuzenle(null);
                    bilgi.goster("Etiket güncellendi.");
                  }
                })
              }
            >
              {cevir("Kaydet")}
            </button>
          </>
        }
      >
        {duzenle && (
          <div className="flex flex-col gap-4">
            <Alan id="ed-ad" etiket="Etiket adı" zorunlu>
              <input id="ed-ad" className="inp" value={duzenle.ad} onChange={(e) => setDuzenle({ ...duzenle, ad: e.target.value })} />
            </Alan>
            <div>
              <span className="lbl">{cevir("Renk")}</span>
              <RenkSecici deger={duzenle.renk} sec={(renk) => setDuzenle({ ...duzenle, renk })} />
            </div>
            <Alan id="ed-kul" etiket="Kullanım alanı">
              <select id="ed-kul" className="inp" value={duzenle.kullanim} onChange={(e) => setDuzenle({ ...duzenle, kullanim: e.target.value })}>
                <option value="Müşteri">{cevir("Hasta")}</option>
                <option value="Müşteri adayı">{cevir("Hasta adayı")}</option>
                <option value="Görev">{cevir("Görev")}</option>
              </select>
            </Alan>
            {hata && (
              <p className="errm m-0" role="alert">
                {cevir(hata)}
              </p>
            )}
          </div>
        )}
      </Pencere>

      <Pencere
        acik={!!sil}
        kapat={() => setSil(null)}
        baslik={sil ? `“${sil.ad}” etiketi silinsin mi?` : ""}
        aciklama={sil ? `Etiket ${sil.kayit} kayıttan kaldırılır. Kayıtların kendisi etkilenmez. Bu işlem geri alınamaz.` : undefined}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setSil(null)}>
              {cevir("Vazgeç")}
            </button>
            <button
              className="btn btn-d"
              type="button"
              disabled={bekliyor}
              onClick={() =>
                baslat(async () => {
                  if (!sil) return;
                  const s = await etiketSil(sil.id);
                  setSil(null);
                  bilgi.goster("hata" in s ? s.hata : "Etiket silindi.");
                })
              }
            >
              {cevir("Etiketi Sil")}
            </button>
          </>
        }
      />
      {bilgi.bilesen}
    </section>
  );
}

// ---------------------------------------------------------------------
const BOS_ALAN = { ad: "", tur: "Metin", secenekler: "", zorunlu: false, ortak_gorur: false };

function AlanBolumu({ alanlar }: { alanlar: OzelAlan[] }) {
  const [acik, setAcik] = useState(false);
  const [f, setF] = useState(BOS_ALAN);
  const [denendi, setDenendi] = useState(false);
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();
  const bilgi = useBilgi();
  const adHata = denendi && !f.ad.trim();
  const secHata = denendi && f.tur === "Seçim listesi" && f.secenekler.split("\n").filter((s) => s.trim()).length < 2;

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div>
          <h2 className="m-0 text-base font-semibold">{cevir("Hasta özel alanları")}</h2>
          <p className="m-0 mt-0.5 max-w-[560px] text-[13px] text-soluk">{cevir("Hasta kartındaki “Hasta bilgileri” bölümü için ek alanlar. Sırayı oklarla değiştirin.")}</p>
        </div>
        <button
          className="btn btn-p"
          type="button"
          onClick={() => {
            setF(BOS_ALAN);
            setDenendi(false);
            setHata("");
            setAcik(true);
          }}
        >
          <Plus />{cevir(" Alan Ekle")}
        </button>
      </div>
      {alanlar.length === 0 ? (
        <BosDurum baslik="Özel alan yok" aciklama="Hasta kartında takip etmek istediğiniz ek bilgiler için alan ekleyin." ikon={<TextCursorInput className="h-[26px] w-[26px]" />} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tb">
            <thead>
              <tr>
                <th className="w-[72px]">
                  <span className="sr-only-tr">{cevir("Sıra")}</span>
                </th>
                <th>{cevir("Alan adı")}</th>
                <th>{cevir("Tür")}</th>
                <th>{cevir("Seçenekler")}</th>
                <th>{cevir("Zorunlu")}</th>
                <th>{cevir("İş ortağı görür")}</th>
                <th>{cevir("Durum")}</th>
              </tr>
            </thead>
            <tbody>
              {alanlar.map((a, i) => (
                <tr key={a.id} className={a.aktif ? "" : "opacity-60"}>
                  <td>
                    <span className="inline-flex">
                      <button className="btn btn-t btn-sm px-1.5" type="button" aria-label={cevir(`${a.ad} yukarı`)} disabled={i === 0 || bekliyor} onClick={() => baslat(async () => void (await ozelAlanSira(a.id, -1)))}>
                        <ArrowUp />
                      </button>
                      <button
                        className="btn btn-t btn-sm px-1.5"
                        type="button"
                        aria-label={cevir(`${a.ad} aşağı`)}
                        disabled={i === alanlar.length - 1 || bekliyor}
                        onClick={() => baslat(async () => void (await ozelAlanSira(a.id, 1)))}
                      >
                        <ArrowDown />
                      </button>
                    </span>
                  </td>
                  <td className="font-semibold">{cevir(a.ad)}</td>
                  <td>{cevir(a.tur)}</td>
                  <td className="max-w-[260px] text-ikincil">{cevir(a.secenekler.length ? a.secenekler.join(", ") : "—")}</td>
                  <td>{cevir(a.zorunlu ? "Evet" : "Hayır")}</td>
                  <td>{cevir(a.ortak_gorur ? "Evet" : "Hayır")}</td>
                  <td>
                    <button
                      type="button"
                      title={cevir(a.aktif ? "Pasife al" : "Etkinleştir")}
                      disabled={bekliyor}
                      onClick={() =>
                        baslat(async () => {
                          const s = await ozelAlanDurumu(a.id, !a.aktif);
                          bilgi.goster("hata" in s ? s.hata : a.aktif ? `“${a.ad}” pasife alındı.` : `“${a.ad}” etkinleştirildi.`);
                        })
                      }
                    >
                      <span className={`tag ${a.aktif ? "t-green" : "t-gray"}`}>{cevir(a.aktif ? "Aktif" : "Pasif")}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="m-0 border-t border-cizgi px-5 py-3.5 text-xs text-soluk">
        {cevir("Alanlar silinmez; pasife alınan alan eski kayıtlarda görünmeye devam eder. Durum etiketine tıklayarak alanı pasife alabilir veya etkinleştirebilirsiniz.")}
      </p>

      <Cekmece
        acik={acik}
        kapat={() => !bekliyor && setAcik(false)}
        baslik="Alan ekle"
        aciklama="Yeni alan hasta kartındaki bilgiler bölümüne eklenir."
        genislik={460}
        form={{
          noValidate: true,
          onSubmit: (e) => {
            e.preventDefault();
            setDenendi(true);
            setHata("");
            if (!f.ad.trim() || (f.tur === "Seçim listesi" && f.secenekler.split("\n").filter((s) => s.trim()).length < 2)) return;
            baslat(async () => {
              const s = await ozelAlanEkle(f);
              if ("hata" in s) setHata(s.hata);
              else {
                setAcik(false);
                bilgi.goster(`“${f.ad.trim()}” alanı eklendi.`);
              }
            });
          },
        }}
        altKisim={
          <>
            <button className="btn btn-s" type="button" onClick={() => setAcik(false)} disabled={bekliyor}>
              {cevir("Vazgeç")}
            </button>
            <button className="btn btn-p" type="submit" disabled={bekliyor}>
              {cevir(bekliyor ? "Ekleniyor…" : "Alanı Ekle")}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Alan id="x-ad" etiket="Alan adı" zorunlu>
            <input id="x-ad" className="inp" value={f.ad} aria-invalid={adHata || undefined} onChange={(e) => setF({ ...f, ad: e.target.value })} />
            {adHata && <p className="errm">{cevir("Alan adı zorunludur.")}</p>}
          </Alan>
          <Alan id="x-tur" etiket="Alan türü" zorunlu>
            <select id="x-tur" className="inp" value={f.tur} onChange={(e) => setF({ ...f, tur: e.target.value })}>
              {["Metin", "Sayı", "Tarih", "Seçim listesi", "Evet / Hayır"].map((t) => (
                <option key={t}>{cevir(t)}</option>
              ))}
            </select>
          </Alan>
          {f.tur === "Seçim listesi" && (
            <Alan id="x-sec" etiket="Seçenekler" zorunlu>
              <textarea
                id="x-sec"
                className="inp min-h-[110px] py-2.5"
                placeholder={cevir("Her satıra bir seçenek")}
                value={f.secenekler}
                aria-invalid={secHata || undefined}
                onChange={(e) => setF({ ...f, secenekler: e.target.value })}
              />
              {secHata && <p className="errm">{cevir("En az iki seçenek girin.")}</p>}
            </Alan>
          )}
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-lacivert-900" checked={f.zorunlu} onChange={(e) => setF({ ...f, zorunlu: e.target.checked })} />
            {cevir("Zorunlu alan")}
          </label>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-lacivert-900" checked={f.ortak_gorur} onChange={(e) => setF({ ...f, ortak_gorur: e.target.checked })} />
            <span>
              {cevir("İş ortağı görebilir")}
              <span className="block text-[13px] text-soluk">{cevir("Sağlık bilgisi içeren alanlarda kapalı bırakın.")}</span>
            </span>
          </label>
          {hata && (
            <p className="errm m-0" role="alert">
              {cevir(hata)}
            </p>
          )}
        </div>
      </Cekmece>
      {bilgi.bilesen}
    </section>
  );
}

// ---------------------------------------------------------------------
const MODUL: Record<string, string> = {
  musteriler: "Hastalar",
  musteri_etiketleri: "Hastalar",
  satis_surecleri: "Satış",
  asama_gecmisi: "Satış",
  teklifler: "Teklifler",
  tahsilatlar: "Tahsilatlar",
  odeme_kalemleri: "Tahsilatlar",
  komisyonlar: "Komisyonlar",
  komisyon_anlasmalari: "Komisyonlar",
  komisyon_odemeleri: "Komisyonlar",
  is_ortaklari: "İş ortakları",
  is_ortagi_subeleri: "İş ortakları",
  randevular: "Randevular",
  gorevler: "Görevler",
  profiller: "Kullanıcılar",
  davetler: "Kullanıcılar",
  ayarlar: "Ayarlar",
  etiketler: "Ayarlar",
  musteri_ozel_alanlari: "Ayarlar",
};
const ISLEM: Record<string, [string, string]> = {
  insert: ["Oluşturma", "t-green"],
  update: ["Güncelleme", "t-blue"],
  delete: ["Silme", "t-red"],
};
const GIZLI = new Set(["id", "created_at", "updated_at", "guncellendi", "token", "sifre", "parola"]);

function kayitAdi(d: DenetimSatiri) {
  const v = d.yeni ?? d.onceki ?? {};
  const no = (["musteri_no", "surec_no", "teklif_no", "tahsilat_no", "anlasma_no", "odeme_no", "randevu_no", "ortak_no"] as const).find((k) => v[k] != null);
  const ad = (v.ad_soyad ?? v.ad ?? v.baslik ?? v.isletme_adi ?? v.e_posta ?? v.anahtar) as string | undefined;
  return [no ? `${no.split("_")[0].toUpperCase()}-${String(v[no]).padStart(4, "0")}` : null, ad].filter(Boolean).join(" · ") || (d.kayit_id ?? "—").slice(0, 8);
}
function deger(v: unknown): string {
  if (v == null || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v).slice(0, 60);
  return String(v).slice(0, 60);
}
function fark(d: DenetimSatiri): [string, string] {
  if (d.islem === "update" && d.onceki && d.yeni) {
    const keys = Object.keys(d.yeni).filter((k) => !GIZLI.has(k) && JSON.stringify(d.onceki![k]) !== JSON.stringify(d.yeni![k]));
    if (!keys.length) return ["—", "—"];
    return [keys.map((k) => `${k}: ${deger(d.onceki![k])}`).join(", "), keys.map((k) => `${k}: ${deger(d.yeni![k])}`).join(", ")];
  }
  if (d.islem === "delete") return [kayitAdi(d), "—"];
  return ["—", kayitAdi(d)];
}

function DenetimBolumu({ kayitlar, simdi }: { kayitlar: DenetimSatiri[]; simdi: number }) {
  const bugun = gunKodu(simdi);
  const [modul, setModul] = useState("");
  const [kisi, setKisi] = useState("");
  const [bas, setBas] = useState(gunKodu(simdi - 7 * 86400000));
  const [bit, setBit] = useState(bugun);
  const kisiler = useMemo(() => [...new Set(kayitlar.map((k) => k.kullanici))].sort((a, b) => a.localeCompare(b, "tr")), [kayitlar]);
  const moduller = useMemo(() => [...new Set(kayitlar.map((k) => MODUL[k.tablo] ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr")), [kayitlar]);
  const liste = kayitlar.filter((k) => {
    const g = gunKodu(k.created_at);
    return (!modul || (MODUL[k.tablo] ?? "Diğer") === modul) && (!kisi || k.kullanici === kisi) && (!bas || g >= bas) && (!bit || g <= bit);
  });

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-cizgi p-4">
        <label className="sr-only" htmlFor="a-mod">
          {cevir("Modül")}
        </label>
        <select id="a-mod" className="inp w-auto min-w-[150px]" value={modul} onChange={(e) => setModul(e.target.value)}>
          <option value="">{cevir("Tüm modüller")}</option>
          {moduller.map((m) => (
            <option key={m}>{cevir(m)}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="a-kisi">
          {cevir("Kullanıcı")}
        </label>
        <select id="a-kisi" className="inp w-auto min-w-[160px]" value={kisi} onChange={(e) => setKisi(e.target.value)}>
          <option value="">{cevir("Tüm kullanıcılar")}</option>
          {kisiler.map((m) => (
            <option key={m}>{cevir(m)}</option>
          ))}
        </select>
        <span className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor="a-bas">
            {cevir("Başlangıç")}
          </label>
          <input id="a-bas" type="date" className="inp w-[150px]" value={bas} max={bit} onChange={(e) => setBas(e.target.value)} />
          <span>–</span>
          <label className="sr-only" htmlFor="a-bit">
            {cevir("Bitiş")}
          </label>
          <input id="a-bit" type="date" className="inp w-[150px]" value={bit} min={bas} onChange={(e) => setBit(e.target.value)} />
        </span>
        <span className="flex-1" />
        <button
          className="btn btn-s"
          type="button"
          disabled={!liste.length}
          onClick={() =>
            csvIndir(`denetim-kayitlari-${bas}_${bit}.csv`, [
              ["Zaman", "Kullanıcı", "Modül", "İşlem", "Kayıt", "Eski değer", "Yeni değer"],
              ...liste.map((d) => [tarihSaat(d.created_at), d.kullanici, MODUL[d.tablo] ?? d.tablo, ISLEM[d.islem]?.[0] ?? d.islem, kayitAdi(d), ...fark(d)]),
            ])
          }
        >
          <Download className="h-4 w-4" />{cevir(" Dışa Aktar")}
        </button>
      </div>
      {liste.length === 0 ? (
        <BosDurum baslik="Kayıt bulunamadı" aciklama="Seçilen tarih aralığında ve filtrelerde işlem yok." ikon={<History className="h-[26px] w-[26px]" />} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tb">
            <thead>
              <tr>
                <th>{cevir("Zaman")}</th>
                <th>{cevir("Kullanıcı")}</th>
                <th>{cevir("Modül")}</th>
                <th>{cevir("İşlem")}</th>
                <th>{cevir("Kayıt")}</th>
                <th>{cevir("Eski değer")}</th>
                <th>{cevir("Yeni değer")}</th>
              </tr>
            </thead>
            <tbody>
              {liste.slice(0, 200).map((d) => {
                const [eski, yeni] = fark(d);
                const [ad, sinif] = ISLEM[d.islem] ?? [d.islem, "t-gray"];
                return (
                  <tr key={d.id}>
                    <td className="whitespace-nowrap">{cevir(tarihSaat(d.created_at))}</td>
                    <td className="whitespace-nowrap">{cevir(d.kullanici)}</td>
                    <td>{cevir(MODUL[d.tablo] ?? d.tablo)}</td>
                    <td>
                      <span className={`tag ${sinif}`}>{cevir(ad)}</span>
                    </td>
                    <td className="max-w-[200px] truncate" title={cevir(kayitAdi(d))}>
                      {cevir(kayitAdi(d))}
                    </td>
                    <td className="max-w-[240px] truncate text-soluk" title={cevir(eski)}>
                      {cevir(eski)}
                    </td>
                    <td className="max-w-[240px] truncate" title={cevir(yeni)}>
                      {cevir(yeni)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="m-0 border-t border-cizgi px-5 py-3.5 text-xs text-soluk">
        {cevir("Denetim kayıtları değiştirilemez ve silinemez. Son 500 işlem içinde filtrelenir{0}.", liste.length > 200 ? "; ilk 200 satır gösteriliyor, tamamı için dışa aktarın" : "")}
      </p>
    </section>
  );
}
